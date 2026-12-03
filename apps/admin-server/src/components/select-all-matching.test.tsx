// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SelectAllMatching } from './select-all-matching';

const toastError = vi.hoisted(() => vi.fn());
vi.mock('react-hot-toast', () => ({
  default: { error: toastError, success: vi.fn() },
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

type Overrides = Partial<
  React.ComponentProps<typeof SelectAllMatching<number>>
>;

describe('SelectAllMatching', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    toastError.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = (overrides: Overrides = {}) =>
    act(async () => {
      root.render(
        <SelectAllMatching<number>
          selectedIds={[1, 2]}
          pageIds={[1, 2]}
          totalCount={5}
          fetchAllIds={() => Promise.resolve([1, 2, 3, 4, 5])}
          onSelectAll={() => {}}
          onClear={() => {}}
          queryKey="a"
          errorMessage="Mislukt"
          {...overrides}
        />
      );
    });

  const button = () => container.querySelector('button');

  it('shows nothing while the page is not fully selected', async () => {
    await render({ selectedIds: [1] });
    expect(button()).toBeNull();
  });

  it('offers "Alles selecteren" when the page is full and more exist', async () => {
    await render();
    expect(button()?.textContent).toBe('Alles selecteren');
  });

  it('shows "Laden..." disabled while pending, then passes the ids', async () => {
    let resolve!: (ids: number[]) => void;
    const onSelectAll = vi.fn();
    await render({
      fetchAllIds: () => new Promise<number[]>((r) => (resolve = r)),
      onSelectAll,
    });
    await act(async () => {
      button()!.click();
    });
    expect(button()?.textContent).toBe('Laden...');
    expect(button()?.disabled).toBe(true);
    await act(async () => resolve([1, 2, 3, 4, 5]));
    expect(onSelectAll).toHaveBeenCalledWith([1, 2, 3, 4, 5]);
  });

  it('shows an error toast and enables the button again when loading fails', async () => {
    const onSelectAll = vi.fn();
    await render({
      fetchAllIds: () => Promise.reject(new Error('nope')),
      onSelectAll,
    });
    await act(async () => {
      button()!.click();
    });
    expect(toastError).toHaveBeenCalledWith('Mislukt');
    expect(onSelectAll).not.toHaveBeenCalled();
    expect(button()?.disabled).toBe(false);
    expect(button()?.textContent).toBe('Alles selecteren');
  });

  it('shows "Selectie wissen" when everything is selected and calls onClear', async () => {
    const onClear = vi.fn();
    await render({ selectedIds: [1, 2, 3, 4, 5], totalCount: 5, onClear });
    expect(button()?.textContent).toBe('Selectie wissen');
    await act(async () => {
      button()!.click();
    });
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('ignores an answer that arrives after the queryKey changed', async () => {
    let resolve!: (ids: number[]) => void;
    const onSelectAll = vi.fn();
    const fetchAllIds = () => new Promise<number[]>((r) => (resolve = r));
    await render({ fetchAllIds, onSelectAll, queryKey: 'old' });
    await act(async () => {
      button()!.click();
    });
    await render({ fetchAllIds, onSelectAll, queryKey: 'new' });
    await act(async () => resolve([1, 2, 3, 4, 5]));
    expect(onSelectAll).not.toHaveBeenCalled();
    expect(button()?.textContent).toBe('Alles selecteren');
  });

  it('ignores a rejected answer after the queryKey changed (no toast)', async () => {
    let reject!: (e: Error) => void;
    const fetchAllIds = () => new Promise<number[]>((_, r) => (reject = r));
    await render({ fetchAllIds, queryKey: 'old' });
    await act(async () => {
      button()!.click();
    });
    await render({ fetchAllIds, queryKey: 'new' });
    await act(async () => reject(new Error('late')));
    expect(toastError).not.toHaveBeenCalled();
  });
});
