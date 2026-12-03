export type Id = string | number;

export function togglePageSelection<T extends Id>(
  selected: T[],
  pageIds: T[],
  checked: boolean
): T[] {
  if (checked) {
    return Array.from(new Set([...selected, ...pageIds]));
  }
  const pageSet = new Set(pageIds);
  return selected.filter((id) => !pageSet.has(id));
}

export function isPageFullySelected<T extends Id>(
  selected: T[],
  pageIds: T[]
): boolean {
  if (pageIds.length === 0) return false;
  const selectedSet = new Set(selected);
  return pageIds.every((id) => selectedSet.has(id));
}

export function shouldOfferSelectAll<T extends Id>(
  selected: T[],
  pageIds: T[],
  totalCount: number
): boolean {
  return isPageFullySelected(selected, pageIds) && selected.length < totalCount;
}

export function chunkIds<T>(ids: T[], size = 500): T[][] {
  const chunks: T[][] = [];
  if (size < 1) return chunks;
  for (let i = 0; i < ids.length; i += size) {
    chunks.push(ids.slice(i, i + size));
  }
  return chunks;
}

export async function deleteInChunks<T>(
  ids: T[],
  deleteFn: (chunk: T[]) => Promise<unknown>,
  size = 500
): Promise<{
  deleted: number;
  processed: number;
  remaining: T[];
  error?: unknown;
}> {
  let deleted = 0;
  let processed = 0;
  for (const chunk of chunkIds(ids, size)) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const n = await deleteFn(chunk);
      deleted += typeof n === 'number' ? n : chunk.length;
      processed += chunk.length;
    } catch (error) {
      return { deleted, processed, remaining: ids.slice(processed), error };
    }
  }
  return { deleted, processed, remaining: [] };
}

export function bulkDeleteMessage({
  deleted,
  processed,
  total,
  error,
  singular,
  plural,
  cascaded = 0,
}: {
  deleted: number;
  processed: number;
  total: number;
  error?: unknown;
  singular: string;
  plural: string;
  cascaded?: number;
}): string {
  const notFound = Math.max(0, processed - deleted);
  const shown = deleted + cascaded;
  const noun = shown === 1 ? singular : plural;
  const notFoundText = notFound > 0 ? `, ${notFound} niet gevonden` : '';
  if (error) {
    return `${shown} van ${total} ${plural} verwijderd${notFoundText}, daarna ging er iets mis`;
  }
  if (notFound > 0) {
    return `${shown} ${noun} verwijderd${notFoundText}`;
  }
  return `${shown} ${noun} succesvol verwijderd`;
}

export function bulkDeleteQuestion(
  count: number,
  singular: string,
  plural: string
): string {
  return `Weet je zeker dat je ${count.toLocaleString('nl-NL')} ${
    count === 1 ? singular : plural
  } wilt verwijderen?`;
}

export function removeFromSelection<T extends Id>(selected: T[], id: T): T[] {
  return selected.filter((x) => x !== id);
}
