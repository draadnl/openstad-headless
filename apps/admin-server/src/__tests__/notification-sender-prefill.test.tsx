// @vitest-environment jsdom
import {
  SaveControllerProvider,
  useSaveController,
} from '@/components/ui/save-controller';
import NotificationsPage from '@/pages/projects/[project]/settings/notifications';
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  data: undefined as any,
  sender: { data: undefined as any, error: undefined as any },
  puts: [] as any[],
  keys: [] as any[],
  mutate: undefined as any,
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    query: { project: '2' },
    pathname: '/projects/[project]/settings/notifications',
    events: { on() {}, off() {}, emit() {} },
  }),
}));

vi.mock('@/components/ui/page-layout', () => ({
  PageLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/hooks/use-project', () => ({
  useProject: () => ({
    data: state.data,
    pdfAvailable: true,
    updateProjectEmails: async (config: unknown) => {
      state.puts.push(config);
      return { id: 2 };
    },
  }),
}));

vi.mock('swr', () => ({
  default: (key: unknown) => {
    state.keys.push(key);
    return { ...state.sender, mutate: state.mutate };
  },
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

const projectOf = (notifications: any) => ({
  config: {},
  emailConfig: { notifications },
});

const senderDataOf = (login: any, unset: boolean) => ({
  notificationSenderIsUnset: unset,
  config: { auth: { provider: { openstad: { config: login } } } },
});

describe('sender pre-fill on the E-mail settings page', () => {
  let container: HTMLDivElement;
  let root: Root;

  async function render(whitelistedEmails: string[] = []) {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() =>
      root.render(
        <SaveControllerProvider>
          <Bar />
          <NotificationsPage whitelistedEmails={whitelistedEmails} />
        </SaveControllerProvider>
      )
    );
    await settle();
  }

  const value = (name: string) =>
    (container.querySelector(`input[name="${name}"]`) as HTMLInputElement)
      ?.value;
  const notice = () => container.querySelector('[role="status"]');

  beforeEach(() => {
    state.puts = [];
    state.keys = [];
    state.mutate = vi.fn();
    state.data = projectOf({
      fromAddress: 'email@not.set',
      projectmanagerAddress: 'beheer@example.org',
    });
    state.sender = { data: undefined, error: undefined };
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('asks for the login sender with the auth config', async () => {
    state.sender.data = senderDataOf({ fromEmail: 'login@x.nl' }, true);
    await render();
    expect(state.keys).toContain(
      '/api/openstad/api/project/2?includeConfig=1&includeEmailConfig=1&includeAuthConfig=1'
    );
  });

  it('pre-fills the sender when the notification sender is unset', async () => {
    state.sender.data = senderDataOf(
      { fromEmail: 'login@x.nl', fromName: 'Gemeente' },
      true
    );
    await render();
    expect(value('fromAddress')).toBe('login@x.nl');
    expect(value('fromName')).toBe('Gemeente');
    expect(notice()?.textContent).toContain(
      'Dit adres is overgenomen van de inlogmails en nog niet opgeslagen.'
    );
  });

  it('does not pre-fill when the notification sender is set', async () => {
    state.data = projectOf({
      fromAddress: 'noti@x.nl',
      fromName: 'Noti',
      projectmanagerAddress: 'beheer@example.org',
    });
    state.sender.data = senderDataOf(
      { fromEmail: 'noti@x.nl', fromName: 'Noti' },
      false
    );
    await render();
    expect(value('fromAddress')).toBe('noti@x.nl');
    expect(notice()).toBeNull();
  });

  it('warns when the two senders differ', async () => {
    state.data = projectOf({
      fromAddress: 'noti@x.nl',
      projectmanagerAddress: 'beheer@example.org',
    });
    state.sender.data = senderDataOf({ fromEmail: 'login@x.nl' }, false);
    await render();
    expect(value('fromAddress')).toBe('noti@x.nl');
    expect(notice()?.textContent).toContain(
      'Inlogmails worden nu verstuurd vanaf login@x.nl. Na opslaan worden ze verstuurd vanaf noti@x.nl.'
    );
  });

  it('does not warn when the senders are equal', async () => {
    state.data = projectOf({
      fromAddress: 'LOGIN@x.nl',
      projectmanagerAddress: 'beheer@example.org',
    });
    state.sender.data = senderDataOf({ fromEmail: 'login@x.nl' }, false);
    await render();
    expect(notice()).toBeNull();
  });

  it('shows no notice and no pre-fill without a login sender', async () => {
    state.sender.data = senderDataOf({}, true);
    await render();
    expect(value('fromAddress')).toBe('email@not.set');
    expect(notice()).toBeNull();
  });

  it('warns when only the name differs (login has none)', async () => {
    state.data = projectOf({
      fromAddress: 'a@x.nl',
      fromName: 'Noti',
      projectmanagerAddress: 'beheer@example.org',
    });
    state.sender.data = senderDataOf({ fromEmail: 'a@x.nl' }, false);
    await render();
    expect(notice()?.textContent).toContain('vanaf a@x.nl.');
    expect(notice()?.textContent).toContain('vanaf Noti <a@x.nl>.');
  });

  it('warns when only the name differs (notification has none)', async () => {
    state.data = projectOf({
      fromAddress: 'a@x.nl',
      projectmanagerAddress: 'beheer@example.org',
    });
    state.sender.data = senderDataOf(
      { fromEmail: 'a@x.nl', fromName: 'Login' },
      false
    );
    await render();
    expect(notice()?.textContent).toContain('vanaf Login <a@x.nl>.');
  });

  it('pre-fills a login address outside the whitelist', async () => {
    state.sender.data = senderDataOf({ fromEmail: 'login@x.nl' }, true);
    await render(['other@x.nl']);
    expect(container.textContent).toContain('login@x.nl');
    expect(notice()).not.toBeNull();
  });

  it('saves the pre-filled sender with the button', async () => {
    state.sender.data = senderDataOf(
      { fromEmail: 'login@x.nl', fromName: 'Gemeente' },
      true
    );
    await render();
    const button = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Afzender opslaan'
    )!;
    act(() => button.click());
    await settle();
    expect(state.puts).toHaveLength(1);
    expect(state.puts[0].notifications.fromAddress).toBe('login@x.nl');
    expect(state.puts[0].notifications.fromName).toBe('Gemeente');
    expect(notice()).toBeNull();
    expect(state.mutate).toHaveBeenCalledTimes(1);
  });

  it('saves the sender from the warning without a form change', async () => {
    state.data = projectOf({
      fromAddress: 'noti@x.nl',
      fromName: 'Gemeente',
      projectmanagerAddress: 'beheer@example.org',
    });
    state.sender.data = senderDataOf({ fromEmail: 'login@x.nl' }, false);
    await render();
    const button = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Inlogmails ook vanaf dit adres versturen'
    )!;
    expect(button).toBeDefined();
    act(() => button.click());
    await settle();
    expect(state.puts).toHaveLength(1);
    expect(state.puts[0].notifications.fromAddress).toBe('noti@x.nl');
    expect(state.puts[0].notifications.fromName).toBe('Gemeente');
    expect(state.mutate).toHaveBeenCalledTimes(1);
  });

  it('fetches the login sender again after a save from the save bar', async () => {
    state.data = projectOf({
      fromAddress: 'noti@x.nl',
      projectmanagerAddress: 'beheer@example.org',
    });
    state.sender.data = senderDataOf({ fromEmail: 'login@x.nl' }, false);
    await render();
    const input = container.querySelector(
      'input[name="fromName"]'
    ) as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )!.set!;
    act(() => {
      setValue.call(input, 'Gemeente');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await settle();
    act(() => controller.triggerSave());
    await settle();
    expect(state.puts).toHaveLength(1);
    expect(state.mutate).toHaveBeenCalledTimes(1);
  });

  it('works as before when the sender request fails', async () => {
    state.sender.error = new Error('auth down');
    await render();
    expect(value('fromAddress')).toBe('email@not.set');
    expect(notice()).toBeNull();
  });
});
