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
import { useEffect, useState } from 'react';

import { Button } from './button';

type MenuItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  isActive: (location: string) => boolean;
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

export function writeOpenGroups(projectId: string, groups: SubmenuKey[]) {
  try {
    window.sessionStorage.setItem(
      storageKey(projectId),
      JSON.stringify(groups)
    );
  } catch {}
}

function groupForLocation(location: string): SubmenuKey | null {
  if (location.includes('/settings')) return 'settings';
  if (location.includes('/authentication')) return 'authentication';
  return null;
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

  const projectId = typeof project === 'string' ? project : undefined;

  useEffect(() => {
    const group = groupForLocation(location);
    setOpenGroups((prev) => {
      const base = projectId ? readOpenGroups(projectId) : prev;
      return group && !base.includes(group) ? [...base, group] : base;
    });
  }, [location, projectId]);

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
          isActive: (l) => l.endsWith('/widgets'),
        },
        {
          label: 'Instellingen',
          path: 'settings',
          icon: Settings,
          isActive: (l) => l.includes('/settings'),
          submenu: 'settings',
        },
        {
          label: 'Authenticatie',
          path: 'authentication',
          icon: Lock,
          isActive: (l) => l.includes('/authentication'),
          submenu: 'authentication',
        },
        {
          label: 'Tags',
          path: 'tags',
          icon: Tag,
          isActive: (l) => l.includes('/tags'),
        },
        {
          label: 'Statussen',
          path: 'statuses',
          icon: File,
          isActive: (l) => l.includes('/statuses'),
        },
        {
          label: 'Stemcodes',
          path: 'unique-codes',
          icon: Binary,
          isActive: (l) => l.includes('/unique-codes'),
        },
        {
          label: 'Polygonen',
          path: 'areas',
          icon: Map,
          isActive: (l) => l.includes('/areas'),
        },
        {
          label: 'Notificaties',
          path: 'notifications',
          icon: AlertTriangle,
          isActive: (l) => l.includes('/notifications'),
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
          isActive: (l) => l.includes('/statistics'),
        },
        {
          label: 'Inzendingen',
          path: 'resources',
          icon: FileText,
          isActive: (l) => l.includes('/resources'),
        },
        {
          label: 'Stemmen',
          path: 'votes',
          icon: ThumbsUp,
          isActive: (l) => l.includes('/votes'),
        },
        {
          label: 'Reacties',
          path: 'comments',
          icon: MessagesSquare,
          isActive: (l) => l.includes('/comments'),
        },
        {
          label: 'Formulier inzendingen',
          path: 'submissions',
          icon: List,
          isActive: (l) => l.includes('/submissions'),
        },
        {
          label: 'Keuzewijzer',
          path: 'choiceguide-results',
          icon: SlidersHorizontal,
          isActive: (l) => l.includes('/choiceguide-results'),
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
          isActive: (l) => l.includes('/duplicate'),
          visible: hasAccess,
        },
        {
          label: 'Exporteren',
          path: 'export',
          icon: ExternalLink,
          isActive: (l) => l.includes('/export'),
          visible: hasAccess,
        },
      ],
    },
  ];

  const renderSettingsSubmenu = () => (
    <>
      {HasAccess(sessionData) && (
        <Link href={`/projects/${project}/settings`}>
          <Button
            variant={location.endsWith('/settings') ? 'secondary' : 'ghost'}
            size="default"
            className="w-full flex justify-start pl-8">
            <span className="truncate">Algemeen</span>
          </Button>
        </Link>
      )}
      <Link href={`/projects/${project}/settings/voting`}>
        <Button
          variant={
            location.includes('/settings/voting') ? 'secondary' : 'ghost'
          }
          size="default"
          className="w-full flex justify-start pl-8">
          <span className="truncate">Stemmen</span>
        </Button>
      </Link>
      <Link href={`/projects/${project}/settings/comments`}>
        <Button
          variant={
            location.includes('/settings/comments') ? 'secondary' : 'ghost'
          }
          size="default"
          className="w-full flex justify-start pl-8">
          <span className="truncate">Reacties</span>
        </Button>
      </Link>
      {HasAccess(sessionData) && (
        <Link href={`/projects/${project}/settings/users`}>
          <Button
            variant={
              location.includes('/settings/users') ? 'secondary' : 'ghost'
            }
            size="default"
            className="w-full flex justify-start pl-8">
            <span className="truncate">Archivering</span>
          </Button>
        </Link>
      )}
      {HasAccess(sessionData) && (
        <Link href={`/projects/${project}/settings/notifications`}>
          <Button
            variant={
              location.includes('/settings/notifications')
                ? 'secondary'
                : 'ghost'
            }
            size="default"
            className="w-full flex justify-start pl-8">
            <span className="truncate">E-mail instellingen</span>
          </Button>
        </Link>
      )}
      <Link href={`/projects/${project}/settings/resource`}>
        <Button
          variant={
            location.includes('/settings/resource') ? 'secondary' : 'ghost'
          }
          size="default"
          className="w-full flex justify-start pl-8">
          <span className="truncate">Inzendingsinstellingen</span>
        </Button>
      </Link>
      <Link href={`/projects/${project}/settings/map`}>
        <Button
          variant={location.includes('/settings/map') ? 'secondary' : 'ghost'}
          size="default"
          className="w-full flex justify-start pl-8">
          <span className="truncate">Kaart instellingen</span>
        </Button>
      </Link>
      {HasAccess(sessionData) && (
        <Link href={`/projects/${project}/settings/alloweddomains`}>
          <Button
            variant={
              location.includes('/settings/alloweddomains')
                ? 'secondary'
                : 'ghost'
            }
            size="default"
            className="w-full flex justify-start pl-8">
            <span className="truncate">Toegestane websites</span>
          </Button>
        </Link>
      )}
      {HasAccess(sessionData) && (
        <Link href={`/projects/${project}/settings/design`}>
          <Button
            variant={
              location.includes('/settings/design') ? 'secondary' : 'ghost'
            }
            size="default"
            className="w-full flex justify-start pl-8">
            <span className="truncate">Vormgeving</span>
          </Button>
        </Link>
      )}
      <Link href={`/projects/${project}/settings/tags`}>
        <Button
          variant={location.includes('/settings/tags') ? 'secondary' : 'ghost'}
          size="default"
          className="w-full flex justify-start pl-8">
          <span className="truncate">Tags</span>
        </Button>
      </Link>
      {externalCertificatesEnabled && (
        <Link href={`/projects/${project}/settings/certificates`}>
          <Button
            variant={
              location.includes('/settings/certificates')
                ? 'secondary'
                : 'ghost'
            }
            size="default"
            className="w-full flex justify-start pl-8">
            <span className="truncate">TLS Certificaat (SSL)</span>
          </Button>
        </Link>
      )}
      {HasAccess(sessionData) && (
        <Link href={`/projects/${project}/settings/data-scope`}>
          <Button
            variant={
              location.includes('/settings/data-scope') ? 'secondary' : 'ghost'
            }
            size="default"
            className="w-full flex justify-start pl-8">
            <span className="truncate">Data via API</span>
          </Button>
        </Link>
      )}
      {HasAccess(sessionData) && (
        <Link href={`/projects/${project}/settings/api-tokens`}>
          <Button
            variant={
              location.includes('/settings/api-tokens') ? 'secondary' : 'ghost'
            }
            size="default"
            className="w-full flex justify-start pl-8">
            <span className="truncate">API-tokens</span>
          </Button>
        </Link>
      )}
    </>
  );

  const renderAuthenticationSubmenu = () => (
    <>
      <Link href={`/projects/${project}/authentication`}>
        <Button
          variant={location.endsWith('/authentication') ? 'secondary' : 'ghost'}
          size="default"
          className="w-full flex justify-start pl-8">
          <span className="truncate">Algemeen</span>
        </Button>
      </Link>
      {HasAccess(sessionData) && (
        <Link href={`/projects/${project}/authentication/2fa`}>
          <Button
            variant={
              location.includes('/authentication/2fa') ? 'secondary' : 'ghost'
            }
            size="default"
            className="w-full flex justify-start pl-8">
            <span className="truncate">Two Factor Authenticatie</span>
          </Button>
        </Link>
      )}
      <Link href={`/projects/${project}/authentication/requiredfields`}>
        <Button
          variant={
            location.includes('/authentication/requiredfields')
              ? 'secondary'
              : 'ghost'
          }
          size="default"
          className="w-full flex justify-start pl-8">
          <span className="truncate">Verplichte velden</span>
        </Button>
      </Link>
      <Link href={`/projects/${project}/authentication/loginpaginas`}>
        <Button
          variant={
            location.includes('/authentication/loginpaginas')
              ? 'secondary'
              : 'ghost'
          }
          size="default"
          className="w-full flex justify-start pl-8">
          <span className="truncate">Login pagina&apos;s</span>
        </Button>
      </Link>
      <Link href={`/projects/${project}/authentication/access-codes`}>
        <Button
          variant={
            location.includes('/authentication/access-codes')
              ? 'secondary'
              : 'ghost'
          }
          className="w-full flex justify-start pl-8"
          size="default">
          <span className="truncate">Toegangscodes</span>
        </Button>
      </Link>
    </>
  );

  return (
    <nav
      className={cn(
        'fixed -translate-x-72 w-64 border-r border-border min-h-full max-h-screen md:sticky md:-translate-x-0 z-50 bg-background top-0 flex flex-col',
        className
      )}>
      <div className="flex flex-col items-start justify-center h-24">
        <button type="button" aria-label="Terug" onClick={() => router.back()}>
          <div className="m-4 p-3 bg-secondary rounded">
            <ArrowLeft size={20} aria-hidden="true" />
          </div>
        </button>
      </div>
      <div className="p-4 flex flex-col gap-4 overflow-y-auto">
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
                const active = item.isActive(location);
                const submenuKey = item.submenu;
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
                        variant={active ? 'secondary' : 'ghost'}
                        size="default"
                        aria-expanded={open}
                        aria-controls={`project-submenu-${submenuKey}`}
                        onClick={() => toggleGroup(submenuKey)}
                        className="w-full flex justify-between font-normal">
                        {content}
                      </Button>
                    ) : (
                      <Link href={`/projects/${project}/${item.path}`}>
                        <Button
                          variant={active ? 'secondary' : 'ghost'}
                          size="default"
                          className="w-full flex justify-start">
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
      <div className="flex-grow"></div>
    </nav>
  );
}
