import { SessionContext } from '@/auth-context';
import { Button } from '@/components/ui/button';
import { PageLayout } from '@/components/ui/page-layout';
import { ListHeading, Paragraph } from '@/components/ui/typography';
import { useClientOverview } from '@/hooks/use-client-overview';
import { HasAccess } from '@/lib/hasAccess';
import { Check, ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useContext } from 'react';
import React from 'react';

import projectListSwr from '../../hooks/use-project-list';

type SearchableField = {
  key: string;
  label: string;
  getValue: (project: any) => string;
};

const SEARCHABLE_FIELDS: SearchableField[] = [
  { key: 'name', label: 'Projectnaam', getValue: (p) => p?.name || '' },
  { key: 'url', label: 'URL', getValue: (p) => p?.url || '' },
  {
    key: 'votes',
    label: 'Stemmen',
    getValue: (p) => (p?.config?.votes?.isActive === true ? 'Aan' : 'Uit'),
  },
  {
    key: 'comments',
    label: 'Reacties',
    getValue: (p) => (p?.config?.comments?.canComment === true ? 'Aan' : 'Uit'),
  },
  {
    key: 'endDate',
    label: 'Eind datum',
    getValue: (p) => {
      const date = p?.config?.project?.endDate;
      return date ? new Date(date).toLocaleDateString('nl-NL') : '';
    },
  },
];

const fieldsByKey = Object.fromEntries(
  SEARCHABLE_FIELDS.map((f) => [f.key, f])
);

const applyStatusFilter = (
  projects: any[],
  status: 'all' | 'ended' | 'active'
) => {
  if (!projects) return projects;
  if (status === 'all') return projects;
  if (status === 'ended')
    return projects.filter(
      (p: any) => p?.config?.project?.projectHasEnded === true
    );
  return projects.filter(
    (p: any) => p?.config?.project?.projectHasEnded !== true
  );
};

const applySearchFilter = (projects: any[], term: string, fieldKey: string) => {
  if (!projects || term.length < 1) return projects;
  const lowerTerm = term.toLowerCase();
  return projects.filter((item: any) => {
    if (fieldKey) {
      return (
        fieldsByKey[fieldKey]
          ?.getValue(item)
          .toLowerCase()
          .includes(lowerTerm) ?? false
      );
    }
    return SEARCHABLE_FIELDS.some((field) =>
      field.getValue(item).toLowerCase().includes(lowerTerm)
    );
  });
};

const filterProjects = (
  projects: any[],
  state: {
    statusFilter: 'all' | 'ended' | 'active';
    searchTerm: string;
    filterSearchType: string;
  }
) =>
  applySearchFilter(
    applyStatusFilter(projects, state.statusFilter),
    state.searchTerm,
    state.filterSearchType
  );

