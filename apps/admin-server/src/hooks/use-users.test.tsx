// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useUsers } from './use-users';

const keys: unknown[] = [];
vi.mock('swr', () => ({
  default: (key: unknown) => {
    keys.push(key);
    return { data: undefined };
  },
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('useUsers enabled option', () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    keys.length = 0;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function Probe({ enabled }: { enabled?: boolean }) {
    useUsers({ page: 1, pageSize: 25, enabled });
    return null;
  }

  it('uses a null SWR key when enabled is false', () => {
    act(() => root.render(<Probe enabled={false} />));
    expect(keys).toEqual([null]);
  });

  it('fetches by default and when enabled is true', () => {
    act(() => root.render(<Probe />));
    act(() => root.render(<Probe enabled />));
    expect(keys.every((k) => typeof k === 'string')).toBe(true);
    expect(keys[0]).toContain('page=1');
  });
});
