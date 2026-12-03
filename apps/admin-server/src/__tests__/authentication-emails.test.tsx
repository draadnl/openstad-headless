// @vitest-environment jsdom
import {
  SaveControllerProvider,
  useSaveController,
} from '@/components/ui/save-controller';
import AuthenticationPage from '@/pages/projects/[project]/authentication/index';
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const project = vi.hoisted(() => ({
  data: undefined as any,
  puts: [] as any[],
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    query: { project: '2' },
    pathname: '/projects/[project]/authentication',
    events: { on() {}, off() {}, emit() {} },
  }),
}));

vi.mock('@/components/ui/page-layout', () => ({
  PageLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/image-uploader', () => ({ ImageUploader: () => null }));

vi.mock('@/hooks/use-project', () => ({
  useProject: () => ({
    data: project.data,
    updateProject: async (config: unknown) => {
      project.puts.push(config);
      return { id: 2 };
    },
  }),
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

let controller: ReturnType<typeof useSaveController>;

function Bar() {
  controller = useSaveController();
  return null;
}

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

const STORED = {
  contactEmail: 'hulp@example.org',
};

describe('login e-mail addresses on the Authenticatie page', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    project.puts = [];
    project.data = {
      config: {
        auth: {
          provider: { openstad: { authTypes: ['Url'], config: STORED } },
        },
      },
    };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() =>
      root.render(
        <SaveControllerProvider>
          <Bar />
          <AuthenticationPage whitelistedEmails={[]} />
        </SaveControllerProvider>
      )
    );
    await settle();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function typeInto(name: string, value: string) {
    const input = container.querySelector(
      `input[name="${name}"]`
    ) as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )!.set!;
    act(() => {
      setValue.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  async function save() {
    act(() => controller.triggerSave());
    await settle();
  }

  it('stops a save that empties a stored address, and names the field', async () => {
    typeInto('contactEmail', '');
    await settle();
    await save();

    expect(project.puts).toHaveLength(0);
    expect(controller.errorMessage).toBe(
      '"E-mailadres voor contact en hulpvragen" kan niet leeg worden opgeslagen. Vul een e-mailadres in.'
    );
  });

  it('no longer shows the login sender fields', () => {
    expect(container.querySelector('input[name="fromEmail"]')).toBeNull();
    expect(container.querySelector('input[name="fromName"]')).toBeNull();
    expect(container.textContent).not.toContain('Afzender adres van login');
  });

  it('does not send the login sender fields when saving', async () => {
    typeInto('clientDisclaimerText', 'Privacy');
    await settle();
    await save();

    const config = project.puts[0].auth.provider.openstad.config;
    expect(config).not.toHaveProperty('fromEmail');
    expect(config).not.toHaveProperty('fromName');
    expect(config.contactEmail).toBe('hulp@example.org');
  });

  function rerender() {
    act(() =>
      root.render(
        <SaveControllerProvider>
          <Bar />
          <AuthenticationPage whitelistedEmails={[]} />
        </SaveControllerProvider>
      )
    );
  }

  it('saves again before the refresh after a save has landed', async () => {
    typeInto('clientDisclaimerText', 'Tekst A');
    await settle();
    await save();
    expect(project.puts).toHaveLength(2);

    project.data = {
      config: { auth: { provider: { openstad: { authTypes: ['Url'] } } } },
    };
    rerender();
    await settle();
    typeInto('clientDisclaimerText', 'Tekst B');
    await settle();
    await save();

    expect(controller.errorMessage).toBeNull();
    expect(project.puts).toHaveLength(4);
    expect(
      project.puts[3].auth.provider.openstad.config.clientDisclaimerText
    ).toBe('Tekst B');
  });

  it('still refuses to save before the settings have loaded', async () => {
    act(() => root.unmount());
    project.data = undefined;
    root = createRoot(container);
    rerender();
    await settle();
    typeInto('clientDisclaimerText', 'Privacy');
    await settle();
    await save();

    expect(project.puts).toHaveLength(0);
    expect(controller.errorMessage).toBe(
      'De instellingen zijn nog niet geladen.'
    );
  });

  it('keeps the stored login methods when a field was edited before they loaded', async () => {
    act(() => root.unmount());
    project.data = undefined;
    root = createRoot(container);
    rerender();
    await settle();
    typeInto('clientDisclaimerText', 'Privacy');
    await settle();

    project.data = {
      config: {
        auth: {
          provider: {
            openstad: { authTypes: ['UniqueCode', 'Url'], config: STORED },
          },
        },
      },
    };
    rerender();
    await settle();
    await save();

    expect(controller.errorMessage).toBeNull();
    const sent = project.puts[0].auth.provider.openstad;
    expect(sent.authTypes).toEqual(['UniqueCode', 'Url']);
    expect(sent.config.contactEmail).toBe('hulp@example.org');
    expect(sent.config.clientDisclaimerText).toBe('Privacy');
  });

  it('adds a login method ticked before the stored ones loaded', async () => {
    act(() => root.unmount());
    project.data = undefined;
    root = createRoot(container);
    rerender();
    await settle();
    const box = (label: string) =>
      Array.from(container.querySelectorAll('button[role="checkbox"]')).find(
        (b) => b.closest('div')?.textContent?.includes(label)
      ) as HTMLButtonElement;
    act(() => box('Wachtwoord').click());
    await settle();

    project.data = {
      config: {
        auth: {
          provider: {
            openstad: { authTypes: ['UniqueCode', 'Url'], config: STORED },
          },
        },
      },
    };
    rerender();
    await settle();

    expect(
      ['Unieke code', 'E-mail een inloglink', 'Wachtwoord'].map((label) =>
        box(label).getAttribute('data-state')
      )
    ).toEqual(['checked', 'checked', 'checked']);
    expect(controller.state).toBe('dirty');
    await save();

    expect(controller.errorMessage).toBeNull();
    expect(project.puts[0].auth.provider.openstad.authTypes).toEqual([
      'UniqueCode',
      'Url',
      'Local',
    ]);
  });

  it('stops emptying an address right after the save that set it', async () => {
    act(() => root.unmount());
    project.data = {
      config: {
        auth: {
          provider: {
            openstad: {
              authTypes: ['Url'],
              config: { ...STORED, contactEmail: undefined },
            },
          },
        },
      },
    };
    root = createRoot(container);
    rerender();
    await settle();
    typeInto('contactEmail', 'nieuw@example.org');
    await settle();
    await save();
    expect(project.puts).toHaveLength(2);

    project.data = {
      config: { auth: { provider: { openstad: { authTypes: ['Url'] } } } },
    };
    rerender();
    await settle();
    typeInto('contactEmail', '');
    await settle();
    await save();

    expect(project.puts).toHaveLength(2);
    expect(controller.errorMessage).toBe(
      '"E-mailadres voor contact en hulpvragen" kan niet leeg worden opgeslagen. Vul een e-mailadres in.'
    );
  });

  it('does not refuse an address that was never stored', async () => {
    act(() => root.unmount());
    project.data = {
      config: {
        auth: {
          provider: {
            openstad: {
              authTypes: ['Url'],
              config: { ...STORED, contactEmail: undefined },
            },
          },
        },
      },
    };
    root = createRoot(container);
    rerender();
    await settle();
    typeInto('clientDisclaimerText', 'Tekst E');
    await settle();
    await save();

    expect(controller.errorMessage).toBeNull();
    expect(project.puts.length).toBeGreaterThan(0);
  });
});
