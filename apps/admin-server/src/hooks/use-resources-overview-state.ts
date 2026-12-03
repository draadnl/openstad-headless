import { useOverviewState } from '@/hooks/use-overview-state';
import { isOneOf, isPageIndex } from '@/lib/overview-state';
import { useEffect } from 'react';

export const RESOURCE_PAGE_SIZES = [10, 25, 50, 100, 250];

export type ResourceSortDirection = 'asc' | 'desc';

export function useResourcesOverviewState(tags: { id: number }[] | undefined) {
  const [overview, patchOverview, hydrated] = useOverviewState(
    {
      page: 0,
      pageLimit: 10,
      filterSearchType: '',
      searchTerm: '',
      sortField: 'date-added',
      sortDirection: 'desc' as ResourceSortDirection,
      filterTagId: null as number | null,
      view: 'list' as 'list' | 'map',
    },
    {
      page: isPageIndex,
      pageLimit: isOneOf(RESOURCE_PAGE_SIZES),
      filterTagId: (v) => v === null || typeof v === 'number',
      sortDirection: (v) => v === 'asc' || v === 'desc',
      view: (v) => v === 'list' || v === 'map',
    }
  );

  const { filterTagId } = overview;
  useEffect(() => {
    if (!Array.isArray(tags) || filterTagId === null) return;
    if (!tags.some((tag) => tag.id === filterTagId)) {
      patchOverview({ filterTagId: null, page: 0 });
    }
  }, [tags, filterTagId, patchOverview]);

  return [overview, patchOverview, hydrated] as const;
}
