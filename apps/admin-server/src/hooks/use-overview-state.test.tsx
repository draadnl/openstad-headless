// @vitest-environment jsdom
import React, { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  useClampPage,
  useFetchReady,
  useOverviewState,
  useOverviewStateReset,
} from './use-overview-state';

const handlers: Record<string, Set<(url: string) => void>> = {};
const router = {
  isReady: true,
  asPath: '/projects/2/resources',
  events: {
    on: (name: string, fn: (url: string) => void) => {
      (handlers[name] ||= new Set()).add(fn);
    },
    off: (name: string, fn: (url: string) => void) => {
      handlers[name]?.delete(fn);
    },
  },
};
vi.mock('next/router', () => ({ useRouter: () => router }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = 'openstad-admin-overview-state';
const defaults = { page: 0, term: '', tag: null as number | null };
const validate = { tag: (v: unknown) => v === null || typeof v === 'number' };

let current: ReturnType<typeof useOverviewState<typeof defaults>>;
function App() {
  current = useOverviewState(defaults, validate);
  useOverviewStateReset();
  return null;
}

describe('useOverviewState', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.sessionStorage.clear();
    Object.keys(handlers).forEach((k) => delete handlers[k]);
    router.isReady = true;
    router.asPath = '/projects/2/resources';
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const seed = (state: object) =>
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ '/projects/2/resources': state })
    );
  const mount = () => act(() => root.render(<App />));

  it('restores stored fields on mount', () => {
    seed({ page: 3, term: 'bike' });
    mount();
    expect(current[0]).toEqual({ page: 3, term: 'bike', tag: null });
  });

  it('restores a null-default field through its validator', () => {
    seed({ tag: 7 });
    mount();
    expect(current[0].tag).toBe(7);
  });

  it('ignores a wrong-typed field', () => {
    seed({ page: 'three', term: 5, tag: 'x' });
    mount();
    expect(current[0]).toEqual(defaults);
  });

  it('saves every patch', () => {
    mount();
    act(() => current[1]({ page: 4 }));
    expect(current[0].page).toBe(4);
    const stored = JSON.parse(window.sessionStorage.getItem(KEY)!);
    expect(stored['/projects/2/resources'].page).toBe(4);
  });

  it('does not read or write before the router is ready', () => {
    seed({ page: 3 });
    const before = window.sessionStorage.getItem(KEY);
    router.isReady = false;
    router.asPath = '/projects/[project]/resources';
    mount();
    expect(current[0]).toEqual(defaults);
    act(() => current[1]({ term: 'early' }));
    expect(window.sessionStorage.getItem(KEY)).toBe(before);

    router.isReady = true;
    router.asPath = '/projects/2/resources';
    mount();
    expect(current[0]).toEqual({ page: 3, term: 'early', tag: null });
  });

  it('routeChangeComplete to another section clears the state', () => {
    seed({ page: 3 });
    mount();
    act(() =>
      handlers['routeChangeComplete'].forEach((fn) => fn('/projects/2/widgets'))
    );
    expect(window.sessionStorage.getItem(KEY)).toBe('{}');
  });

  it('routeChangeComplete to a detail page keeps the state', () => {
    seed({ page: 3 });
    mount();
    act(() => handlers['routeChangeComplete'].forEach((fn) => fn('/users/5')));
    expect(JSON.parse(window.sessionStorage.getItem(KEY)!)).toHaveProperty(
      '/projects/2/resources'
    );
  });

  it('routeChangeComplete inside the section keeps the state', () => {
    seed({ page: 3 });
    mount();
    act(() =>
      handlers['routeChangeComplete'].forEach((fn) =>
        fn('/projects/2/comments')
      )
    );
    expect(JSON.parse(window.sessionStorage.getItem(KEY)!)).toHaveProperty(
      '/projects/2/resources'
    );
  });

  it('routeChangeStart alone does not clear', () => {
    seed({ page: 3 });
    mount();
    expect(handlers['routeChangeStart']?.size ?? 0).toBe(0);
    expect(handlers['routeChangeComplete'].size).toBe(1);
    expect(window.sessionStorage.getItem(KEY)).not.toBe('{}');
  });

  it('passes the stored box as 2nd arg to validators', () => {
    seed({ page: 3, tag: 7 });
    const spy = vi.fn(() => true);
    function Spy() {
      useOverviewState(defaults, { tag: spy });
      return null;
    }
    act(() => root.render(<Spy />));
    expect(spy).toHaveBeenCalledWith(7, { page: 3, tag: 7 });
  });

  it('hydrated is false before isReady and true after', () => {
    router.isReady = false;
    router.asPath = '/projects/[project]/resources';
    mount();
    expect(current[2]).toBe(false);
    router.isReady = true;
    router.asPath = '/projects/2/resources';
    mount();
    expect(current[2]).toBe(true);
  });

  it('hydrated drops for another project box and returns once it was read', () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({
        '/projects/2/resources': { page: 2 },
        '/projects/3/resources': { page: 5 },
      })
    );
    mount();
    expect(current[2]).toBe(true);
    expect(current[0].page).toBe(2);
    router.asPath = '/projects/3/resources';
    const seen: boolean[] = [];
    function Spy() {
      const r = useOverviewState(defaults, validate);
      seen.push(r[2]);
      return null;
    }
    act(() => root.render(<Spy />));
    expect(seen[0]).toBe(false);
    expect(seen[seen.length - 1]).toBe(true);
  });

  it('unsubscribes on unmount', () => {
    mount();
    act(() => root.unmount());
    expect(handlers['routeChangeComplete'].size).toBe(0);
    root = createRoot(container);
  });
});

