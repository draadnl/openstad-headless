import { applySort } from '@/components/ui/sortTable';
import { type Validators, useOverviewState } from '@/hooks/use-overview-state';
import { useMemo } from 'react';

export type SortDirection = 'up' | 'down';

export type BaseState = {
  filterSearchType: string;
  searchTerm: string;
  sortKey: string;
  sortDirection: SortDirection;
};

export type ClientOverviewState<E> = BaseState & E;

export function matchRows(rows: any[], term: string, type: string): any[] {
  if (term.length < 1) return rows;
  const lower = term.toLowerCase();
  return rows.filter((item) =>
    type
      ? String(item[type] || '')
          .toLowerCase()
          .includes(lower)
      : Object.values(item).some((val) =>
          String(val || '')
            .toLowerCase()
            .includes(lower)
        )
  );
}

/** Remembered search, filter and sort state for an overview, plus the filtered and sorted rows. */
export function useClientOverview<E extends Record<string, unknown> = {}>(
  data: any[] | null | undefined,
  extraDefaults?: E,
  options?: {
    filter?: (rows: any[], state: ClientOverviewState<E>) => any[];
    validate?: Validators<ClientOverviewState<E>>;
  }
) {
  const defaults = {
    filterSearchType: '',
    searchTerm: '',
    sortKey: '',
    sortDirection: 'up',
    ...extraDefaults,
  } as ClientOverviewState<E>;
  const validators = {
    sortDirection: (v: unknown) => v === 'up' || v === 'down',
    ...options?.validate,
  } as Validators<ClientOverviewState<E>>;
  const [state, patch] = useOverviewState<ClientOverviewState<E>>(
    defaults,
    validators
  );

  const rows = useMemo(() => {
    const source = data || [];
    const filtered = options?.filter
      ? options.filter(source, state)
      : matchRows(source, state.searchTerm, state.filterSearchType);
    return state.sortKey
      ? applySort(state.sortKey, state.sortDirection, filtered)
      : filtered;
  }, [data, state, options?.filter]);

  const toggleSort = (key: string) =>
    patch({
      sortKey: key,
      sortDirection:
        state.sortKey === key && state.sortDirection === 'up' ? 'down' : 'up',
    } as Partial<ClientOverviewState<E>>);

  const sortButton = (key: string) => {
    const active = state.sortKey === key;
    return {
      className: `filter-button${active ? ' font-bold text-black' : ''}${
        active && state.sortDirection === 'up' ? ' --up' : ''
      }`,
      onClick: () => toggleSort(key),
    };
  };

  return { rows, state, patch, sortButton };
}
