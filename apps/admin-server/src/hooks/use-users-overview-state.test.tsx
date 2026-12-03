// @vitest-environment jsdom
import {
  USER_PAGE_SIZE_OPTIONS,
  useUsersOverviewState,
} from '@/hooks/use-users-overview-state';
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { useDebouncedValue } from 'rooks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const router = {
  isReady: true,
  asPath: '/users',
  events: { on() {}, off() {} },
};
vi.mock('next/router', () => ({ useRouter: () => router }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = 'openstad-admin-overview-state';

let current: ReturnType<typeof useUsersOverviewState>;
function App() {
  current = useUsersOverviewState();
  useDebouncedValue(current[0].searchQuery, 600);
  return <input readOnly value={current[0].searchQuery} />;
}

describe('users overview state', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    window.sessionStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('restores page and search on mount and the debounced search does not reset the page', () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ '/users': { currentPage: 2, searchQuery: 'a' } })
    );
    act(() => root.render(<App />));
    expect(current[0].currentPage).toBe(2);
    expect(container.querySelector('input')!.value).toBe('a');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(current[0].currentPage).toBe(2);
    expect(current[0].searchQuery).toBe('a');
  });

  it('ignores an unsupported stored sort field', () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ '/users': { sortField: 'evil', showAll: true } })
    );
    act(() => root.render(<App />));
    expect(current[0].sortField).toBe('name');
    expect(current[0].showAll).toBe(true);
  });

  it.each([{ currentPage: -1 }, { currentPage: 1.5 }, { pageSize: 1234 }])(
    'falls back to defaults for %o',
    (bad) => {
      window.sessionStorage.setItem(KEY, JSON.stringify({ '/users': bad }));
      act(() => root.render(<App />));
      expect(current[0].currentPage).toBe(0);
      expect(current[0].pageSize).toBe(25);
    }
  );

  it('keeps a valid page size', () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ '/users': { currentPage: 1, pageSize: 100 } })
    );
    act(() => root.render(<App />));
    expect(current[0].pageSize).toBe(100);
    expect(USER_PAGE_SIZE_OPTIONS).toContain(100);
  });

  it('keeps any positive page size when showAll is true', () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ '/users': { showAll: true, pageSize: 1234 } })
    );
    act(() => root.render(<App />));
    expect(current[0].pageSize).toBe(1234);
  });
});
