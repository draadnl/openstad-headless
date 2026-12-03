import { useOverviewState } from '@/hooks/use-overview-state';
import { useEffect, useState } from 'react';

export type SubmissionSortDirection = 'asc' | 'desc';

export function useSubmissionsOverviewState(
  widgets: { id: number; name: string }[] | null
) {
  const [overview, patchOverview] = useOverviewState(
    {
      filterSearchType: '',
      searchTerm: '',
      sortField: 'createdAt',
      sortDirection: 'desc' as SubmissionSortDirection,
      activeWidget: '0',
    },
    {
      sortDirection: (v) => v === 'asc' || v === 'desc',
    }
  );
  const [selectedItems, setSelectedItems] = useState<number[]>([]);

  const { activeWidget } = overview;
  useEffect(() => {
    if (!widgets || activeWidget === '0') return;
    const id = activeWidget.split(' - ')[0];
    if (!widgets.some((widget) => String(widget.id) === id)) {
      patchOverview({ activeWidget: '0' });
      setSelectedItems([]);
    }
  }, [widgets, activeWidget, patchOverview]);

  const selectWidget = (value: string) => {
    patchOverview({ activeWidget: value });
    setSelectedItems([]);
  };

  return {
    overview,
    patchOverview,
    selectedItems,
    setSelectedItems,
    selectWidget,
  };
}
