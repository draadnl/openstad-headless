import { useOverviewState } from '@/hooks/use-overview-state';
import { isPageIndex } from '@/lib/overview-state';
import { useEffect } from 'react';

export type ChoiceguideSortDirection = 'asc' | 'desc';

export function useChoiceguideOverviewState(
  widgets: { id: number; name: string }[] | null
) {
  const [overview, patchOverview, hydrated] = useOverviewState(
    {
      page: 0,
      filterSearchType: '',
      searchTerm: '',
      sortField: 'createdAt',
      sortDirection: 'desc' as ChoiceguideSortDirection,
      activeWidget: '0',
    },
    {
      page: isPageIndex,
      sortDirection: (v) => v === 'asc' || v === 'desc',
    }
  );

  const { activeWidget } = overview;
  useEffect(() => {
    if (!widgets || activeWidget === '0') return;
    const id = activeWidget.split(' - ')[0];
    if (!widgets.some((widget) => String(widget.id) === id)) {
      patchOverview({ activeWidget: '0', page: 0 });
    }
  }, [widgets, activeWidget, patchOverview]);

  return [overview, patchOverview, hydrated] as const;
}
