// @vitest-environment jsdom
import { SessionContext } from '@/auth-context';
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SidenavProject } from './sidenav-project';

const routerState = vi.hoisted(() => ({
  router: { pathname: '', query: { project: '2' }, back() {} } as any,
  certificates: false,
}));

vi.mock('next/router', () => ({ useRouter: () => routerState.router }));
vi.mock('@/hooks/use-external-certificates', () => ({
  useExternalCertificatesEnabled: () => routerState.certificates,
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function renderMenu(opts: {
  pathname?: string;
  role?: string;
  certificates?: boolean;
  project?: string;
}) {
  routerState.router = {
    pathname: opts.pathname ?? '/projects/[project]/widgets',
    query: { project: opts.project ?? '2' },
    back() {},
  };
  routerState.certificates = opts.certificates ?? false;
  act(() => {
    root.render(
      <SessionContext.Provider value={{ role: opts.role ?? 'admin' }}>
        <SidenavProject />
      </SessionContext.Provider>
    );
  });
}

const groups = () =>
  Array.from(container.querySelectorAll<HTMLElement>('[role="group"]'));
const headingOf = (g: HTMLElement) => g.querySelector('h2')?.textContent;
const labelsOf = (g: HTMLElement) =>
  Array.from(g.querySelectorAll('a, button[aria-expanded]')).map(
    (a) => a.textContent
  );
const groupByHeading = (name: string) =>
  groups().find((g) => headingOf(g) === name)!;
const allLabels = () =>
  Array.from(container.querySelectorAll('a, button[aria-expanded]')).map(
    (a) => a.textContent
  );
const linkIn = (g: HTMLElement, label: string) =>
  Array.from(g.querySelectorAll<HTMLElement>('a, button[aria-expanded]')).find(
    (a) => a.textContent === label
  )!;
const isActive = (a: HTMLElement) =>
  (a.tagName === 'BUTTON' ? a : a.querySelector('button')!).className.includes(
    'text-secondary-foreground'
  );
const parentButton = (label: string) =>
  Array.from(
    container.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')
  ).find((b) => b.textContent === label)!;
const click = (el: HTMLElement) =>
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
const hrefOf = (label: string) =>
  Array.from(container.querySelectorAll('a'))
    .find((a) => a.textContent === label)
    ?.getAttribute('href');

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

describe('sidenav sections', () => {
  it('shows the 3 headings in order', () => {
    renderMenu({});
    expect(groups().map(headingOf)).toEqual([
      'Instellingen',
      'Input en data',
      'Kopiëren',
    ]);
  });

  it('puts the items under the right heading in the right order', () => {
    renderMenu({});
    expect(labelsOf(groupByHeading('Instellingen'))).toEqual([
      'Widgets',
      'Instellingen',
      'Authenticatie',
      'Tags',
      'Statussen',
      'Stemcodes',
      'Polygonen',
      'Notificaties',
    ]);
    expect(labelsOf(groupByHeading('Input en data'))).toEqual([
      'Statistieken',
      'Inzendingen',
      'Stemmen',
      'Reacties',
      'Formulier inzendingen',
      'Keuzewijzer',
    ]);
    expect(labelsOf(groupByHeading('Kopiëren'))).toEqual([
      'Dupliceren',
      'Exporteren',
    ]);
  });

  it('uses the new labels and drops the old ones', () => {
    renderMenu({});
    const labels = allLabels();
    expect(labels).toContain('Notificaties');
    expect(labels).toContain('Keuzewijzer');
    expect(labels).toContain('Formulier inzendingen');
    expect(labels).not.toContain('Projectinstellingen');
    expect(labels).not.toContain('Notificaties en e-mails');
    expect(labels).not.toContain('Keuzewijzer inzendingen');
  });

  it('keeps the link targets', () => {
    renderMenu({});
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) =>
      a.getAttribute('href')
    );
    expect(hrefs).toContain('/projects/2/widgets');
    expect(hrefs).toContain('/projects/2/choiceguide-results');
    expect(hrefs).toContain('/projects/2/unique-codes');
    expect(hrefs).toContain('/projects/2/export');
  });

  it('does not link the accordion parents', () => {
    renderMenu({});
    expect(hrefs()).not.toContain('/projects/2/settings');
    expect(hrefs()).not.toContain('/projects/2/authentication');
  });
});

const hrefs = () =>
  Array.from(container.querySelectorAll('a')).map((a) =>
    a.getAttribute('href')
  );

describe('sidenav icons', () => {
  it('gives each main item exactly one hidden svg icon', () => {
    renderMenu({});
    const links = Array.from(
      container.querySelectorAll('[role="group"] a, button[aria-expanded]')
    );
    expect(links).toHaveLength(16);
    for (const a of links) {
      const svgs = Array.from(a.querySelectorAll('svg')).filter(
        (s) =>
          s.getAttribute('aria-hidden') === 'true' &&
          !s.classList.contains('transition-transform')
      );
      expect(svgs, a.textContent ?? '').toHaveLength(1);
    }
  });

  it('gives submenu links no icon', () => {
    renderMenu({ pathname: '/projects/[project]/settings/voting' });
    const settings = groupByHeading('Instellingen');
    const sub = linkIn(settings, 'Algemeen');
    expect(sub.querySelectorAll('svg')).toHaveLength(0);
    expect(linkIn(settings, 'API-tokens').querySelectorAll('svg')).toHaveLength(
      0
    );
  });
});

describe('sidenav accordion', () => {
  it('starts collapsed on a page outside both groups', () => {
    renderMenu({});
    for (const l of ['Instellingen', 'Authenticatie']) {
      expect(parentButton(l).getAttribute('aria-expanded')).toBe('false');
    }
    expect(allLabels()).not.toContain('Algemeen');
  });

  it('toggles a group on click without navigating', () => {
    renderMenu({});
    const btn = parentButton('Authenticatie');
    expect(btn.closest('a')).toBeNull();
    click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('#project-submenu-authentication')).not.toBe(
      null
    );
    expect(hrefOf('Algemeen')).toBe('/projects/2/authentication');
    click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(allLabels()).not.toContain('Algemeen');
  });

  it('keeps aria-controls pointing at the sub-list', () => {
    renderMenu({});
    const btn = parentButton('Instellingen');
    click(btn);
    expect(
      container.querySelector(`#${btn.getAttribute('aria-controls')}`)
    ).not.toBe(null);
  });

  it('allows both groups open at once', () => {
    renderMenu({});
    click(parentButton('Instellingen'));
    click(parentButton('Authenticatie'));
    expect(parentButton('Instellingen').getAttribute('aria-expanded')).toBe(
      'true'
    );
    expect(parentButton('Authenticatie').getAttribute('aria-expanded')).toBe(
      'true'
    );
    expect(hrefOf('Stemmen')).toBe('/projects/2/settings/voting');
    expect(hrefOf('Verplichte velden')).toBe(
      '/projects/2/authentication/requiredfields'
    );
  });

  it('opens the group of the current page by default', () => {
    renderMenu({ pathname: '/projects/[project]/settings/voting' });
    expect(parentButton('Instellingen').getAttribute('aria-expanded')).toBe(
      'true'
    );
    expect(parentButton('Authenticatie').getAttribute('aria-expanded')).toBe(
      'false'
    );
    expect(isActive(parentButton('Instellingen'))).toBe(true);
    expect(isActive(linkIn(groupByHeading('Instellingen'), 'Stemmen'))).toBe(
      true
    );
  });

  it('lets the current group be collapsed and keeps the parent active', () => {
    renderMenu({ pathname: '/projects/[project]/settings/voting' });
    click(parentButton('Instellingen'));
    expect(parentButton('Instellingen').getAttribute('aria-expanded')).toBe(
      'false'
    );
    expect(isActive(parentButton('Instellingen'))).toBe(true);
  });

  it('hides the chevron from screen readers and rotates it when open', () => {
    renderMenu({});
    const chevron = () =>
      parentButton('Instellingen').querySelector('svg.transition-transform')!;
    expect(chevron().getAttribute('aria-hidden')).toBe('true');
    expect(chevron().getAttribute('class')).not.toContain('rotate-180');
    click(parentButton('Instellingen'));
    expect(chevron().getAttribute('class')).toContain('rotate-180');
  });
});

