import express from 'express';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

process.env.NODE_CONFIG_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../config'
);
process.env.SUPPRESS_NO_CONFIG_WARNING = '1';

const require = createRequire(import.meta.url);
const db = require('../../db');
const commentRouter = require('./comment');

const orig = { scope: db.Comment.scope };

afterEach(() => {
  db.Comment.scope = orig.scope;
  delete db.Comment.findAll;
  vi.restoreAllMocks();
});

function createApp() {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { id: 1, role: 'admin' };
    req.project = { id: 1, config: {} };
    req.dbQuery = {};
    next();
  });
  app.use('/project/:projectId(\\d+)/comment', commentRouter);
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({ error: err.message });
  });
  return app;
}

const makeComment = (id) => ({ id, destroy: vi.fn().mockResolvedValue() });

function setup(found, replies = {}) {
  const scopedFindAll = vi.fn().mockResolvedValue(found);
  db.Comment.scope = vi.fn().mockReturnValue({ findAll: scopedFindAll });
  db.Comment.findAll = vi
    .fn()
    .mockImplementation(async ({ where }) => replies[where.parentId] || []);
}

const del = (ids) =>
  request(createApp()).delete('/project/1/comment/delete').send({ ids });

describe('DELETE /comment/delete — bulk', () => {
  it('counts a requested reply as deleted, not as a cascaded reply', async () => {
    const parent = makeComment(1);
    const reply = makeComment(2);
    setup([parent, reply], { 1: [reply] });
    const res = await del([1, 2]);
    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(2);
    expect(res.body.deletedReplies).toBe(0);
    expect(parent.destroy).toHaveBeenCalledTimes(1);
    expect(reply.destroy).toHaveBeenCalledTimes(1);
  });

  it('counts replies nobody asked for as deletedReplies', async () => {
    const parent = makeComment(1);
    const r1 = makeComment(10);
    const r2 = makeComment(11);
    setup([parent], { 1: [r1, r2] });
    const res = await del([1]);
    expect(res.body.deleted).toBe(1);
    expect(res.body.deletedReplies).toBe(2);
    expect(r1.destroy).toHaveBeenCalledTimes(1);
    expect(r2.destroy).toHaveBeenCalledTimes(1);
  });

  it('counts duplicate ids once', async () => {
    const parent = makeComment(1);
    setup([parent]);
    const res = await del([1, 1, 1]);
    expect(db.Comment.scope).toHaveBeenCalled();
    const scoped = db.Comment.scope.mock.results[0].value.findAll;
    expect(scoped.mock.calls[0][0].where.id).toEqual([1]);
    expect(res.body.deleted).toBe(1);
    expect(parent.destroy).toHaveBeenCalledTimes(1);
  });

  it('returns 400 for empty ids', async () => {
    setup([]);
    const res = await del([]);
    expect(res.status).toBe(400);
  });
});
