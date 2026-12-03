export type ResourceListParamsOptions = {
  sort?: string;
  searchField?: string;
  searchTerm?: string;
  tags?: Array<number>;
};

export type ResourceListParamsInput = {
  page?: number;
  pageSize?: number;
  options?: ResourceListParamsOptions;
  noPagination?: boolean;
};

export function buildResourceListParams({
  page,
  pageSize,
  options,
  noPagination = false,
}: ResourceListParamsInput): URLSearchParams {
  const params = new URLSearchParams({
    includeUser: '1',
    includeVoteCount: '1',
    includeTags: '1',
  });

  if (noPagination) {
    params.set('noPagination', 'true');
  } else if (page !== undefined && pageSize !== undefined) {
    params.set('page', page.toString());
    params.set('pageSize', pageSize.toString());
  }
  if (options?.sort?.trim()) {
    params.set('sort', options.sort.trim());
  }
  if (options?.searchTerm?.trim()) {
    const searchField =
      options.searchField && options.searchField !== ''
        ? options.searchField
        : 'text';
    params.set(`search[${searchField}]`, options.searchTerm.trim());
  }
  options?.tags?.forEach((tagId) => params.append('tags', String(tagId)));
  return params;
}
