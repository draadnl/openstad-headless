import { deleteInChunks } from '@/lib/bulk-selection';
import { validateProjectNumber } from '@/lib/validateProjectNumber';
import { buildVoteListParams } from '@/lib/vote-list-params';
import useSWR from 'swr';

export default function useVotes(projectId?: string) {
  const projectNumber: number | undefined = validateProjectNumber(projectId);

  const baseUrl = `/api/openstad/api/project/${projectNumber}/vote`;
  const url = baseUrl + '?includeResource';

  const { data, isLoading, error, mutate } = useSWR(projectNumber ? url : null);

  async function remove(id: string | number) {
    const res = await fetch(`${baseUrl}/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (res.ok) {
      const existingData = [...data];
      const updatedList = existingData.filter((ed) => ed.id !== id);
      mutate(updatedList);
      return updatedList;
    } else {
      throw new Error('Could not remove the vote');
    }
  }

  async function removeMany(ids: number[]) {
    const result = await deleteInChunks(ids, async (chunk) => {
      const res = await fetch(`${baseUrl}/delete`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ids: chunk }),
      });
      if (!res.ok) {
        throw new Error('Could not remove the votes');
      }
      const json = await res.json();
      return json?.deleted as number;
    });
    await mutate();
    return result;
  }

  async function fetchAllIds(state: {
    sortField: string;
    sortDirection: 'asc' | 'desc';
    filterSearchType: string;
    searchTerm: string;
  }): Promise<number[]> {
    const params = buildVoteListParams({
      ...state,
      page: 0,
      pageLimit: 0,
      noPagination: true,
      includeResource: false,
    });
    const res = await fetch(`${baseUrl}?${params.toString()}`);
    if (!res.ok) {
      throw new Error('Could not fetch the vote ids');
    }
    const json = await res.json();
    const records: { id: number }[] = json?.records || [];
    return records.map((r) => r.id);
  }

  return { data, isLoading, error, remove, removeMany, fetchAllIds };
}
