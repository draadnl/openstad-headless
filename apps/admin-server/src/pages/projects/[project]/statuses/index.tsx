import { RemoveResourceDialog } from '@/components/dialog-resource-remove';
import { Button } from '@/components/ui/button';
import { PageLayout } from '@/components/ui/page-layout';
import { ListHeading, Paragraph } from '@/components/ui/typography';
import { useClientOverview } from '@/hooks/use-client-overview';
import useStatuses from '@/hooks/use-statuses';
import { ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React from 'react';
import toast from 'react-hot-toast';

export default function ProjectStatuses() {
  const router = useRouter();
  const { project } = router.query;

  const { data, isLoading, removeStatus } = useStatuses(project as string);

  const {
    rows: filterData,
    state,
    patch,
    sortButton,
  } = useClientOverview(data);

  if (!data) return null;

  return (
    <div>
      <PageLayout
        breadcrumbs={[
          {
            name: 'Projecten',
            url: '/projects',
          },
          {
            name: 'Statussen',
            url: `/projects/${project}/statuses`,
          },
        ]}
        action={
          <Link
            href={`/projects/${project}/statuses/create`}
            className="flex w-fit">
            <Button variant="default">
              <Plus size="20" className="hidden lg:flex" />
              Status toevoegen
            </Button>
          </Link>
        }>
        <div className="container py-6">
          <div className="float-right mb-4 flex gap-4">
            <p className="text-xs font-medium text-muted-foreground self-center">
              Filter op:
            </p>
            <select
              className="p-2 rounded"
              value={state.filterSearchType}
              onChange={(e) => patch({ filterSearchType: e.target.value })}>
              <option value="">Alles</option>
              <option value="id">ID</option>
              <option value="name">Naam</option>
            </select>
            <input
              type="text"
              className="p-2 rounded"
              placeholder="Zoeken..."
              value={state.searchTerm}
              onChange={(e) => patch({ searchTerm: e.target.value })}
            />
          </div>

          <div className="p-6 bg-white rounded-md clear-right">
            <div
              className="items-center py-2 px-2 border-b border-border"
              style={{
                display: 'grid',
                gridTemplateColumns: '2rem 2fr 2fr 1fr 8rem',
              }}>
              <ListHeading className="truncate">
                <button {...sortButton('id')}>ID</button>
              </ListHeading>
              <ListHeading className="truncate">
                <button {...sortButton('name')}>Naam</button>
              </ListHeading>
              <ListHeading className="truncate">
                <button {...sortButton('addToNewResources')}>
                  Voeg toe aan nieuwe resources
                </button>
              </ListHeading>
              <ListHeading className="truncate">
                <button {...sortButton('canLike')}>Liken toegestaan</button>
              </ListHeading>
              <ListHeading className="truncate">Acties</ListHeading>
            </div>
            <ul className="admin-overview">
              {filterData?.map((status: any) => (
                <Link
                  href={`/projects/${project}/statuses/${status.id}`}
                  key={status.id}>
                  <li
                    key={status.id}
                    className="py-3 px-2 hover:bg-muted hover:cursor-pointer transition-all duration-200 border-b"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '2rem 2fr 2fr 1fr 6rem 2rem',
                    }}>
                    <Paragraph className="my-auto">
                      {status.id || null}
                    </Paragraph>
                    <Paragraph className="truncate my-auto min-w-0">
                      {status.name || null}
                    </Paragraph>
                    <Paragraph className="truncate my-auto">
                      {status.addToNewResources ? 'Ja' : 'Nee'}
                    </Paragraph>
                    <Paragraph className="truncate my-auto">
                      {status.extraFunctionality?.canLike === false
                        ? 'Nee'
                        : 'Ja'}
                    </Paragraph>
                    <div
                      className="flex ml-auto"
                      onClick={(e) => e.preventDefault()}>
                      <RemoveResourceDialog
                        header="Status verwijderen"
                        message="Weet je zeker dat je deze status wilt verwijderen?"
                        onDeleteAccepted={() =>
                          removeStatus(status.id)
                            .then(() =>
                              toast.success('Status successvol verwijderd')
                            )
                            .catch((e) =>
                              toast.error('Status kon niet worden verwijderd')
                            )
                        }
                      />
                    </div>
                    <Paragraph className="flex">
                      <ChevronRight
                        strokeWidth={1.5}
                        className="w-5 h-5 my-auto ml-auto"
                      />
                    </Paragraph>
                  </li>
                </Link>
              ))}
            </ul>
          </div>
        </div>
      </PageLayout>
    </div>
  );
}
