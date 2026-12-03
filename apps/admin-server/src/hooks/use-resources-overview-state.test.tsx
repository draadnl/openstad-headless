// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  RESOURCE_PAGE_SIZES,
  useResourcesOverviewState,
} from './use-resources-overview-state';

const router = {
  isReady: true,
  asPath: '/projects/2/resources',
  events: { on() {}, off() {} },
};
vi.mock('next/router', () => ({ useRouter: () => router }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = 'openstad-admin-overview-state';
type Tags = { id: number }[] | undefined;

let current: ReturnType<typeof useResourcesOverviewState>;
function App({ tags }: { tags: Tags }) {
  current = useResourcesOverviewState(tags);
  return <input readOnly value={current[0].searchTerm} />;
}

describe('resources overview state', () => {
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
      JSON.stringify({ '/projects/2/resources': state })
    );
  const render = (tags: Tags) => act(() => root.render(<App tags={tags} />));

  it('keeps the stored tag filter while tags are still loading', () => {
    seed({ page: 3, filterTagId: 7 });
    render(undefined);
    expect(current[0].filterTagId).toBe(7);
    expect(current[0].page).toBe(3);
  });

  it('drops the tag filter (and goes to page 0) when loaded tags lack it', () => {
    seed({ page: 3, filterTagId: 7 });
    render(undefined);
    render([{ id: 1 }, { id: 2 }]);
    expect(current[0].filterTagId).toBeNull();
    expect(current[0].page).toBe(0);
  });

  it('keeps the tag filter when loaded tags include it', () => {
    seed({ page: 3, filterTagId: 7 });
    render(undefined);
    render([{ id: 7 }]);
    expect(current[0].filterTagId).toBe(7);
    expect(current[0].page).toBe(3);
  });

  it.each([{ page: -1 }, { page: 1.5 }, { pageLimit: 33 }])(
    'falls back to defaults for %o',
    (bad) => {
      seed(bad);
      render(undefined);
      expect(current[0].page).toBe(0);
      expect(current[0].pageLimit).toBe(10);
    }
  );

  it('keeps a valid page and page size', () => {
    seed({ page: 2, pageLimit: 50 });
    render(undefined);
    expect(current[0].page).toBe(2);
    expect(current[0].pageLimit).toBe(50);
    expect(RESOURCE_PAGE_SIZES).toContain(50);
  });
});
