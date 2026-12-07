// @vitest-environment jsdom
import { act, useState } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SaveBar } from './save-bar';
import { SaveControllerProvider, useRegisterSave } from './save-controller';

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

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const HREF = 'https://docs.example.org/page';

const control = {
  setDirty: (_: boolean) => {},
  failNext: false,
  hold: undefined as Promise<void> | undefined,
};

function Page({
  docsHref,
  register,
}: {
  docsHref?: string;
  register: boolean;
}) {
  return (
    <SaveControllerProvider>
      {register && <Registered />}
      <SaveBar docsHref={docsHref} />
    </SaveControllerProvider>
  );
}

function Registered() {
  const [dirty, setDirty] = useState(false);
  control.setDirty = setDirty;
  useRegisterSave({
    isDirty: dirty,
    save: async () => {
      if (control.hold) await control.hold;
      if (control.failNext) throw new Error('boom');
      setDirty(false);
    },
  });
  return null;
}

describe('SaveBar', () => {
  let container: HTMLDivElement;
  let root: Root;

  const link = () => container.querySelector('a');
  const flush = async () => {
    await act(async () => {
      await Promise.resolve();
    });
  };
  const click = async (el: Element) => {
    await act(async () => {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await flush();
  };
  const render = (props: Parameters<typeof Page>[0]) =>
    act(() => {
      root.render(<Page {...props} />);
    });
  const expectButtonNextToLink = (text: string, disabled: boolean) => {
    const next = link()!.nextElementSibling as HTMLButtonElement;
    expect(next.tagName).toBe('BUTTON');
    expect(next.textContent).toContain(text);
    expect(next.disabled).toBe(disabled);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    control.failNext = false;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('keeps the link directly left of the button in neutral, dirty, error and success', async () => {
    render({ docsHref: HREF, register: true });
    expect(link()!.textContent).toContain('Uitleg');
    expectButtonNextToLink('Wijzigingen opslaan', true);

    await act(async () => control.setDirty(true));
    expect(container.textContent).toContain('Je hebt wijzigingen');
    expectButtonNextToLink('Wijzigingen opslaan', false);

    control.failNext = true;
    await click(container.querySelector('a')!.nextElementSibling!);
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expectButtonNextToLink('Opnieuw proberen', false);

    control.failNext = false;
    await click(link()!.nextElementSibling!);
    expect(container.querySelector('[role="status"]')).not.toBeNull();
    expect(container.textContent).toContain('Je wijzigingen zijn opgeslagen');
    expectButtonNextToLink('Wijzigingen opslaan', true);
  });

  it('does not remount the link from neutral to success and back', async () => {
    render({ docsHref: HREF, register: true });
    const before = link();
    await act(async () => control.setDirty(true));
    expect(link()).toBe(before);
    await click(link()!.nextElementSibling!);
    expect(container.querySelector('[role="status"]')).not.toBeNull();
    expect(link()).toBe(before);
    await act(async () => {
      vi.advanceTimersByTime(4100);
    });
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(link()).toBe(before);
    expectButtonNextToLink('Wijzigingen opslaan', true);
  });

  it('renders only the link when no page is registered', () => {
    render({ docsHref: HREF, register: false });
    expect(link()).not.toBeNull();
    expect(container.querySelector('button')).toBeNull();
  });

  it('renders no link without docsHref and nothing when unregistered', () => {
    render({ register: false });
    expect(container.innerHTML).toBe('');
  });

  it('renders no link without docsHref on a registered page', () => {
    render({ register: true });
    expect(link()).toBeNull();
    expect(container.querySelector('button')).not.toBeNull();
  });

  it('keeps the same link node when a page registers its save', () => {
    render({ docsHref: HREF, register: false });
    const before = link();
    render({ docsHref: HREF, register: true });
    expect(link()).toBe(before);
    expectButtonNextToLink('Wijzigingen opslaan', true);
  });

  it('opens the link in a new tab safely', () => {
    render({ docsHref: HREF, register: true });
    expect(link()!.getAttribute('href')).toBe(HREF);
    expect(link()!.getAttribute('target')).toBe('_blank');
    expect(link()!.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('moves focus to the confirmation on success and to retry on error', async () => {
    render({ docsHref: HREF, register: true });
    await act(async () => control.setDirty(true));
    control.failNext = true;
    await click(link()!.nextElementSibling!);
    expect(document.activeElement).toBe(link()!.nextElementSibling);
    control.failNext = false;
    await click(link()!.nextElementSibling!);
    expect(document.activeElement).toBe(
      container.querySelector('[role="status"]')
    );
  });

  it('keeps the link left of the button while saving and after dismissing an error', async () => {
    render({ docsHref: HREF, register: true });
    await act(async () => control.setDirty(true));
    let release: () => void = () => {};
    control.hold = new Promise<void>((r) => (release = r));
    await click(link()!.nextElementSibling!);
    expectButtonNextToLink('Wijzigingen opslaan', true);
    control.hold = undefined;
    control.failNext = true;
    await act(async () => release());
    await flush();
    const dismiss = container.querySelector(
      '[aria-label="Melding sluiten"]'
    ) as Element | null;
    expect(dismiss).not.toBeNull();
    await click(dismiss!);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(link()!.nextElementSibling!.tagName).toBe('BUTTON');
  });
});
