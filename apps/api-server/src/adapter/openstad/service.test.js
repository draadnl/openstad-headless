import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

process.env.NODE_CONFIG_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../config'
);
process.env.SUPPRESS_NO_CONFIG_WARNING = '1';

const require = createRequire(import.meta.url);
const service = require('./service');

const authConfig = {
  clientId: 'target-client',
  clientSecret: 'secret',
  serverUrlInternal: 'http://auth.local',
};

const reply = (status, body) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.restoreAllMocks());

describe('service.loginWithUniqueCode', () => {
  it('posts the code and end-user ip with basic auth and returns status and body', async () => {
    const fetchSpy = reply(404, { error: 'invalid_code' });

    const result = await service.loginWithUniqueCode({
      authConfig,
      code: 'ABC',
      ip: '1.2.3.4',
    });

    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe('http://auth.local/api/admin/unique-code-login');
    expect(options.headers.Authorization).toMatch(/^Basic /);
    expect(JSON.parse(options.body)).toEqual({ code: 'ABC', ip: '1.2.3.4' });
    expect(result).toEqual({ status: 404, data: { error: 'invalid_code' } });
  });
});

describe('service.fetchUniqueCodesForUser', () => {
  it('filters on the client and user', async () => {
    const fetchSpy = reply(200, { total: 1, data: [{ id: 3 }] });

    const result = await service.fetchUniqueCodesForUser({
      authConfig,
      userId: 42,
    });

    expect(fetchSpy.mock.calls[0][0]).toBe(
      'http://auth.local/api/admin/unique-codes?clientId=target-client&userId=42&limit=1'
    );
    expect(result.total).toBe(1);
  });

  it('throws with the status when the auth server refuses', async () => {
    reply(403, {});

    await expect(
      service.fetchUniqueCodesForUser({ authConfig, userId: 42 })
    ).rejects.toThrow('status 403');
  });
});

describe('service.validateAccessCode', () => {
  it('is true when the auth server knows the code', async () => {
    reply(200, { data: 'CODE1' });
    expect(
      await service.validateAccessCode({ authConfig, code: 'CODE1' })
    ).toBe(true);
  });

  it('is false when the auth server does not know the code', async () => {
    reply(200, { data: null });
    expect(await service.validateAccessCode({ authConfig, code: 'NOPE' })).toBe(
      false
    );
  });
});

