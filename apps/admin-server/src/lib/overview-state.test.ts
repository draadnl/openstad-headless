// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  boxKey,
  isMenuPage,
  isOneOf,
  isPageIndex,
  pruneOverviewState,
  readOverviewState,
  writeOverviewState,
} from './overview-state';

const KEY = 'openstad-admin-overview-state';

describe('boxKey', () => {
  it('uses the own path without query string and hash', () => {
    expect(boxKey('/projects/2/authentication/access-codes?page=3#x')).toBe(
      '/projects/2/authentication/access-codes'
    );
    expect(boxKey('/users')).toBe('/users');
    expect(boxKey('/')).toBe('/');
  });
});

describe('isMenuPage', () => {
  it('knows menu pages', () => {
    for (const p of [
      '/projects',
      '/users',
      '/settings',
      '/issues',
      '/projects/2',
      '/projects/2/resources?x=1',
      '/projects/2/settings/email',
      '/projects/2/authentication/access-codes',
    ]) {
      expect(isMenuPage(p)).toBe(true);
    }
  });
  it('treats deeper pages as detail pages', () => {
    for (const p of [
      '/projects/create',
      '/users/5',
      '/projects/2/resources/17',
      '/projects/2/widgets/choiceguide/9',
    ]) {
      expect(isMenuPage(p)).toBe(false);
    }
  });
});

describe('storage', () => {
  beforeEach(() => window.sessionStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('round-trips state per box', () => {
    writeOverviewState('/a', { page: 2 });
    writeOverviewState('/b', { page: 5 });
    expect(readOverviewState('/a')).toEqual({ page: 2 });
    expect(readOverviewState('/b')).toEqual({ page: 5 });
    expect(readOverviewState('/c')).toBeNull();
  });

  const COMMENTS = '/projects/2/comments';

  it('keeps a box on detail pages', () => {
    for (const url of [
      '/projects/2/resources/17',
      '/users/5',
      '/projects/2/widgets/choiceguide/9',
    ]) {
      writeOverviewState(COMMENTS, { page: 2 });
      pruneOverviewState(url);
      expect(readOverviewState(COMMENTS)).toEqual({ page: 2 });
    }
  });

  it('keeps a box on a menu page of the same section', () => {
    writeOverviewState(COMMENTS, { page: 2 });
    pruneOverviewState('/projects/2/resources');
    expect(readOverviewState(COMMENTS)).toEqual({ page: 2 });
  });

  it('drops a box on a menu page of another section or project', () => {
    for (const url of [
      '/projects/2/widgets',
      '/projects/2/settings',
      '/projects/3/comments',
      '/users',
      '/projects',
    ]) {
      writeOverviewState(COMMENTS, { page: 2 });
      pruneOverviewState(url);
      expect(readOverviewState(COMMENTS)).toBeNull();
    }
  });

  it('keeps the /projects box inside /projects and drops it on /users', () => {
    writeOverviewState('/projects', { page: 3 });
    pruneOverviewState('/projects/2/widgets');
    expect(readOverviewState('/projects')).toEqual({ page: 3 });
    pruneOverviewState('/users');
    expect(readOverviewState('/projects')).toBeNull();
  });

  it('keeps the /users box on /users and drops it on /projects', () => {
    writeOverviewState('/users', { page: 1 });
    pruneOverviewState('/users');
    expect(readOverviewState('/users')).toEqual({ page: 1 });
    pruneOverviewState('/projects');
    expect(readOverviewState('/users')).toBeNull();
  });

  it('keeps the access codes box in the settings section only', () => {
    const box = '/projects/2/authentication/access-codes';
    writeOverviewState(box, { page: 2 });
    pruneOverviewState('/projects/2/tags');
    expect(readOverviewState(box)).toEqual({ page: 2 });
    pruneOverviewState('/projects/2/resources');
    expect(readOverviewState(box)).toBeNull();
  });

  it('pruning on the project home drops project section boxes, keeps /projects', () => {
    writeOverviewState('/projects/2/comments', { page: 1 });
    writeOverviewState('/projects/2/tags', { page: 1 });
    writeOverviewState('/projects', { page: 3 });
    pruneOverviewState('/projects/2');
    expect(readOverviewState('/projects/2/comments')).toBeNull();
    expect(readOverviewState('/projects/2/tags')).toBeNull();
    expect(readOverviewState('/projects')).toEqual({ page: 3 });
  });

  it('ignores query strings', () => {
    writeOverviewState(COMMENTS, { page: 2 });
    pruneOverviewState('/projects/2/resources?page=9');
    expect(readOverviewState(COMMENTS)).toEqual({ page: 2 });
  });

  it('survives broken JSON', () => {
    window.sessionStorage.setItem(KEY, '{nope');
    expect(readOverviewState('/a')).toBeNull();
    expect(() => pruneOverviewState('/a')).not.toThrow();
    expect(() => writeOverviewState('/a', { x: 1 })).not.toThrow();
    expect(readOverviewState('/a')).toEqual({ x: 1 });
  });

  it('survives a throwing sessionStorage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readOverviewState('/a')).toBeNull();
    expect(() => writeOverviewState('/a', { x: 1 })).not.toThrow();
    expect(() => pruneOverviewState('/a')).not.toThrow();
  });
});

describe('validators', () => {
  it('isPageIndex accepts whole numbers from 0', () => {
    for (const v of [0, 3]) expect(isPageIndex(v)).toBe(true);
    for (const v of [-1, 1.5, '2', null]) expect(isPageIndex(v)).toBe(false);
  });
  it('isOneOf accepts only listed values', () => {
    const check = isOneOf(['a', 'b', null]);
    expect(check('a')).toBe(true);
    expect(check(null)).toBe(true);
    expect(check('c')).toBe(false);
  });
  it('isOneOf works for a page-size list with an "all" option', () => {
    const check = isOneOf([50, 100, 'all']);
    expect(check(100)).toBe(true);
    expect(check('all')).toBe(true);
    expect(check(77)).toBe(false);
    expect(check('100')).toBe(false);
  });
});