describe('useClampPage', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const onClamp = vi.fn();
  function Clamp({ page, total }: { page: number; total: number }) {
    useClampPage(page, total, onClamp);
    return null;
  }
  const run = (page: number, total: number) =>
    act(() => root.render(<Clamp page={page} total={total} />));

  beforeEach(() => onClamp.mockClear());

  it('clamps to the last page when the page is too far', () => {
    run(5, 3);
    expect(onClamp).toHaveBeenCalledWith(2);
  });
  it('does nothing when the total is 0 (unknown or empty)', () => {
    run(5, 0);
    expect(onClamp).not.toHaveBeenCalled();
  });
  it('does nothing when the page is valid', () => {
    run(2, 3);
    expect(onClamp).not.toHaveBeenCalled();
  });
});

describe('useFetchReady', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });
  let ready: boolean;
  function Probe(p: { h: boolean; term: string; deb: string; k?: string }) {
    ready = useFetchReady(p.h, p.term, p.deb, p.k);
    return null;
  }
  const run = (h: boolean, term: string, deb: string, k?: string) =>
    act(() => root.render(<Probe h={h} term={term} deb={deb} k={k} />));
  const runStrict = (h: boolean, term: string, deb: string, k?: string) =>
    act(() =>
      root.render(
        <React.StrictMode>
          <Probe h={h} term={term} deb={deb} k={k} />
        </React.StrictMode>
      )
    );

  it('waits for hydration and debounce, then stays true', () => {
    run(false, 'a', 'a');
    expect(ready).toBe(false);
    run(true, 'ab', 'a');
    expect(ready).toBe(false);
    run(true, 'ab', 'ab');
    expect(ready).toBe(true);
    run(true, 'abc', 'ab');
    expect(ready).toBe(true);
  });

  it('stays true when the term changes after the latch (StrictMode)', () => {
    runStrict(false, 'a', 'a');
    expect(ready).toBe(false);
    runStrict(true, 'ab', 'ab');
    expect(ready).toBe(true);
    runStrict(true, 'abc', 'ab');
    expect(ready).toBe(true);
  });

  it('closes again for another resetKey and opens when the new box is read', () => {
    run(true, 'a', 'a', '2');
    expect(ready).toBe(true);
    run(false, 'a', 'a', '3');
    expect(ready).toBe(false);
    run(true, 'a', 'a', '3');
    expect(ready).toBe(true);
  });

  it('2 -> 3 -> 2 before the condition holds stays closed until it holds', () => {
    run(true, 'a', 'a', '2');
    expect(ready).toBe(true);
    run(false, 'a', 'a', '3');
    run(false, 'b', 'a', '2');
    expect(ready).toBe(false);
    run(true, 'b', 'a', '2');
    expect(ready).toBe(false);
    run(true, 'b', 'b', '2');
    expect(ready).toBe(true);
  });
});