export default function Projects() {
  const { data } = projectListSwr();
  const router = useRouter();

  const {
    rows: displayData,
    state,
    patch,
    sortButton,
  } = useClientOverview(
    data,
    { statusFilter: 'active' as 'all' | 'ended' | 'active' },
    {
      filter: filterProjects,
      validate: {
        statusFilter: (v) => v === 'all' || v === 'ended' || v === 'active',
      },
    }
  );
  const { statusFilter } = state;

  const sessionData = useContext(SessionContext);

  if (!data)
    return (
      <div>
        <PageLayout
          pageHeader="Projecten"
          breadcrumbs={[
            {
              name: 'Projecten',
              url: '/projects',
            },
          ]}
          action={
            HasAccess(sessionData) && (
              <Link href="/projects/create">
                <Button variant="default" className="flex w-fit">
                  <Plus size="20" className="hidden lg:flex" />
                  Project toevoegen
                </Button>
              </Link>
            )
          }></PageLayout>
      </div>
    );

  return (
    <div>
      <PageLayout
        pageHeader="Projecten"
        breadcrumbs={[
          {
            name: 'Projecten',
            url: '/projects',
          },
        ]}
        action={
          HasAccess(sessionData) && (
            <Link href="/projects/create">
              <Button variant="default" className="flex w-fit">
                <Plus size="20" className="hidden lg:flex" />
                Project toevoegen
              </Button>
            </Link>
          )
        }>
        <div className="container py-6">
          <div className="flex items-center justify-between mb-4 px-6 py-5 bg-white rounded-md border border-border">
            <div className="flex items-center gap-3">
              <p className="text-sm text-muted-foreground">Status</p>
              <div className="flex gap-1.5">
                {(
                  [
                    { value: 'all', label: 'Alle projecten' },
                    { value: 'active', label: 'Actief' },
                    { value: 'ended', label: 'Beëindigd' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border transition-colors ${
                      statusFilter === option.value
                        ? 'border-border bg-gray-100 font-medium text-foreground'
                        : 'border-border text-muted-foreground hover:text-foreground hover:bg-gray-50'
                    }`}
                    onClick={() => patch({ statusFilter: option.value })}>
                    {statusFilter === option.value && (
                      <Check size={14} strokeWidth={2.5} />
                    )}
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                className="px-4 py-2.5 text-sm rounded-md border border-border bg-white w-56"
                placeholder="Zoeken..."
                value={state.searchTerm}
                onChange={(e) => patch({ searchTerm: e.target.value })}
              />
              <select
                className="px-4 py-2.5 text-sm rounded-md border border-border bg-white w-36"
                value={state.filterSearchType}
                onChange={(e) => patch({ filterSearchType: e.target.value })}>
                <option value="">Zoek alles</option>
                {SEARCHABLE_FIELDS.map((field) => (
                  <option key={field.key} value={field.key}>
                    {field.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-6 bg-white rounded-md clear-right">
            <div className="grid grid-cols-2 lg:grid-cols-8 items-center py-2 px-2 border-b border-border">
              <ListHeading className="hidden lg:flex">
                <button {...sortButton('name')}>Projectnaam</button>
              </ListHeading>
              <ListHeading className="hidden lg:flex">
                <button {...sortButton('issues')}>Problemen</button>
              </ListHeading>
              <ListHeading className="hidden lg:flex">
                <button {...sortButton('votesIsActive')}>Stemmen</button>
              </ListHeading>
              <ListHeading className="hidden lg:flex">
                <button {...sortButton('commentsIsActive')}>Reacties</button>
              </ListHeading>
              <ListHeading className="hidden lg:flex">
                <button {...sortButton('resources')}>Inzendingen</button>
              </ListHeading>
              <ListHeading className="hidden lg:flex">
                <button {...sortButton('endDate')}>Einddatum</button>
              </ListHeading>
              <ListHeading className="hidden lg:flex">
                <button {...sortButton('url')}>url</button>
              </ListHeading>
            </div>
            <ul>
              {displayData?.map((project: any) => (
                <li
                  className="grid grid-cols-2 lg:grid-cols-8 items-center py-3 px-2 h-16 hover:bg-secondary-background hover:cursor-pointer border-b border-border gap-2"
                  key={project.id}
                  onClick={() =>
                    router.push(`${router.asPath}/${project.id}/widgets`)
                  }>
                  <Paragraph className="truncate">
                    {fieldsByKey.name.getValue(project)}
                  </Paragraph>
                  <Paragraph className="hidden lg:flex truncate">
                    Geen
                  </Paragraph>
                  <Paragraph className="hidden lg:flex truncate">
                    {fieldsByKey.votes.getValue(project)}
                  </Paragraph>
                  <Paragraph className="hidden lg:flex truncate">
                    {fieldsByKey.comments.getValue(project)}
                  </Paragraph>
                  <Paragraph className="hidden lg:flex truncate">
                    Open
                  </Paragraph>
                  <Paragraph className="hidden lg:flex truncate -mr-16">
                    {fieldsByKey.endDate.getValue(project)}
                  </Paragraph>
                  <Paragraph className="hidden lg:flex truncate">
                    {fieldsByKey.url.getValue(project)}
                  </Paragraph>
                  <Paragraph className="flex">
                    <ChevronRight
                      strokeWidth={1.5}
                      className="w-5 h-5 my-auto ml-auto"
                    />
                  </Paragraph>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </PageLayout>
    </div>
  );
}
