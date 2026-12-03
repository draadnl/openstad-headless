// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  COMMENT_PAGE_SIZES,
  toResourceOptions,
  useCommentsOverviewState,
} from './use-comments-overview-state';

const router = {
  isReady: true,
  asPath: '/projects/2/comments',
  events: { on() {}, off() {} },
};
vi.mock('next/router', () => ({ useRouter: () => router }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = 'openstad-admin-overview-state';
type Resources = { id: number; name: string }[] | null;

let current: ReturnType<typeof useCommentsOverviewState>;
function App({ resources }: { resources: Resources }) {
  current = useCommentsOverviewState(resources);
  return <input readOnly value={current[0].searchTerm} />;
}

describe('comments overview state', () => {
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

  const seed = (state: object) =>
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ '/projects/2/comments': state })
    );
  const render = (resources: Resources) =>
    act(() => root.render(<App resources={resources} />));
  const input = () => container.querySelector('input') as HTMLInputElement;

  it('mounts with the stored page and search term, also after resources load', () => {
    seed({ page: 2, searchTerm: 'x' });
    render(null);
    expect(current[0].page).toBe(2);
    expect(input().value).toBe('x');

    render([{ id: 5, name: 'Five' }]);
    expect(current[0].page).toBe(2);
    expect(input().value).toBe('x');
  });

  it('keeps a stored resource that still exists', () => {
    seed({ page: 1, activeResource: '5' });
    render(null);
    render([{ id: 5, name: 'Five (renamed)' }]);
    expect(current[0].activeResource).toBe('5');
    expect(current[0].page).toBe(1);
  });

  it('keeps a stored id when the resource got a new name', () => {
    seed({ page: 1, activeResource: '5' });
    render(null);
    render([{ id: 5, name: 'Brand new name' }]);
    expect(current[0].activeResource).toBe('5');
    expect(current[0].page).toBe(1);
  });

  it('treats an old "id - title" stored value as no filter', () => {
    seed({ page: 1, activeResource: '5 - Five' });
    render(null);
    expect(current[0].activeResource).toBe('0');
  });

  it('falls back to all resources (and page 0) when the stored one is gone', () => {
    seed({ page: 4, activeResource: '9' });
    render(null);
    expect(current[0].activeResource).toBe('9');
    render([{ id: 5, name: 'Five' }]);
    expect(current[0].activeResource).toBe('0');
    expect(current[0].page).toBe(0);
  });

  it('keeps the stored filter while useResources is loading (empty list)', () => {
    seed({ page: 4, activeResource: '9' });
    render(toResourceOptions({ data: [], isLoading: true }));
    expect(current[0].activeResource).toBe('9');
    expect(current[0].page).toBe(4);
  });

  it('drops the filter once loaded data lacks the resource', () => {
    seed({ page: 4, activeResource: '9' });
    render(toResourceOptions({ data: [], isLoading: true }));
    render(
      toResourceOptions({ data: [{ id: 5, title: 'Five' }], isLoading: false })
    );
    expect(current[0].activeResource).toBe('0');
  });

  it('keeps the filter once loaded data has the resource', () => {
    seed({ page: 4, activeResource: '5' });
    render(toResourceOptions({ data: [], isLoading: true }));
    render(
      toResourceOptions({ data: [{ id: 5, title: 'Five' }], isLoading: false })
    );
    expect(current[0].activeResource).toBe('5');
  });

  it.each([{ page: -1 }, { page: 1.5 }, { pageLimit: 33 }])(
    'falls back to defaults for %o',
    (bad) => {
      seed(bad);
      render(null);
      expect(current[0].page).toBe(0);
      expect(current[0].pageLimit).toBe(10);
    }
  );

  it('keeps a valid page and page size', () => {
    seed({ page: 2, pageLimit: 50 });
    render(null);
    expect(current[0].page).toBe(2);
    expect(current[0].pageLimit).toBe(50);
    expect(COMMENT_PAGE_SIZES).toContain(50);
  });
});

describe('toResourceOptions', () => {
  it('gives null while loading or without data, and shortens long titles', () => {
    expect(toResourceOptions({ data: [], isLoading: true })).toBeNull();
    expect(toResourceOptions({ data: undefined })).toBeNull();
    const long = 'x'.repeat(60);
    expect(
      toResourceOptions({ data: [{ id: 1, title: long }], isLoading: false })
    ).toEqual([{ id: 1, name: `${'x'.repeat(50)}...` }]);
  });
});