describe('useClampPage with inline callbacks', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('calls once per (page,totalPages) change even with a new callback each render', () => {
    const calls = vi.fn();
    function Clamp({ page, total }: { page: number; total: number }) {
      useClampPage(page, total, (last) => calls(last));
      return null;
    }
    const run = (page: number, total: number) =>
      act(() => root.render(<Clamp page={page} total={total} />));
    run(5, 3);
    run(5, 3);
    run(5, 3);
    expect(calls).toHaveBeenCalledTimes(1);
    run(6, 3);
    expect(calls).toHaveBeenCalledTimes(2);
  });
});

describe('useOverviewStateReset pruning', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    window.sessionStorage.clear();
    Object.keys(handlers).forEach((k) => delete handlers[k]);
    router.isReady = true;
    router.asPath = '/projects/2/resources';
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });
  function Reset() {
    useOverviewStateReset();
    return null;
  }

  it('does not prune again on a new asPath; the event prunes once', () => {
    act(() => root.render(<Reset />));
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ '/projects/2/widgets': { page: 1 } })
    );
    router.asPath = '/projects/2/comments';
    act(() => root.render(<Reset />));
    expect(window.sessionStorage.getItem(KEY)).toContain('/projects/2/widgets');

    const spy = vi.spyOn(Storage.prototype, 'setItem');
    act(() =>
      handlers['routeChangeComplete'].forEach((fn) =>
        fn('/projects/2/comments')
      )
    );
    expect(spy).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem(KEY)).toBe('{}');
    spy.mockRestore();
  });
});

describe('router event sequence', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    window.sessionStorage.clear();
    Object.keys(handlers).forEach((k) => delete handlers[k]);
    router.isReady = true;
    router.asPath = '/projects/2/resources';
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  let seen: { page: number; term: string };
  let patchOverview: (patch: Partial<{ page: number; term: string }>) => void;
  function Overview() {
    const [state, patch] = useOverviewState({ page: 0, term: '' });
    seen = state;
    patchOverview = patch;
    return null;
  }
  function Shell() {
    useOverviewStateReset();
    return null;
  }
  const show = (overview: boolean) =>
    act(() =>
      root.render(
        <>
          <Shell />
          {overview && <Overview />}
        </>
      )
    );
  const navigate = (url: string) => {
    router.asPath = url;
    act(() => handlers['routeChangeComplete'].forEach((fn) => fn(url)));
  };
  const startOnResources = () => {
    show(true);
    act(() => patchOverview({ page: 3, term: 'bike' }));
  };

  it('a menu page of another section resets the overview', () => {
    startOnResources();
    navigate('/projects/2/widgets');
    show(false);
    navigate('/projects/2/resources');
    show(true);
    expect(seen).toEqual({ page: 0, term: '' });
  });

  it('a detail page keeps the overview state', () => {
    startOnResources();
    navigate('/projects/2/resources/5');
    show(false);
    navigate('/projects/2/resources');
    show(true);
    expect(seen).toEqual({ page: 3, term: 'bike' });
  });

  it('a menu page inside the same section keeps the overview state', () => {
    startOnResources();
    navigate('/projects/2/comments');
    show(false);
    navigate('/projects/2/resources');
    show(true);
    expect(seen).toEqual({ page: 3, term: 'bike' });
  });
});