describe('login sender in the auth client', () => {
  const db = require('../../db');
  const authSettings = require('../../util/auth-settings');

  const NOTIFICATION_CONFIG = {
    notifications: { fromAddress: 'noreply@client.nl', fromName: 'Client' },
  };

  const mockGlobals = () => {
    vi.spyOn(db.GlobalSettings, 'findByPk').mockResolvedValue({
      email: {
        login: {
          fromAddress: 'login@global.nl',
          fromName: 'Global',
          helpAddress: 'help@global.nl',
        },
      },
      branding: { logo: 'https://global/logo.png' },
    });
    vi.spyOn(db.Project, 'findByPk').mockResolvedValue({ id: 1 });
    vi.spyOn(authSettings, 'config').mockResolvedValue(authConfig);
  };

  const mockUpdateFetch = (clientConfig) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
      if (options?.method === 'post') {
        return new Response(JSON.stringify({}), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          authTypes: ['Url'],
          requiredUserFields: ['name'],
          twoFactorRoles: [],
          config: clientConfig,
        }),
        { status: 200 }
      );
    });

  const sentConfig = (fetchSpy) =>
    JSON.parse(
      fetchSpy.mock.calls.find(([, o]) => o?.method === 'post')[1].body
    ).config;

  const baseProject = { id: 7, name: 'P', config: {} };

  it('pushes the notification sender over the client value', async () => {
    const fetchSpy = mockUpdateFetch({
      fromEmail: 'old@client.nl',
      fromName: 'Old',
      contactEmail: 'contact@client.nl',
    });
    await service.updateClient({
      authConfig,
      project: { ...baseProject, emailConfig: NOTIFICATION_CONFIG },
    });
    const sent = sentConfig(fetchSpy);
    expect(sent.fromEmail).toBe('noreply@client.nl');
    expect(sent.fromName).toBe('Client');
    expect(sent.contactEmail).toBe('contact@client.nl');
  });

  it('removes the stale client name when the notification name is empty', async () => {
    const fetchSpy = mockUpdateFetch({
      fromEmail: 'old@client.nl',
      fromName: 'Old',
    });
    await service.updateClient({
      authConfig,
      project: {
        ...baseProject,
        emailConfig: { notifications: { fromAddress: 'noreply@client.nl' } },
      },
    });
    const sent = sentConfig(fetchSpy);
    expect(sent.fromEmail).toBe('noreply@client.nl');
    expect(sent).not.toHaveProperty('fromName');
  });

  it('removes the client name when the notification name is only spaces', async () => {
    const fetchSpy = mockUpdateFetch({
      fromEmail: 'old@client.nl',
      fromName: 'Old',
    });
    await service.updateClient({
      authConfig,
      project: {
        ...baseProject,
        emailConfig: {
          notifications: { fromAddress: 'noreply@client.nl', fromName: '   ' },
        },
      },
    });
    expect(sentConfig(fetchSpy)).not.toHaveProperty('fromName');
  });

  it('keeps the client value when the sender is unset', async () => {
    const fetchSpy = mockUpdateFetch({
      fromEmail: 'old@client.nl',
      fromName: 'Old',
    });
    await service.updateClient({
      authConfig,
      project: {
        ...baseProject,
        emailConfig: { notifications: { fromAddress: '' } },
      },
    });
    const sent = sentConfig(fetchSpy);
    expect(sent.fromEmail).toBe('old@client.nl');
    expect(sent.fromName).toBe('Old');
  });

  it('does not push the default api sender', async () => {
    const apiConfig = require('config');
    const fetchSpy = mockUpdateFetch({ fromEmail: 'old@client.nl' });
    await service.updateClient({
      authConfig,
      project: {
        ...baseProject,
        emailConfig: {
          notifications: { fromAddress: apiConfig.mail.from, fromName: 'X' },
        },
      },
    });
    expect(sentConfig(fetchSpy).fromEmail).toBe('old@client.nl');
  });

  it('loads emailConfig for a model whose getter throws', async () => {
    const fetchSpy = mockUpdateFetch({ fromEmail: 'old@client.nl' });
    const findByPk = vi.fn().mockResolvedValue({
      getDataValue: () => NOTIFICATION_CONFIG,
    });
    vi.spyOn(db.Project, 'scope').mockReturnValue({ findByPk });
    const project = {
      ...baseProject,
      getDataValue: () => undefined,
      get emailConfig() {
        throw new TypeError('column not loaded');
      },
    };
    await service.updateClient({ authConfig, project });
    expect(db.Project.scope).toHaveBeenCalledWith('includeEmailConfig');
    expect(findByPk).toHaveBeenCalledWith(7, {
      attributes: ['id', 'emailConfig'],
    });
    expect(sentConfig(fetchSpy).fromEmail).toBe('noreply@client.nl');
  });

  it('lets createClient prefer the notification sender over the defaults', async () => {
    mockGlobals();
    const fetchSpy = mockUpdateFetch({});
    await service.createClient({
      authConfig,
      project: { ...baseProject, emailConfig: NOTIFICATION_CONFIG },
    });
    const body = JSON.parse(
      fetchSpy.mock.calls.find(([, o]) => o?.method === 'post')[1].body
    );
    expect(body.config.fromEmail).toBe('noreply@client.nl');
    expect(body.config.fromName).toBe('Client');
    expect(body.config.contactEmail).toBe('help@global.nl');
    expect(body.config.styling.logo).toBe('https://global/logo.png');
  });

  it('createClient takes no global name when the sender has no name', async () => {
    mockGlobals();
    const fetchSpy = mockUpdateFetch({});
    await service.createClient({
      authConfig,
      project: {
        ...baseProject,
        emailConfig: { notifications: { fromAddress: 'noreply@client.nl' } },
      },
    });
    const body = JSON.parse(
      fetchSpy.mock.calls.find(([, o]) => o?.method === 'post')[1].body
    );
    expect(body.config.fromEmail).toBe('noreply@client.nl');
    expect(body.config).not.toHaveProperty('fromName');
  });

  it('createClient keeps the global login defaults when the sender is unset', async () => {
    mockGlobals();
    const fetchSpy = mockUpdateFetch({});
    await service.createClient({
      authConfig,
      project: { ...baseProject, emailConfig: {} },
    });
    const body = JSON.parse(
      fetchSpy.mock.calls.find(([, o]) => o?.method === 'post')[1].body
    );
    expect(body.config.fromEmail).toBe('login@global.nl');
    expect(body.config.fromName).toBe('Global');
  });
});