describe('sidenav open-state memory', () => {
  it('does not remember a group that only opened for the current page', () => {
    renderMenu({ pathname: '/projects/[project]/settings/voting' });
    click(parentButton('Authenticatie'));
    expect(
      JSON.parse(
        window.sessionStorage.getItem('openstad-admin-sidenav-open-2')!
      )
    ).toEqual(['authentication']);
  });

  const remount = () => {
    act(() => root.unmount());
    root = createRoot(container);
  };

  it('restores a hand-opened group for the same project', () => {
    renderMenu({});
    click(parentButton('Authenticatie'));
    remount();
    renderMenu({});
    expect(parentButton('Authenticatie').getAttribute('aria-expanded')).toBe(
      'true'
    );
  });

  it('does not leak open groups to another project', () => {
    renderMenu({});
    click(parentButton('Authenticatie'));
    remount();
    renderMenu({ project: '3' });
    expect(parentButton('Authenticatie').getAttribute('aria-expanded')).toBe(
      'false'
    );
  });

  it('ignores junk in storage', () => {
    window.sessionStorage.setItem('openstad-admin-sidenav-open-2', '{oops');
    renderMenu({});
    expect(parentButton('Authenticatie').getAttribute('aria-expanded')).toBe(
      'false'
    );
    window.sessionStorage.setItem(
      'openstad-admin-sidenav-open-2',
      JSON.stringify(['nope', 'settings'])
    );
    remount();
    renderMenu({});
    expect(parentButton('Instellingen').getAttribute('aria-expanded')).toBe(
      'true'
    );
    expect(parentButton('Authenticatie').getAttribute('aria-expanded')).toBe(
      'false'
    );
  });

  it('survives storage that throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderMenu({ pathname: '/projects/[project]/settings/voting' });
    expect(parentButton('Instellingen').getAttribute('aria-expanded')).toBe(
      'true'
    );
    click(parentButton('Authenticatie'));
    expect(parentButton('Authenticatie').getAttribute('aria-expanded')).toBe(
      'true'
    );
    vi.restoreAllMocks();
  });
});

