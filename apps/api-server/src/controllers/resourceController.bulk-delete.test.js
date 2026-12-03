import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

process.env.NODE_CONFIG_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../config'
);
process.env.SUPPRESS_NO_CONFIG_WARNING = '1';

const require = createRequire(import.meta.url);
const db = require('../db');
const { deleteMultipleResources } = require('./resourceController');

const orig = { scope: db.Resource.scope, destroy: db.Resource.destroy };

afterEach(() => {
  db.Resource.scope = orig.scope;
  db.Resource.destroy = orig.destroy;
  vi.restoreAllMocks();
});

function run(found) {
  db.Resource.scope = vi
    .fn()
    .mockReturnValue({ findAll: vi.fn().mockResolvedValue(found) });
  db.Resource.destroy = vi.fn().mockResolvedValue(found.length);
  const req = {
    body: { ids: [1, 2, 3, 4, 5] },
    params: { projectId: 1 },
    scope: [],
    user: { id: 1 },
  };
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  return deleteMultipleResources(req, res, next).then(() => ({ res, next }));
}

describe('deleteMultipleResources', () => {
  it('returns the server count of deleted rows', async () => {
    const found = [1, 2, 3].map((id) => ({ id, can: () => true }));
    const { res } = await run(found);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Resources deleted successfully',
      deleted: 3,
    });
  });

  it('keeps the 404 when nothing is found', async () => {
    const { res } = await run([]);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
