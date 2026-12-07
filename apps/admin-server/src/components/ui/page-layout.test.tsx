// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PageLayout } from './page-layout';
import { SaveControllerProvider } from './save-controller';

const router = vi.hoisted(() => {
  const handlers = new Map<string, Array<(...args: any[]) => void>>();
  return {
    pathname: '',
    events: {
      on(type: string, handler: (...args: any[]) => void) {
        handlers.set(type, [...(handlers.get(type) ?? []), handler]);
      },
      off(type: string, handler: (...args: any[]) => void) {
        handlers.set(
          type,
          (handlers.get(type) ?? []).filter((h) => h !== handler)
        );
      },
      emit(type: string, ...args: any[]) {
        (handlers.get(type) ?? []).slice().forEach((h) => h(...args));
      },
    },
  };
});

vi.mock('next/router', () => ({ useRouter: () => router }));
vi.mock('@/hooks/use-project', () => ({
  useProject: () => ({ data: { name: 'Test' } }),
}));
vi.mock('./sidenav', () => ({ Sidenav: () => null }));
vi.mock('./sidenav-project', () => ({ SidenavProject: () => null }));
vi.mock('./breadcrumbs', () => ({ Breadcrumbs: () => null }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe('PageLayout docs link', () => {
  let container: HTMLDivElement;
  let root: Root;

  function renderAt(pathname: string) {
    router.pathname = pathname;
    act(() => {
      root.render(
        <SaveControllerProvider>
          <PageLayout breadcrumbs={[]} pageHeader="Test" />
        </SaveControllerProvider>
      );
    });
  }

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('shows the docs link on the voting settings page', () => {
    renderAt('/projects/[project]/settings/voting');
    const link = container.querySelector('a');
    expect(link).not.toBeNull();
    expect(link!.textContent).toContain('Uitleg');
    expect(link!.getAttribute('href')).toBe(
      'https://openstad.org/docs/admin/projectinstellingen#stemmen'
    );
    expect(link!.getAttribute('target')).toBe('_blank');
    expect(link!.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('shows no docs link on a page without a docs entry', () => {
    renderAt('/projects/[project]/settings/tags');
    expect(container.querySelector('a')).toBeNull();
  });

  it('header row wraps instead of overflowing', () => {
    renderAt('/projects/[project]/settings/voting');
    const heading = container.querySelector('h1, h2, h3');
    expect(heading).not.toBeNull();
    const titleDiv = heading!.parentElement!;
    expect(titleDiv.classList.contains('min-w-0')).toBe(true);
    expect(titleDiv.parentElement!.classList.contains('md:flex-wrap')).toBe(
      true
    );
  });
});
