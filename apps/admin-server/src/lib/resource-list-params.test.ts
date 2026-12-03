import { describe, expect, it } from 'vitest';

import { buildResourceListParams } from './resource-list-params';

const options = {
  sort: ' createdAt_desc ',
  searchField: 'title',
  searchTerm: ' fiets ',
  tags: [3, 7],
};

describe('buildResourceListParams', () => {
  it('builds the page list params exactly like before', () => {
    const params = buildResourceListParams({ page: 1, pageSize: 20, options });
    expect(params.toString()).toBe(
      'includeUser=1&includeVoteCount=1&includeTags=1&page=1&pageSize=20&sort=createdAt_desc&search%5Btitle%5D=fiets&tags=3&tags=7'
    );
  });

  it('includes search, sort and tags with noPagination, without page', () => {
    const params = buildResourceListParams({
      page: 1,
      pageSize: 20,
      options,
      noPagination: true,
    });
    expect(params.get('noPagination')).toBe('true');
    expect(params.get('sort')).toBe('createdAt_desc');
    expect(params.get('search[title]')).toBe('fiets');
    expect(params.getAll('tags')).toEqual(['3', '7']);
    expect(params.has('page')).toBe(false);
  });

  it('sends the same include flags, search, sort and tags as the paged list', () => {
    const paged = buildResourceListParams({ page: 1, pageSize: 20, options });
    const all = buildResourceListParams({ options, noPagination: true });
    paged.delete('page');
    paged.delete('pageSize');
    all.delete('noPagination');
    expect(all.toString()).toBe(paged.toString());
    expect(all.get('includeUser')).toBe('1');
    expect(all.get('includeVoteCount')).toBe('1');
    expect(all.get('includeTags')).toBe('1');
  });

  it('falls back to the text search field', () => {
    const params = buildResourceListParams({
      options: { searchTerm: 'x' },
    });
    expect(params.get('search[text]')).toBe('x');
  });
});
