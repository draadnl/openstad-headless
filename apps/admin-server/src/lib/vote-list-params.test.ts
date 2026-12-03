import { describe, expect, it } from 'vitest';

import { buildVoteListParams } from './vote-list-params';

const base = {
  page: 2,
  pageLimit: 200,
  sortField: 'createdAt',
  sortDirection: 'desc' as const,
  filterSearchType: '',
  searchTerm: '',
};

const obj = (p: URLSearchParams) => Object.fromEntries(p.entries());

describe('buildVoteListParams', () => {
  it('builds the default list params', () => {
    expect(obj(buildVoteListParams(base))).toEqual({
      page: '2',
      limit: '200',
      pageSize: '200',
      includeResource: '1',
      sortBy: 'createdAt',
      orderBy: 'DESC',
    });
  });

  it('keeps the same param order as the old inline code', () => {
    expect(buildVoteListParams(base).toString()).toBe(
      'page=2&limit=200&pageSize=200&includeResource=1&sortBy=createdAt&orderBy=DESC'
    );
  });

  it.each([
    ['id', '5', 'id', '5'],
    ['createdAt', '2024-01-01', 'createdAt', '2024-01-01'],
    ['resourceId', '7', 'resourceId', '7'],
    ['userId', '9', 'userId', '9'],
    ['ip', '1.2.3.4', 'ip', '1.2.3.4'],
    ['opinion', 'yes', 'opinion', 'yes'],
    ['opinion', 'no', 'opinion', 'no'],
  ])('applies the %s filter', (type, term, key, value) => {
    const p = buildVoteListParams({
      ...base,
      filterSearchType: type,
      searchTerm: term,
    });
    expect(p.get(key)).toBe(value);
  });

  it.each([
    ['id', 'abc'],
    ['id', '0'],
    ['id', '-3'],
    ['resourceId', 'abc'],
    ['userId', '0'],
    ['opinion', 'maybe'],
  ])('ignores invalid %s value %s', (type, term) => {
    const p = buildVoteListParams({
      ...base,
      filterSearchType: type,
      searchTerm: term,
    });
    expect(p.get(type)).toBeNull();
  });

  it('ignores the filter without a type or term', () => {
    expect(
      buildVoteListParams({ ...base, searchTerm: '5' }).get('id')
    ).toBeNull();
    expect(
      buildVoteListParams({ ...base, filterSearchType: 'ip' }).get('ip')
    ).toBeNull();
  });

  it('noPagination drops page and limits', () => {
    const p = buildVoteListParams({ ...base, noPagination: true });
    expect(p.get('noPagination')).toBe('true');
    expect(p.has('page')).toBe(false);
    expect(p.has('limit')).toBe(false);
    expect(p.has('pageSize')).toBe(false);
  });

  it('export variant has no filters or sorting', () => {
    const p = buildVoteListParams({
      ...base,
      filterSearchType: 'ip',
      searchTerm: '1.2.3.4',
      includeFilters: false,
      includeSorting: false,
    });
    expect(obj(p)).toEqual({
      page: '2',
      limit: '200',
      pageSize: '200',
      includeResource: '1',
    });
  });

  it('can leave out includeResource', () => {
    const p = buildVoteListParams({ ...base, includeResource: false });
    expect(p.has('includeResource')).toBe(false);
  });
});
