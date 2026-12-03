// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { useDebouncedValue } from 'rooks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import useComments from './use-comments';
import { useFetchReady, useOverviewState } from './use-overview-state';
import useResources from './use-resources';

const keys: unknown[] = [];
vi.mock('swr', () => ({
  default: (key: unknown) => {
    keys.push(key);
    return { data: undefined, mutate: vi.fn() };
  },
}));

const router = {
  isReady: false,
  asPath: '/projects/[project]/resources',
  query: { project: '2' } as Record<string, string>,
  events: { on: vi.fn(), off: vi.fn() },
};
vi.mock('next/router', () => ({ useRouter: () => router }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const STORAGE_KEY = 'openstad-admin-overview-state';

function Page({ kind }: { kind: 'resources' | 'comments' }) {
  const project = String(router.query.project);
  const [overview, , hydrated] = useOverviewState({
    page: 0,
    pageLimit: 10,
    searchTerm: '',
  });
  const [apiSearchTerm] = useDebouncedValue(overview.searchTerm, 400);
  const ready = useFetchReady(
    hydrated,
    overview.searchTerm,
    apiSearchTerm,
    project
  );
  const projectId = ready ? project : undefined;
  const options = { searchTerm: apiSearchTerm || undefined };
  if (kind === 'resources') {
    useResources(projectId, false, overview.page, overview.pageLimit, options);
  } else {
    useComments(
      projectId,
      '?includeAllComments=1',
      true,
      overview.page,
      overview.pageLimit,
      options
    );
  }
  return null;
}

describe('overview fetch gate', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    keys.length = 0;
    window.sessionStorage.clear();
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        '/projects/2/resources': { page: 2, searchTerm: 'abc' },
        '/projects/2/comments': { page: 2, searchTerm: 'abc' },
        '/projects/3/resources': { page: 4, searchTerm: 'xyz' },
      })
    );
    router.isReady = false;
    router.query = { project: '2' };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  for (const kind of ['resources', 'comments'] as const) {
    it(`${kind}: fetches exactly once, with the remembered page and search`, () => {
      router.asPath = `/projects/2/${kind}`;
      act(() => root.render(<Page kind={kind} />));
      expect(keys.filter((k) => k !== null)).toEqual([]);

      router.isReady = true;
      act(() => root.render(<Page kind={kind} />));
      expect(keys.filter((k) => k !== null)).toEqual([]);

      act(() => {
        vi.advanceTimersByTime(500);
      });
      act(() => root.render(<Page kind={kind} />));

      const fetched = new Set(keys.filter((k) => k !== null) as string[]);
      expect(fetched.size).toBe(1);
      const [url] = Array.from(fetched);
      expect(url).toContain('page=2');
      expect(url).toContain('abc');
    });
  }

  it('another project: one fetch per project, each with its own settings', () => {
    router.asPath = '/projects/2/resources';
    router.isReady = true;
    act(() => root.render(<Page kind="resources" />));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    act(() => root.render(<Page kind="resources" />));

    router.asPath = '/projects/3/resources';
    router.query = { project: '3' };
    act(() => root.render(<Page kind="resources" />));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    act(() => root.render(<Page kind="resources" />));

    const fetched = Array.from(
      new Set(keys.filter((k) => k !== null) as string[])
    );
    const p2 = fetched.filter((k) => k.includes('/project/2/'));
    const p3 = fetched.filter((k) => k.includes('/project/3/'));
    expect(p2).toHaveLength(1);
    expect(p3).toHaveLength(1);
    expect(p2[0]).toContain('page=2');
    expect(p2[0]).toContain('abc');
    expect(p3[0]).toContain('page=4');
    expect(p3[0]).toContain('xyz');
    expect(fetched).toHaveLength(2);
  });
});
