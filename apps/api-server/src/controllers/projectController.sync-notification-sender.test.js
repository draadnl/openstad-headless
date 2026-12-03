import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.NODE_CONFIG_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../config'
);
process.env.SUPPRESS_NO_CONFIG_WARNING = '1';

const require = createRequire(import.meta.url);
const authSettings = require('../util/auth-settings');
const ctrl = require('./projectController');

const project = { id: 1 };
const updateClient = vi.fn();

function makeReq(body, role = 'admin') {
  return { body, results: project, user: { role } };
}

describe('syncNotificationSender', () => {
  beforeEach(() => {
    updateClient.mockReset();
    authSettings.providers = vi.fn(async () => ['default', 'other']);
    authSettings.config = vi.fn(async ({ useAuth }) => ({
      provider: useAuth,
    }));
    authSettings.adapter = vi.fn(async () => ({ service: { updateClient } }));
  });

  it('does nothing when no sender is in the body', async () => {
    const next = vi.fn();
    await ctrl.syncNotificationSender(
      makeReq({ emailConfig: { styling: { logo: 'x' } } }),
      {},
      next
    );
    await ctrl.syncNotificationSender(makeReq({}), {}, next);
    expect(updateClient).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('updates the client once per provider when a sender is sent', async () => {
    const next = vi.fn();
    await ctrl.syncNotificationSender(
      makeReq({ emailConfig: { notifications: { fromAddress: 'a@b.nl' } } }),
      {},
      next
    );
    expect(updateClient).toHaveBeenCalledTimes(2);
    expect(updateClient).toHaveBeenCalledWith({
      authConfig: { provider: 'default' },
      project,
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('does not update the login sender for an editor', async () => {
    const next = vi.fn();
    await ctrl.syncNotificationSender(
      makeReq(
        { emailConfig: { notifications: { fromAddress: 'a@b.nl' } } },
        'editor'
      ),
      {},
      next
    );
    expect(updateClient).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('skips duplicate providers', async () => {
    authSettings.config = vi.fn(async () => ({ provider: 'same' }));
    const next = vi.fn();
    await ctrl.syncNotificationSender(
      makeReq({ emailConfig: { notifications: { fromName: 'Name' } } }),
      {},
      next
    );
    expect(updateClient).toHaveBeenCalledTimes(1);
  });

  it('still calls next when updateClient throws', async () => {
    updateClient.mockRejectedValue(new Error('boom'));
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const next = vi.fn();
    await ctrl.syncNotificationSender(
      makeReq({ emailConfig: { notifications: { fromAddress: 'a@b.nl' } } }),
      {},
      next
    );
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    log.mockRestore();
  });

  it('syncs the remaining providers when the first one fails', async () => {
    updateClient
      .mockRejectedValueOnce(new Error('first failed'))
      .mockResolvedValueOnce(undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const next = vi.fn();
    await ctrl.syncNotificationSender(
      makeReq({ emailConfig: { notifications: { fromAddress: 'a@b.nl' } } }),
      {},
      next
    );
    expect(updateClient).toHaveBeenCalledTimes(2);
    expect(updateClient).toHaveBeenLastCalledWith({
      authConfig: { provider: 'other' },
      project,
    });
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('[notificationSender]'),
      'default',
      ':',
      'first failed'
    );
    log.mockRestore();
  });
});
