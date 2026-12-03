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
const voteRouter = require('./vote');

const orig = {
  voteScope: db.Vote.scope,
  transaction: db.sequelize.transaction,
  resourceFindAll: db.Resource.findAll,
  resourceUnscoped: db.Resource.unscoped,
};

afterEach(() => {
  db.Vote.scope = orig.voteScope;
  db.sequelize.transaction = orig.transaction;
  db.Resource.findAll = orig.resourceFindAll;
  db.Resource.unscoped = orig.resourceUnscoped;
  delete db.Vote.findAll; // remove a spy set on the model itself (inherits again)
  vi.restoreAllMocks();
});

function makeProject(active = true) {
  return {
    id: 7,
    config: { votes: { requiredUserRole: 'member' } },
    isVoteActive: () => active,
  };
}

function createApp({ project, user }) {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.project = project;
    req.user = user;
    req.dbQuery = { where: {} };
    next();
  });
  app.use(voteRouter);
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({ error: err.message });
  });
  return app;
}

const editor = { id: 1, role: 'editor' };
const member = { id: 2, role: 'member' };

const makeVote = (id, canDelete = true, resourceId = 100) => ({
  id,
  resourceId,
  can: vi.fn().mockReturnValue(canDelete),
  destroy: vi.fn().mockResolvedValue(),
});

function setup(votes) {
  const findAll = vi.fn().mockResolvedValue(votes);
  db.Vote.scope = vi.fn().mockReturnValue({ findAll });
  db.sequelize.transaction = vi
    .fn()
    .mockImplementation(async (fn) => fn({ id: 'tx' }));
  const resources = new Map();
  db.Resource.findAll = vi.fn().mockImplementation(async ({ where }) =>
    where.id.map((id) => {
      if (!resources.has(id)) {
        resources.set(id, {
          id,
          calculateAndSaveScore: vi.fn().mockResolvedValue(),
        });
      }
      return resources.get(id);
    })
  );
  db.Resource.unscoped = vi
    .fn()
    .mockReturnValue({ findAll: db.Resource.findAll });
  findAll.resources = resources;
  return findAll;
}

