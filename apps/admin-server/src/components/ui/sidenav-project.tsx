'use client';

import { SessionContext } from '@/auth-context';
import { useExternalCertificatesEnabled } from '@/hooks/use-external-certificates';
import { HasAccess } from '@/lib/hasAccess';
import { cn } from '@/lib/utils';
import {
  AlertTriangle,
  AppWindow,
  ArrowLeft,
  Binary,
  ChevronDown,
  Copy,
  ExternalLink,
  File,
  FileText,
  LineChart,
  List,
  Lock,
  Map,
  MessagesSquare,
  Settings,
  SlidersHorizontal,
  Tag,
  ThumbsUp,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React, { useContext } from 'react';
import { useEffect, useRef, useState } from 'react';

import { Button } from './button';

type MenuItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  visible?: boolean;
  submenu?: SubmenuKey;
};

type SubmenuKey = 'settings' | 'authentication';

const SUBMENU_KEYS: SubmenuKey[] = ['settings', 'authentication'];
const storageKey = (projectId: string) =>
  `openstad-admin-sidenav-open-${projectId}`;

export function readOpenGroups(projectId: string): SubmenuKey[] {
  try {
    const parsed = JSON.parse(
      window.sessionStorage.getItem(storageKey(projectId)) ?? '[]'
    );
    if (!Array.isArray(parsed)) return [];
    return SUBMENU_KEYS.filter((key) => parsed.includes(key));
  } catch {
    return [];
  }
}

const SCROLL_KEY = 'openstad-admin-sidenav-scroll';

