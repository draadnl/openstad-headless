import { shouldOfferSelectAll } from '@/lib/bulk-selection';
import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

type Id = string | number;

type Props<T extends Id> = {
  selectedIds: T[];
  pageIds: T[];
  totalCount: number;
  fetchAllIds: () => Promise<T[]>;
  onSelectAll: (ids: T[]) => void;
  onClear: () => void;
  queryKey: string;
  errorMessage?: string;
};

const linkClass = 'text-sm underline text-primary disabled:opacity-50';

export function SelectAllMatching<T extends Id>({
  selectedIds,
  pageIds,
  totalCount,
  fetchAllIds,
  onSelectAll,
  onClear,
  queryKey,
  errorMessage = 'De stemmen konden niet worden geselecteerd',
}: Props<T>) {
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);

  useEffect(() => {
    generation.current += 1;
    setLoading(false);
  }, [queryKey]);

  const handleSelectAll = async () => {
    const myGeneration = ++generation.current;
    setLoading(true);
    try {
      const ids = await fetchAllIds();
      if (myGeneration !== generation.current) return;
      onSelectAll(ids);
    } catch (e) {
      if (myGeneration !== generation.current) return;
      toast.error(errorMessage);
    } finally {
      if (myGeneration === generation.current) setLoading(false);
    }
  };

  if (shouldOfferSelectAll(selectedIds, pageIds, totalCount)) {
    return (
      <button
        type="button"
        className={linkClass}
        disabled={loading}
        onClick={handleSelectAll}>
        {loading ? 'Laden...' : 'Alles selecteren'}
      </button>
    );
  }

  if (totalCount > 0 && selectedIds.length === totalCount) {
    return (
      <button type="button" className={linkClass} onClick={onClear}>
        Selectie wissen
      </button>
    );
  }

  return null;
}
