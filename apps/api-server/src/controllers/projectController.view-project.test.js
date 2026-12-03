import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

process.env.NODE_CONFIG_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../config'
);
process.env.SUPPRESS_NO_CONFIG_WARNING = '1';

const require = createRequire(import.meta.url);
const apiConfig = require('config');
const ctrl = require('./projectController');

function makeReq({ fromAddress, role = 'admin', query }) {
  return {
    query: query ?? { includeAuthConfig: '1', includeEmailConfig: '1' },
    user: { role },
    results: {
      emailConfig: { notifications: { fromAddress } },
      toJSON: () => ({ id: 1, name: 'p' }),
    },
  };
}

function run(req) {
  const res = { json: vi.fn() };
  ctrl.viewProject(req, res, vi.fn());
  return res.json.mock.calls[0][0];
}

describe('viewProject notificationSenderIsUnset', () => {
  it('is true for an admin when the sender is the api default', () => {
    const json = run(makeReq({ fromAddress: apiConfig.mail.from }));
    expect(json.notificationSenderIsUnset).toBe(true);
  });

  it('is false for an admin when the sender is a real address', () => {
    const json = run(makeReq({ fromAddress: 'real@gemeente.nl' }));
    expect(json.notificationSenderIsUnset).toBe(false);
  });

  it('is left out for a non-admin', () => {
    const json = run(
      makeReq({ fromAddress: 'real@gemeente.nl', role: 'member' })
    );
    expect(json).toEqual({ id: 1, name: 'p' });
    expect('notificationSenderIsUnset' in json).toBe(false);
  });

  it('is left out when a query flag is missing', () => {
    for (const query of [
      { includeAuthConfig: '1' },
      { includeEmailConfig: '1' },
      {},
    ]) {
      const json = run(makeReq({ fromAddress: 'real@gemeente.nl', query }));
      expect(json).toEqual({ id: 1, name: 'p' });
    }
  });
});
