import { describe, expect, it } from 'vitest';

import {
  buildCommentListParams,
  collectParentMap,
  excludeRepliesOfSelectedParents,
  getAllCommentIds,
} from './comment-list-params';

const options = {
  sort: ' createdAt_desc ',
  searchField: 'description',
  searchTerm: ' hallo ',
  sentiment: 'for',
};

describe('buildCommentListParams', () => {
  it('builds the page list params exactly like before', () => {
    const params = buildCommentListParams({ page: 2, pageSize: 50, options });
    expect(params.toString()).toBe(
      'page=2&pageSize=50&sort=createdAt_desc&search%5Bdescription%5D=hallo&sentiment=for'
    );
  });

  it('includes search, sort and sentiment with noPagination, without page', () => {
    const params = buildCommentListParams({
      page: 2,
      pageSize: 50,
      options,
      noPagination: true,
    });
    expect(params.get('noPagination')).toBe('true');
    expect(params.get('sort')).toBe('createdAt_desc');
    expect(params.get('search[description]')).toBe('hallo');
    expect(params.get('sentiment')).toBe('for');
    expect(params.has('page')).toBe(false);
    expect(params.has('pageSize')).toBe(false);
  });

  it('falls back to the text search field', () => {
    const params = buildCommentListParams({
      options: { searchTerm: 'x', searchField: '' },
    });
    expect(params.get('search[text]')).toBe('x');
  });

  it('is empty without page or options', () => {
    expect(buildCommentListParams({}).toString()).toBe('');
  });
});

describe('getAllCommentIds', () => {
  it('flattens replies, parents first', () => {
    const ids = getAllCommentIds([
      { id: 1, replies: [{ id: 2, replies: [{ id: 3 }] }] },
      { id: 4 },
    ]);
    expect(ids).toEqual([1, 2, 3, 4]);
  });
});

describe('getAllCommentIds with flat records', () => {
  it('counts every flat row once, also a reply whose parent is not in the list', () => {
    const flat = [
      { id: 1, parentId: null },
      { id: 2, parentId: 99 }, // parent 99 sits on another page
      { id: 3, parentId: 1 },
    ];
    const ids = getAllCommentIds(flat);
    expect(ids).toEqual([1, 2, 3]);
    expect(new Set(ids).size).toBe(flat.length);
  });
});

describe('excludeRepliesOfSelectedParents', () => {
  const parents = new Map<number, number | null>([
    [1, null],
    [2, 1],
    [3, 9],
  ]);
  it('drops a reply whose parent is also selected', () => {
    expect(excludeRepliesOfSelectedParents([1, 2], parents)).toEqual([1]);
  });
  it('keeps a reply whose parent is not selected', () => {
    expect(excludeRepliesOfSelectedParents([2, 3], parents)).toEqual([2, 3]);
  });
  it('keeps an unknown id', () => {
    expect(excludeRepliesOfSelectedParents([42], parents)).toEqual([42]);
  });
});

describe('collectParentMap', () => {
  it('reads flat rows and nested replies', () => {
    const map = collectParentMap(
      [{ id: 1, parentId: null, replies: [{ id: 2, parentId: 1 }] }, { id: 3 }],
      new Map()
    );
    expect(map.get(2)).toBe(1);
    expect(map.get(1)).toBeNull();
    expect(map.get(3)).toBeNull();
  });
});