export function readMenuScroll(): number {
  try {
    const value = Number(window.sessionStorage.getItem(SCROLL_KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function writeMenuScroll(value: number) {
  try {
    window.sessionStorage.setItem(SCROLL_KEY, String(Math.round(value)));
  } catch {}
}

export function writeOpenGroups(projectId: string, groups: SubmenuKey[]) {
  try {
    window.sessionStorage.setItem(
      storageKey(projectId),
      JSON.stringify(groups)
    );
  } catch {}
}

export function projectPathSegments(location: string): string[] {
  const prefix = '/projects/[project]/';
  if (!location.startsWith(prefix)) return [];
  return location.slice(prefix.length).split('/').filter(Boolean);
}

function groupForLocation(location: string): SubmenuKey | null {
  const first = projectPathSegments(location)[0];
  if (first === 'settings') return 'settings';
  if (first === 'authentication') return 'authentication';
  return null;
}

type MenuState = 'current' | 'parent' | 'none';

function menuItemVariant(state: MenuState) {
  return state === 'none' ? 'ghost' : 'secondary';
}

function menuItemClassName(state: MenuState) {
  return state === 'current'
    ? 'relative overflow-hidden rounded-none before:absolute before:inset-y-0 before:left-0 before:w-[2px] before:bg-primary'
    : '';
}

type MenuSection = { heading: string; items: MenuItem[] };

export function SidenavProject({ className }: { className?: string }) {
  const router = useRouter();
  const { project } = router.query;
  const [location, setLocation] = useState('');
  const [openGroups, setOpenGroups] = useState<SubmenuKey[]>([]);

  useEffect(() => {
    setLocation(router.pathname);
  }, [router]);

  const segments = projectPathSegments(location);
  const isSub = (group: SubmenuKey, sub?: string) =>
    segments[0] === group &&
    (sub === undefined ? segments.length === 1 : segments[1] === sub);

  const projectId = typeof project === 'string' ? project : undefined;

  useEffect(() => {
    const group = groupForLocation(location);
    setOpenGroups((prev) => {
      const base = projectId ? readOpenGroups(projectId) : prev;
      return group && !base.includes(group) ? [...base, group] : base;
    });
  }, [location, projectId]);

  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const list = listRef.current;
      if (!list) return;
      list.scrollTop = readMenuScroll();
      list
        .querySelector<HTMLElement>('[aria-current="page"]')
        ?.scrollIntoView?.({ block: 'nearest' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location]);

  const toggleGroup = (key: SubmenuKey) => {
    const next = openGroups.includes(key)
      ? openGroups.filter((k) => k !== key)
      : [...openGroups, key];
    setOpenGroups(next);
    if (projectId) {
      const manual = readOpenGroups(projectId).filter((k) => k !== key);
      writeOpenGroups(
        projectId,
        next.includes(key) ? [...manual, key] : manual
      );
    }
  };

  const sessionData = useContext(SessionContext);
  const externalCertificatesEnabled = useExternalCertificatesEnabled();
  const hasAccess = Boolean(HasAccess(sessionData));

  const projectMenuSections: MenuSection[] = [
    {
      heading: 'Instellingen',
      items: [
        {
          label: 'Widgets',
          path: 'widgets',
          icon: AppWindow,
        },
        {
          label: 'Instellingen',
          path: 'settings',
          icon: Settings,
          submenu: 'settings',
        },
        {
          label: 'Authenticatie',
          path: 'authentication',
          icon: Lock,
          submenu: 'authentication',
        },
        {
          label: 'Tags',
          path: 'tags',
          icon: Tag,
        },
        {
          label: 'Statussen',
          path: 'statuses',
          icon: File,
        },
        {
          label: 'Stemcodes',
          path: 'unique-codes',
          icon: Binary,
        },
        {
          label: 'Polygonen',
          path: 'areas',
          icon: Map,
        },
        {
          label: 'Notificaties',
          path: 'notifications',
          icon: AlertTriangle,
        },
      ],
    },
    {
      heading: 'Input en data',
      items: [
        {
          label: 'Statistieken',
          path: 'statistics',
          icon: LineChart,
        },
        {
          label: 'Inzendingen',
          path: 'resources',
          icon: FileText,
        },
        {
          label: 'Stemmen',
          path: 'votes',
          icon: ThumbsUp,
        },
        {
          label: 'Reacties',
          path: 'comments',
          icon: MessagesSquare,
        },
        {
          label: 'Formulier inzendingen',
          path: 'submissions',
          icon: List,
        },
        {
          label: 'Keuzewijzer',
          path: 'choiceguide-results',
          icon: SlidersHorizontal,
        },
      ],
    },
    {
      heading: 'Kopiëren',
      items: [
        {
          label: 'Dupliceren',
          path: 'duplicate',
          icon: Copy,
          visible: hasAccess,
        },
        {
          label: 'Exporteren',
          path: 'export',
          icon: ExternalLink,
          visible: hasAccess,
        },
      ],
    },
  ];

  const renderSubmenuLink = ({
    href,
    label,
    active,
  }: {
    href: string;
    label: string;
    active: boolean;
  }) => {
    const state: MenuState = active ? 'current' : 'none';
    return (
      <Link href={href} aria-current={state === 'current' ? 'page' : undefined}>
        <Button
          variant={menuItemVariant(state)}
          size="default"
          data-menu-state={state}
          className={cn(
            'w-full flex justify-start pl-8',
            menuItemClassName(state)
          )}>
          <span className="truncate">{label}</span>
        </Button>
      </Link>
    );
  };

  const renderSettingsSubmenu = () => {
    const base = `/projects/${project}/settings`;
    return (
      <>
        {HasAccess(sessionData) &&
          renderSubmenuLink({
            href: base,
            label: 'Algemeen',
            active: isSub('settings'),
          })}
        {renderSubmenuLink({
          href: `${base}/voting`,
          label: 'Stemmen',
          active: isSub('settings', 'voting'),
        })}
        {renderSubmenuLink({
          href: `${base}/comments`,
          label: 'Reacties',
          active: isSub('settings', 'comments'),
        })}
        {HasAccess(sessionData) &&
          renderSubmenuLink({
            href: `${base}/users`,
            label: 'Archivering',
            active: isSub('settings', 'users'),
          })}
        {HasAccess(sessionData) &&
          renderSubmenuLink({
            href: `${base}/notifications`,
            label: 'E-mail instellingen',
            active: isSub('settings', 'notifications'),
          })}
        {renderSubmenuLink({
          href: `${base}/resource`,
          label: 'Inzendingsinstellingen',
          active: isSub('settings', 'resource'),
        })}
        {renderSubmenuLink({
          href: `${base}/map`,
          label: 'Kaart instellingen',
          active: isSub('settings', 'map'),
        })}
        {HasAccess(sessionData) &&
          renderSubmenuLink({
            href: `${base}/alloweddomains`,
            label: 'Toegestane websites',
            active: isSub('settings', 'alloweddomains'),
          })}
        {HasAccess(sessionData) &&
          renderSubmenuLink({
            href: `${base}/design`,
            label: 'Vormgeving',
            active: isSub('settings', 'design'),
          })}
        {renderSubmenuLink({
          href: `${base}/tags`,
          label: 'Tags',
          active: isSub('settings', 'tags'),
        })}
        {externalCertificatesEnabled &&
          renderSubmenuLink({
            href: `${base}/certificates`,
            label: 'TLS Certificaat (SSL)',
            active: isSub('settings', 'certificates'),
          })}
        {HasAccess(sessionData) &&
          renderSubmenuLink({
            href: `${base}/data-scope`,
            label: 'Data via API',
            active: isSub('settings', 'data-scope'),
          })}
        {HasAccess(sessionData) &&
          renderSubmenuLink({
            href: `${base}/api-tokens`,
            label: 'API-tokens',
            active: isSub('settings', 'api-tokens'),
          })}
      </>
    );
  };

  const renderAuthenticationSubmenu = () => {
    const base = `/projects/${project}/authentication`;
    return (
      <>
        {renderSubmenuLink({
          href: base,
          label: 'Algemeen',
          active: isSub('authentication'),
        })}
        {HasAccess(sessionData) &&
          renderSubmenuLink({
            href: `${base}/2fa`,
            label: 'Two Factor Authenticatie',
            active: isSub('authentication', '2fa'),
          })}
        {renderSubmenuLink({
          href: `${base}/requiredfields`,
          label: 'Verplichte velden',
          active: isSub('authentication', 'requiredfields'),
        })}
        {renderSubmenuLink({
          href: `${base}/loginpaginas`,
          label: "Login pagina's",
          active: isSub('authentication', 'loginpaginas'),
        })}
        {renderSubmenuLink({
          href: `${base}/access-codes`,
          label: 'Toegangscodes',
          active: isSub('authentication', 'access-codes'),
        })}
      </>
    );
  };

  return (
    <nav
      className={cn(
        'fixed -translate-x-72 w-64 shrink-0 border-r border-border min-h-full max-h-screen md:sticky md:-translate-x-0 z-50 bg-background top-0 flex flex-col',
        className
      )}>
      <div className="flex flex-col items-start justify-center h-24">
        <button type="button" aria-label="Terug" onClick={() => router.back()}>
          <div className="m-4 p-3 bg-secondary rounded">
            <ArrowLeft size={20} aria-hidden="true" />
          </div>
        </button>
      </div>
      <div
        ref={listRef}
        onScroll={(event) => writeMenuScroll(event.currentTarget.scrollTop)}
        className="p-4 flex flex-col gap-4 overflow-y-auto [scrollbar-gutter:stable] min-h-0 flex-1">
        {projectMenuSections.map((section, index) => {
          const visibleItems = section.items.filter(
            (item) => item.visible !== false
          );
          if (visibleItems.length === 0) return null;
          const headingId = `project-menu-heading-${index}`;
          return (
            <div
              key={section.heading}
              role="group"
              aria-labelledby={headingId}
              className="flex flex-col gap-2">
              <h2
                id={headingId}
                className="text-lg font-bold px-4 pb-1 border-b border-border">
                {section.heading}
              </h2>
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const submenuKey = item.submenu;
                const active = segments[0] === item.path;
                const state: MenuState = active
                  ? submenuKey
                    ? 'parent'
                    : 'current'
                  : 'none';
                const open = submenuKey
                  ? openGroups.includes(submenuKey)
                  : false;
                const content = (
                  <>
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon size={16} aria-hidden="true" className="shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {submenuKey ? (
                      <ChevronDown
                        size={16}
                        aria-hidden="true"
                        className={cn(
                          'shrink-0 transition-transform',
                          open && 'rotate-180'
                        )}
                      />
                    ) : null}
                  </>
                );
                return (
                  <React.Fragment key={item.label}>
                    {submenuKey ? (
                      <Button
                        type="button"
                        variant={menuItemVariant(state)}
                        size="default"
                        data-menu-state={state}
                        aria-expanded={open}
                        aria-controls={`project-submenu-${submenuKey}`}
                        onClick={() => toggleGroup(submenuKey)}
                        className="w-full flex justify-between font-normal">
                        {content}
                      </Button>
                    ) : (
                      <Link
                        href={`/projects/${project}/${item.path}`}
                        aria-current={state === 'current' ? 'page' : undefined}>
                        <Button
                          variant={menuItemVariant(state)}
                          size="default"
                          data-menu-state={state}
                          className={cn(
                            'w-full flex justify-start font-normal',
                            menuItemClassName(state)
                          )}>
                          {content}
                        </Button>
                      </Link>
                    )}
                    {submenuKey && open ? (
                      <div
                        id={`project-submenu-${submenuKey}`}
                        className="flex flex-col gap-2">
                        {submenuKey === 'settings'
                          ? renderSettingsSubmenu()
                          : renderAuthenticationSubmenu()}
                      </div>
                    ) : null}
                  </React.Fragment>
                );
              })}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
