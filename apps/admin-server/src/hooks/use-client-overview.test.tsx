// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { matchRows, useClientOverview } from './use-client-overview';

const router = {
  isReady: true,
  asPath: '/projects/2/tags',
  events: { on() {}, off() {} },
};
vi.mock('next/router', () => ({ useRouter: () => router }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = 'openstad-admin-overview-state';
type Row = { id: number; name: string };

let current: ReturnType<typeof useClientOverview>;
function App({ data }: { data: Row[] | undefined }) {
  current = useClientOverview(data);
  return (
    <div>
      <button id="h" {...current.sortButton('id')} />
      <ul>
        {current.rows.map((r) => (
          <li key={r.id}>{r.name}</li>
        ))}
      </ul>
    </div>
  );
}

const names = (c: HTMLElement) =>
  Array.from(c.querySelectorAll('li')).map((li) => li.textContent);

describe('useClientOverview', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.sessionStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const data: Row[] = [
    { id: 1, name: 'apple' },
    { id: 2, name: 'banana' },
    { id: 3, name: 'apricot' },
  ];

  it('applies a stored search + sort once the data arrives', () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({
        '/projects/2/tags': {
          filterSearchType: 'name',
          searchTerm: 'ap',
          sortKey: 'id',
          sortDirection: 'up',
        },
      })
    );
    act(() => root.render(<App data={undefined} />));
    expect(names(container)).toEqual([]);

    act(() => root.render(<App data={data} />));
    expect(names(container)).toEqual(['apricot', 'apple']);
    const h = container.querySelector('#h')!;
    expect(h.className).toContain('font-bold');
    expect(h.className).toContain('--up');
  });

  it('toggles direction on repeated clicks and stores it', () => {
    act(() => root.render(<App data={data} />));
    act(() => (container.querySelector('#h') as HTMLElement).click());
    expect(names(container)).toEqual(['apricot', 'banana', 'apple']);
    act(() => (container.querySelector('#h') as HTMLElement).click());
    expect(names(container)).toEqual(['apple', 'banana', 'apricot']);
    const stored = JSON.parse(window.sessionStorage.getItem(KEY)!);
    expect(stored['/projects/2/tags'].sortDirection).toBe('down');
  });

  it('ignores a stored sort direction that is not valid', () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ '/projects/2/tags': { sortDirection: 'sideways' } })
    );
    act(() => root.render(<App data={data} />));
    expect(current.state.sortDirection).toBe('up');
  });
});

const stableFilter = vi.fn((r: any[]) => r);

describe('useClientOverview with options.filter', () => {
  it('calls a stable filter once across rerenders with unchanged data', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    window.sessionStorage.clear();
    const rows: Row[] = [{ id: 1, name: 'apple' }];
    function Filtered() {
      useClientOverview(rows, undefined, { filter: stableFilter });
      return null;
    }
    act(() => root.render(<Filtered />));
    stableFilter.mockClear();
    act(() => root.render(<Filtered />));
    act(() => root.render(<Filtered />));
    expect(stableFilter).not.toHaveBeenCalled();
    act(() => root.unmount());
    container.remove();
  });

  it('re-filters the rows when the filter function changes', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    window.sessionStorage.clear();
    const rows: Row[] = [
      { id: 1, name: 'apple' },
      { id: 2, name: 'banana' },
    ];
    const onlyApple = (r: any[]) => r.filter((x) => x.name === 'apple');
    const onlyBanana = (r: any[]) => r.filter((x) => x.name === 'banana');
    function Filtered({ filter }: { filter: (r: any[]) => any[] }) {
      const { rows: visible } = useClientOverview(rows, undefined, { filter });
      return (
        <ul>
          {visible.map((r) => (
            <li key={r.id}>{r.name}</li>
          ))}
        </ul>
      );
    }
    act(() => root.render(<Filtered filter={onlyApple} />));
    expect(names(container)).toEqual(['apple']);
    act(() => root.render(<Filtered filter={onlyBanana} />));
    expect(names(container)).toEqual(['banana']);
    act(() => root.unmount());
    container.remove();
  });
});

describe('matchRows (same matching as searchTable)', () => {
  const rows = [
    { id: 1, name: 'Apple', type: 'x' },
    { id: 2, name: 'Pear', type: 'apple-ish' },
  ];
  it('matches one column when a type is given', () => {
    expect(matchRows(rows, 'APP', 'name')).toEqual([rows[0]]);
  });
  it('matches any value without a type', () => {
    expect(matchRows(rows, 'app', '')).toEqual(rows);
  });
  it('returns everything for an empty term', () => {
    expect(matchRows(rows, '', 'name')).toBe(rows);
  });
});
