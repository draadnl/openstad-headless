// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useChoiceguideOverviewState } from './use-choiceguide-overview-state';

const router = {
  isReady: true,
  asPath: '/projects/2/choiceguide-results',
  events: { on() {}, off() {} },
};
vi.mock('next/router', () => ({ useRouter: () => router }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = 'openstad-admin-overview-state';
type Widgets = { id: number; name: string }[] | null;

let current: ReturnType<typeof useChoiceguideOverviewState>;
function App({ widgets }: { widgets: Widgets }) {
  current = useChoiceguideOverviewState(widgets);
  return <input readOnly value={current[0].searchTerm} />;
}

describe('choiceguide results overview state', () => {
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
      JSON.stringify({ '/projects/2/choiceguide-results': state })
    );
  const render = (widgets: Widgets) =>
    act(() => root.render(<App widgets={widgets} />));

  it('keeps the stored page and widget when the widget data arrives later', () => {
    seed({ page: 3, activeWidget: '7 - Guide', searchTerm: 'x' });
    render(null);
    expect(current[0].page).toBe(3);
    expect(current[0].activeWidget).toBe('7 - Guide');

    render([{ id: 7, name: 'Guide (renamed)' }]);
    expect(current[0].page).toBe(3);
    expect(current[0].activeWidget).toBe('7 - Guide');
    expect(container.querySelector('input')!.value).toBe('x');
  });

  it('falls back to all widgets (and page 0) when the stored one is gone', () => {
    seed({ page: 3, activeWidget: '9 - Gone' });
    render(null);
    render([{ id: 7, name: 'Guide' }]);
    expect(current[0].activeWidget).toBe('0');
    expect(current[0].page).toBe(0);
  });

  it.each([-1, 1.5])('falls back to page 0 for stored page %s', (page) => {
    seed({ page });
    render(null);
    expect(current[0].page).toBe(0);
  });
});
