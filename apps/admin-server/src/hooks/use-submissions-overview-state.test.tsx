// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSubmissionsOverviewState } from './use-submissions-overview-state';

const router = {
  isReady: true,
  asPath: '/projects/2/submissions',
  events: { on() {}, off() {} },
};
vi.mock('next/router', () => ({ useRouter: () => router }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = 'openstad-admin-overview-state';
type Widgets = { id: number; name: string }[] | null;

let current: ReturnType<typeof useSubmissionsOverviewState>;
function App({ widgets }: { widgets: Widgets }) {
  current = useSubmissionsOverviewState(widgets);
  return null;
}

describe('submissions overview state', () => {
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
      JSON.stringify({ '/projects/2/submissions': state })
    );
  const render = (widgets: Widgets) =>
    act(() => root.render(<App widgets={widgets} />));

  it('drops a missing widget and clears the ticked rows', () => {
    seed({ activeWidget: '9 - Gone' });
    render(null);
    act(() => current.setSelectedItems([1, 2]));
    render([{ id: 5, name: 'Five' }]);
    expect(current.overview.activeWidget).toBe('0');
    expect(current.selectedItems).toEqual([]);
  });

  it('keeps widget and ticked rows while widgets are still loading', () => {
    seed({ activeWidget: '9 - Gone' });
    render(null);
    act(() => current.setSelectedItems([1, 2]));
    render(null);
    expect(current.overview.activeWidget).toBe('9 - Gone');
    expect(current.selectedItems).toEqual([1, 2]);
  });

  it('keeps both when the widget still exists', () => {
    seed({ activeWidget: '5 - Five' });
    render(null);
    act(() => current.setSelectedItems([3]));
    render([{ id: 5, name: 'Five' }]);
    expect(current.overview.activeWidget).toBe('5 - Five');
    expect(current.selectedItems).toEqual([3]);
  });

  it('selecting another widget clears the ticked rows', () => {
    render([{ id: 5, name: 'Five' }]);
    act(() => current.setSelectedItems([3]));
    act(() => current.selectWidget('5 - Five'));
    expect(current.overview.activeWidget).toBe('5 - Five');
    expect(current.selectedItems).toEqual([]);
  });
});
