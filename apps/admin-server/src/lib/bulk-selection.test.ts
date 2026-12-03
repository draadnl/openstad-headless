import { describe, expect, it, vi } from 'vitest';

import {
  bulkDeleteMessage,
  bulkDeleteQuestion,
  chunkIds,
  deleteInChunks,
  isPageFullySelected,
  removeFromSelection,
  shouldOfferSelectAll,
  togglePageSelection,
} from './bulk-selection';

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe('togglePageSelection', () => {
  it('adds page ids without duplicates', () => {
    expect(togglePageSelection([1, 9], [1, 2, 3], true)).toEqual([1, 9, 2, 3]);
  });
  it('removes only page ids and keeps other pages', () => {
    expect(togglePageSelection([1, 2, 9], [1, 2, 3], false)).toEqual([9]);
  });
});

describe('isPageFullySelected', () => {
  it('is true when all page ids are selected', () => {
    expect(isPageFullySelected([1, 2, 3, 4], [1, 2])).toBe(true);
  });
  it('is false when one is missing', () => {
    expect(isPageFullySelected([1], [1, 2])).toBe(false);
  });
  it('is false for an empty page', () => {
    expect(isPageFullySelected([1], [])).toBe(false);
  });
});

describe('shouldOfferSelectAll', () => {
  it('offers when page is full and more exist', () => {
    expect(shouldOfferSelectAll([1, 2], [1, 2], 10)).toBe(true);
  });
  it('does not offer when everything is already selected', () => {
    expect(shouldOfferSelectAll([1, 2], [1, 2], 2)).toBe(false);
  });
  it('does not offer when page is not fully selected', () => {
    expect(shouldOfferSelectAll([1], [1, 2], 10)).toBe(false);
  });
});

describe('chunkIds', () => {
  it('returns no chunks for 0 ids', () => {
    expect(chunkIds([])).toEqual([]);
  });
  it('keeps exactly 500 in one chunk', () => {
    const chunks = chunkIds(range(500));
    expect(chunks.map((c) => c.length)).toEqual([500]);
  });
  it('splits 501 into 500 + 1', () => {
    const chunks = chunkIds(range(501));
    expect(chunks.map((c) => c.length)).toEqual([500, 1]);
  });
  it('respects a custom size', () => {
    expect(chunkIds([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
  });
});

describe('deleteInChunks', () => {
  it('deletes everything chunk by chunk', async () => {
    const fn = vi.fn().mockResolvedValue(undefined);
    const res = await deleteInChunks(range(501), fn);
    expect(res).toEqual({ deleted: 501, processed: 501, remaining: [] });
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('does nothing for 0 ids', async () => {
    const fn = vi.fn();
    expect(await deleteInChunks([], fn)).toEqual({
      deleted: 0,
      processed: 0,
      remaining: [],
    });
    expect(fn).not.toHaveBeenCalled();
  });
  it('stops at a failure in chunk 2 and reports chunk 1 as deleted', async () => {
    const err = new Error('boom');
    const fn = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(err)
      .mockResolvedValue(undefined);
    const res = await deleteInChunks(range(1200), fn);
    expect(res).toEqual({
      deleted: 500,
      processed: 500,
      remaining: range(1200).slice(500),
      error: err,
    });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('sums the server counts instead of the chunk sizes', async () => {
    const fn = vi.fn().mockResolvedValueOnce(498).mockResolvedValueOnce(3);
    const res = await deleteInChunks(range(501), fn);
    expect(res).toEqual({ deleted: 501, processed: 501, remaining: [] });
  });
  it('falls back to the chunk length when deleteFn returns no number', async () => {
    const fn = vi.fn().mockResolvedValue({ ok: true });
    const res = await deleteInChunks(range(3), fn);
    expect(res).toEqual({ deleted: 3, processed: 3, remaining: [] });
  });
  it('keeps the server count of chunk 1 when chunk 2 fails', async () => {
    const err = new Error('boom');
    const fn = vi.fn().mockResolvedValueOnce(497).mockRejectedValueOnce(err);
    const res = await deleteInChunks(range(900), fn);
    expect(res).toEqual({
      deleted: 497,
      processed: 500,
      remaining: range(900).slice(500),
      error: err,
    });
  });
});

describe('deleteInChunks remaining', () => {
  it('keeps exactly the failed chunk when the server counted fewer than sent', async () => {
    const err = new Error('boom');
    const fn = vi.fn().mockResolvedValueOnce(480).mockRejectedValueOnce(err);
    const ids = range(1000);
    const res = await deleteInChunks(ids, fn);
    expect(res.deleted).toBe(480);
    expect(res.processed).toBe(500);
    expect(res.remaining).toEqual(ids.slice(500));
  });
});

describe('bulkDeleteMessage', () => {
  const base = { singular: 'stem', plural: 'stemmen' };
  it('reports not found ids', () => {
    expect(
      bulkDeleteMessage({ ...base, deleted: 480, processed: 500, total: 500 })
    ).toBe('480 stemmen verwijderd, 20 niet gevonden');
  });
  it('counts cascaded replies in the number but not as not found', () => {
    expect(
      bulkDeleteMessage({
        singular: 'reactie',
        plural: 'reacties',
        deleted: 3,
        processed: 3,
        total: 3,
        cascaded: 2,
      })
    ).toBe('5 reacties succesvol verwijderd');
  });
  it('reports plain success', () => {
    expect(
      bulkDeleteMessage({ ...base, deleted: 5, processed: 5, total: 5 })
    ).toBe('5 stemmen succesvol verwijderd');
  });
  it('uses the singular for one', () => {
    expect(
      bulkDeleteMessage({ ...base, deleted: 1, processed: 1, total: 1 })
    ).toBe('1 stem succesvol verwijderd');
  });
  it('reports a failure, including not found', () => {
    expect(
      bulkDeleteMessage({
        ...base,
        deleted: 480,
        processed: 500,
        total: 1000,
        error: new Error('x'),
      })
    ).toBe(
      '480 van 1000 stemmen verwijderd, 20 niet gevonden, daarna ging er iets mis'
    );
  });
});

describe('removeFromSelection', () => {
  it('removes only that id', () => {
    expect(removeFromSelection([1, 2, 3], 2)).toEqual([1, 3]);
    expect(removeFromSelection([1, 2], 9)).toEqual([1, 2]);
  });
});

describe('bulkDeleteQuestion', () => {
  it('names the count with Dutch number format', () => {
    expect(bulkDeleteQuestion(1240, 'stem', 'stemmen')).toBe(
      'Weet je zeker dat je 1.240 stemmen wilt verwijderen?'
    );
  });
  it('uses the singular for one', () => {
    expect(bulkDeleteQuestion(1, 'stem', 'stemmen')).toBe(
      'Weet je zeker dat je 1 stem wilt verwijderen?'
    );
  });
});