describe('DELETE /delete (bulk)', () => {
  it.each([
    ['missing body', undefined],
    ['empty array', { ids: [] }],
    ['not an array', { ids: 5 }],
    ['non-integer entries', { ids: [1, 'a'] }],
    ['zero or negative', { ids: [0, -2] }],
  ])('returns 400 for %s', async (_name, body) => {
    const findAll = setup([]);
    const app = createApp({ project: makeProject(), user: editor });
    const req = request(app).delete('/delete');
    const res = await (body ? req.send(body) : req);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('No ids provided');
    expect(findAll).not.toHaveBeenCalled();
  });

  it('looks votes up through the forProjectId scope of the request project', async () => {
    const findAll = setup([]);
    const app = createApp({ project: makeProject(), user: editor });
    const res = await request(app)
      .delete('/delete')
      .send({ ids: [10, 11] });
    expect(db.Vote.scope).toHaveBeenCalledWith({
      method: ['forProjectId', 7],
    });
    expect(findAll).toHaveBeenCalledWith({ where: { id: [10, 11] } });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: 0 });
  });

  it('returns 403 and destroys nothing when one vote is not deletable', async () => {
    const votes = [makeVote(1), makeVote(2, false), makeVote(3)];
    setup(votes);
    const app = createApp({ project: makeProject(), user: editor });
    const res = await request(app)
      .delete('/delete')
      .send({ ids: [1, 2, 3] });
    expect(res.status).toBe(403);
    votes.forEach((v) => expect(v.destroy).not.toHaveBeenCalled());
    expect(db.sequelize.transaction).not.toHaveBeenCalled();
  });

  it('destroys every vote in one transaction and returns the count', async () => {
    const votes = [makeVote(1), makeVote(2), makeVote(3)];
    setup(votes);
    const app = createApp({ project: makeProject(), user: editor });
    const res = await request(app)
      .delete('/delete')
      .send({ ids: [1, 2, 3] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: 3 });
    expect(db.sequelize.transaction).toHaveBeenCalledTimes(1);
    votes.forEach((v) =>
      expect(v.destroy).toHaveBeenCalledWith({
        transaction: { id: 'tx' },
        skipResourceScore: true,
      })
    );
  });

  it('refuses a non-editor when voting is closed', async () => {
    const votes = [makeVote(1)];
    const findAll = setup(votes);
    const app = createApp({ project: makeProject(false), user: member });
    const res = await request(app)
      .delete('/delete')
      .send({ ids: [1] });
    expect(res.status).toBe(403);
    expect(findAll).not.toHaveBeenCalled();
    expect(votes[0].destroy).not.toHaveBeenCalled();
  });

  it('looks up duplicate ids only once', async () => {
    const findAll = setup([]);
    const app = createApp({ project: makeProject(), user: editor });
    await request(app)
      .delete('/delete')
      .send({ ids: [5, 5, 6, 5] });
    expect(findAll).toHaveBeenCalledWith({ where: { id: [5, 6] } });
  });

  it('returns 400 for 501 unique ids but accepts 500', async () => {
    const findAll = setup([]);
    const app = createApp({ project: makeProject(), user: editor });
    const ids501 = Array.from({ length: 501 }, (_, i) => i + 1);
    const tooMany = await request(app).delete('/delete').send({ ids: ids501 });
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error).toBe('Too many ids');
    expect(findAll).not.toHaveBeenCalled();

    const ok = await request(app)
      .delete('/delete')
      .send({ ids: ids501.slice(0, 500) });
    expect(ok.status).toBe(200);
    expect(findAll).toHaveBeenCalledTimes(1);
  });

  it('recalculates the score once per resource, not once per vote', async () => {
    const votes = [
      makeVote(1, true, 10),
      makeVote(2, true, 10),
      makeVote(3, true, 20),
    ];
    const findAll = setup(votes);
    const app = createApp({ project: makeProject(), user: editor });
    const res = await request(app)
      .delete('/delete')
      .send({ ids: [1, 2, 3] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: 3 });
    votes.forEach((v) =>
      expect(v.destroy.mock.calls[0][0].skipResourceScore).toBe(true)
    );
    expect(db.Resource.findAll).toHaveBeenCalledWith({
      where: { id: [10, 20] },
    });
    const calls = [...findAll.resources.values()].map(
      (r) => r.calculateAndSaveScore.mock.calls.length
    );
    expect(calls).toEqual([1, 1]);
  });

  it('still answers 200 when a score recalculation fails', async () => {
    const votes = [makeVote(1, true, 10)];
    const findAll = setup(votes);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.Resource.findAll = vi.fn().mockResolvedValue([
      {
        id: 10,
        calculateAndSaveScore: vi.fn().mockRejectedValue(new Error('x')),
      },
    ]);
    db.Resource.unscoped = vi
      .fn()
      .mockReturnValue({ findAll: db.Resource.findAll });
    const app = createApp({ project: makeProject(), user: editor });
    const res = await request(app)
      .delete('/delete')
      .send({ ids: [1] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: 1 });
    expect(findAll).toHaveBeenCalled();
  });

  it('uses the real forProjectId scope: only votes of project 7 are destroyed', async () => {
    const fixture = [
      { ...makeVote(1, true, 10), projectId: 7 },
      { ...makeVote(2, true, 11), projectId: 8 },
      { ...makeVote(3, true, 12), projectId: 7 },
    ];
    let seenProjectId;
    db.Vote.findAll = vi.fn().mockImplementation(function (opts) {
      const include = (this._scope && this._scope.include) || [];
      const resourceInclude = [].concat(include).find((i) => i.where);
      seenProjectId = resourceInclude && resourceInclude.where.projectId;
      return Promise.resolve(
        fixture.filter(
          (v) => opts.where.id.includes(v.id) && v.projectId === seenProjectId
        )
      );
    });
    db.sequelize.transaction = vi
      .fn()
      .mockImplementation(async (fn) => fn({ id: 'tx' }));
    db.Resource.findAll = vi.fn().mockResolvedValue([]);
    db.Resource.unscoped = vi
      .fn()
      .mockReturnValue({ findAll: db.Resource.findAll });
    const app = createApp({ project: makeProject(), user: editor });
    const res = await request(app)
      .delete('/delete')
      .send({ ids: [1, 2, 3] });
    expect(res.status).toBe(200);
    expect(seenProjectId).toBe(7);
    expect(res.body).toEqual({ deleted: 2 });
    expect(fixture[0].destroy).toHaveBeenCalled();
    expect(fixture[1].destroy).not.toHaveBeenCalled();
    expect(fixture[2].destroy).toHaveBeenCalled();
  });

  it('loads the resources for the score recompute through unscoped()', async () => {
    setup([makeVote(1, true, 10)]);
    const app = createApp({ project: makeProject(), user: editor });
    const res = await request(app)
      .delete('/delete')
      .send({ ids: [1] });
    expect(res.status).toBe(200);
    expect(db.Resource.unscoped).toHaveBeenCalledTimes(1);
    expect(db.Resource.findAll).toHaveBeenCalledWith({ where: { id: [10] } });
  });

  it('counts only the votes found in this project when some ids belong elsewhere', async () => {
    const fixture = [1, 2, 3, 4, 5].map((id) => ({
      ...makeVote(id, true, 10 + id),
      projectId: id <= 3 ? 7 : 8,
    }));
    let seenProjectId;
    db.Vote.findAll = vi.fn().mockImplementation(function (opts) {
      const include = (this._scope && this._scope.include) || [];
      const resourceInclude = [].concat(include).find((i) => i.where);
      seenProjectId = resourceInclude && resourceInclude.where.projectId;
      return Promise.resolve(
        fixture.filter(
          (v) => opts.where.id.includes(v.id) && v.projectId === seenProjectId
        )
      );
    });
    db.sequelize.transaction = vi
      .fn()
      .mockImplementation(async (fn) => fn({ id: 'tx' }));
    db.Resource.findAll = vi.fn().mockResolvedValue([]);
    db.Resource.unscoped = vi
      .fn()
      .mockReturnValue({ findAll: db.Resource.findAll });
    const app = createApp({ project: makeProject(), user: editor });
    const res = await request(app)
      .delete('/delete')
      .send({ ids: [1, 2, 3, 4, 5] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: 3 });
    fixture.slice(0, 3).forEach((v) => expect(v.destroy).toHaveBeenCalled());
    fixture.slice(3).forEach((v) => expect(v.destroy).not.toHaveBeenCalled());
  });
});

describe('Vote afterDestroy hook', () => {
  const hook = () => db.Vote.options.hooks.afterDestroy;
  const hookFn = (h) => (Array.isArray(h) ? h[0] : h);

  it('skips the score recalculation when skipResourceScore is set', async () => {
    const vote = { getResource: vi.fn() };
    await hookFn(hook())(vote, { skipResourceScore: true });
    expect(vote.getResource).not.toHaveBeenCalled();
  });

  it('still recalculates the score for a normal single delete', async () => {
    const calculateAndSaveScore = vi.fn().mockResolvedValue();
    const vote = {
      getResource: vi.fn().mockResolvedValue({ calculateAndSaveScore }),
    };
    await hookFn(hook())(vote, {});
    expect(calculateAndSaveScore).toHaveBeenCalledTimes(1);
  });
});
