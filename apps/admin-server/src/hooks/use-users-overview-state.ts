import { useOverviewState } from '@/hooks/use-overview-state';
import { isPageIndex } from '@/lib/overview-state';

export const USER_SORT_FIELDS = ['email', 'name', 'postcode'] as const;
export type UserSortField = (typeof USER_SORT_FIELDS)[number];
export type UserSortDirection = 'asc' | 'desc';
export const DEFAULT_USER_PAGE_SIZE = 25;
export const USER_PAGE_SIZE_OPTIONS: number[] = [25, 50, 100, 250, 500];

export function useUsersOverviewState() {
  return useOverviewState(
    {
      currentPage: 0,
      pageSize: DEFAULT_USER_PAGE_SIZE,
      showAll: false,
      searchQuery: '',
      sortField: 'name' as UserSortField,
      sortDirection: 'asc' as UserSortDirection,
    },
    {
      currentPage: isPageIndex,
      pageSize: (v, stored) =>
        stored.showAll === true
          ? Number.isInteger(v) && (v as number) > 0
          : USER_PAGE_SIZE_OPTIONS.includes(v as number),
      showAll: (v) => typeof v === 'boolean',
      sortField: (v) => USER_SORT_FIELDS.includes(v as UserSortField),
      sortDirection: (v) => v === 'asc' || v === 'desc',
    }
  );
}
