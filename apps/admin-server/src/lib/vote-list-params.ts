export type VoteListParamsInput = {
  page: number;
  pageLimit: number;
  sortField: string;
  sortDirection: 'asc' | 'desc';
  filterSearchType: string;
  searchTerm: string;
  includeFilters?: boolean;
  includeSorting?: boolean;
  noPagination?: boolean;
  includeResource?: boolean;
};

export function buildVoteListParams({
  page,
  pageLimit,
  sortField,
  sortDirection,
  filterSearchType,
  searchTerm,
  includeFilters = true,
  includeSorting = true,
  noPagination = false,
  includeResource = true,
}: VoteListParamsInput): URLSearchParams {
  const params = new URLSearchParams();

  if (noPagination) {
    params.set('noPagination', 'true');
  } else {
    params.set('page', page.toString());
    params.set('limit', pageLimit.toString());
    params.set('pageSize', pageLimit.toString());
  }
  if (includeResource) {
    params.set('includeResource', '1');
  }

  if (includeSorting) {
    params.set('sortBy', sortField);
    params.set('orderBy', sortDirection.toUpperCase());
  }

  if (includeFilters && filterSearchType && searchTerm) {
    if (filterSearchType === 'id' && Number(searchTerm) > 0) {
      params.set('id', searchTerm);
    }
    if (filterSearchType === 'createdAt') {
      params.set('createdAt', searchTerm);
    }
    if (filterSearchType === 'resourceId' && Number(searchTerm) > 0) {
      params.set('resourceId', searchTerm);
    }
    if (filterSearchType === 'userId' && Number(searchTerm) > 0) {
      params.set('userId', searchTerm);
    }
    if (filterSearchType === 'ip') {
      params.set('ip', searchTerm);
    }
    if (
      filterSearchType === 'opinion' &&
      (searchTerm === 'yes' || searchTerm === 'no')
    ) {
      params.set('opinion', searchTerm);
    }
  }

  return params;
}