describe('sidenav access', () => {
  it('hides the Kopiëren section completely without access', () => {
    renderMenu({ role: 'member' });
    const labels = allLabels();
    expect(labels).not.toContain('Dupliceren');
    expect(labels).not.toContain('Exporteren');
    expect(groups().map(headingOf)).not.toContain('Kopiëren');
  });

  it('shows Dupliceren and Exporteren with access', () => {
    renderMenu({ role: 'admin' });
    expect(labelsOf(groupByHeading('Kopiëren'))).toEqual([
      'Dupliceren',
      'Exporteren',
    ]);
  });

  it('gates the settings submenu items on access', () => {
    const gated = [
      'Archivering',
      'E-mail instellingen',
      'Toegestane websites',
      'Vormgeving',
      'Data via API',
      'API-tokens',
    ];
    renderMenu({ role: 'member', pathname: '/projects/[project]/settings' });
    for (const l of gated) expect(allLabels()).not.toContain(l);
    renderMenu({ role: 'admin', pathname: '/projects/[project]/settings' });
    for (const l of gated) expect(allLabels()).toContain(l);
  });

  it('hides settings Algemeen for members, like main', () => {
    renderMenu({
      role: 'member',
      pathname: '/projects/[project]/settings/voting',
    });
    expect(allLabels()).not.toContain('Algemeen');
    renderMenu({
      role: 'admin',
      pathname: '/projects/[project]/settings/voting',
    });
    expect(hrefOf('Algemeen')).toBe('/projects/2/settings');
  });

  it("links Login pagina's without a trailing space", () => {
    renderMenu({ pathname: '/projects/[project]/authentication' });
    expect(hrefOf("Login pagina's")).toBe(
      '/projects/2/authentication/loginpaginas'
    );
  });

  it('gates Two Factor Authenticatie on access', () => {
    renderMenu({
      role: 'member',
      pathname: '/projects/[project]/authentication',
    });
    expect(allLabels()).not.toContain('Two Factor Authenticatie');
    renderMenu({
      role: 'admin',
      pathname: '/projects/[project]/authentication',
    });
    expect(allLabels()).toContain('Two Factor Authenticatie');
  });

  it('shows TLS Certificaat only when certificates are enabled', () => {
    renderMenu({ pathname: '/projects/[project]/settings' });
    expect(allLabels()).not.toContain('TLS Certificaat (SSL)');
    renderMenu({
      pathname: '/projects/[project]/settings',
      certificates: true,
    });
    expect(allLabels()).toContain('TLS Certificaat (SSL)');
  });

  it('marks Widgets active on the widgets page', () => {
    renderMenu({ pathname: '/projects/[project]/widgets' });
    expect(isActive(linkIn(groupByHeading('Instellingen'), 'Widgets'))).toBe(
      true
    );
    expect(
      isActive(linkIn(groupByHeading('Input en data'), 'Inzendingen'))
    ).toBe(false);
  });

  it('marks Instellingen and the Stemmen submenu item active on settings/voting', () => {
    renderMenu({ pathname: '/projects/[project]/settings/voting' });
    const settings = groupByHeading('Instellingen');
    expect(isActive(linkIn(settings, 'Instellingen'))).toBe(true);
    expect(isActive(linkIn(settings, 'Widgets'))).toBe(false);
    expect(isActive(linkIn(settings, 'Stemmen'))).toBe(true);
    expect(isActive(linkIn(groupByHeading('Input en data'), 'Stemmen'))).toBe(
      false
    );
  });

  it('marks Inzendingen active on resources', () => {
    renderMenu({ pathname: '/projects/[project]/resources' });
    expect(
      isActive(linkIn(groupByHeading('Input en data'), 'Inzendingen'))
    ).toBe(true);
    expect(isActive(linkIn(groupByHeading('Instellingen'), 'Widgets'))).toBe(
      false
    );
  });
});
