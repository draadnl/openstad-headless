import { useOverviewState } from '@/hooks/use-overview-state';
import { isOneOf, isPageIndex } from '@/lib/overview-state';
import { useEffect } from 'react';

export const COMMENT_PAGE_SIZES = [10, 25, 50, 100, 250];

export type CommentSortDirection = 'asc' | 'desc';

export function toResourceOptions(result: {
  data?: any[] | null;
  isLoading?: boolean;
}): { id: number; name: string }[] | null {
  if (result.isLoading || !result.data) return null;
  return result.data.map((resource: any) => {
    const title =
      resource?.title && resource.title.length > 50
        ? `${resource.title.slice(0, 50)}...`
        : resource?.title || '';
    return { id: resource.id, name: title };
  });
}

export function useCommentsOverviewState(
  resources: { id: number; name: string }[] | null
) {
  const [overview, patchOverview, hydrated] = useOverviewState(
    {
      page: 0,
      pageLimit: 10,
      filterSearchType: '',
      searchTerm: '',
      sortField: 'createdAt',
      sortDirection: 'desc' as CommentSortDirection,
      activeResource: '0',
    },
    {
      page: isPageIndex,
      pageLimit: isOneOf(COMMENT_PAGE_SIZES),
      sortDirection: (v) => v === 'asc' || v === 'desc',
      activeResource: (v) =>
        v === '0' || (typeof v === 'string' && /^\d+$/.test(v)),
    }
  );

  const { activeResource } = overview;
  useEffect(() => {
    if (!resources || activeResource === '0') return;
    if (!resources.some((resource) => String(resource.id) === activeResource)) {
      patchOverview({ activeResource: '0', page: 0 });
    }
  }, [resources, activeResource, patchOverview]);

  return [overview, patchOverview, hydrated] as const;
}
