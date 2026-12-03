import { RemoveResourceDialog } from '@/components/dialog-resource-remove';
import { Button } from '@/components/ui/button';
import { PageLayout } from '@/components/ui/page-layout';
import { ListHeading, Paragraph } from '@/components/ui/typography';
import useAccessCodes from '@/hooks/use-access-codes';
import { useClientOverview } from '@/hooks/use-client-overview';
import { exportToXLSX } from '@/lib/export-helpers/xlsx-export';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React, { useMemo } from 'react';
import toast from 'react-hot-toast';

export default function ProjectCodes() {
  const router = useRouter();
  const { project } = router.query;
  const { data: accesscodes, deleteAccessCode } = useAccessCodes(
    project as string
  );

  const startData = useMemo(
    () => [...(accesscodes?.data || [])].sort((a: any, b: any) => a.id - b.id),
    [accesscodes]
  );
  const {
    rows: filterData,
    state,
    patch,
    sortButton,
  } = useClientOverview(startData);

  function transform() {
    const keyMap: Record<string, string> = {
      id: 'ID',
      code: 'Toegangscode',
      createdAt: 'Aangemaakt op',
      updatedAt: 'Bijgewerkt op',
    };

    const today = new Date();
    const projectId = router.query.project;
    const formattedDate = today.toISOString().split('T')[0].replace(/-/g, '');
    exportToXLSX(
      accesscodes?.data,
      `${projectId}_toegangscodes_${formattedDate}.xlsx`,
      keyMap
    );
  }

  if (!accesscodes?.data) return null;

  return (
    <div>
      <PageLayout
        breadcrumbs={[
          {
            name: 'Projecten',
            url: '/projects',
          },
          {
            name: 'Authenticatie',
            url: `/projects/${project}/authentication`,
          },
          {
            name: 'Toegangscodes',
            url: `/projects/${project}/authentication/access-codes`,
          },
        ]}
        action={
          <div className="flex flex-row w-full md:w-auto my-auto gap-4">
            <Link
              href={`/projects/${project}/authentication/access-codes/create`}>
              <Button variant="default" className="text-xs p-2 w-fit">
                <Plus size="20" className="hidden md:flex" />
                Toegangscode toevoegen
              </Button>
            </Link>
            <Button
              className="text-xs p-2 w-fit"
              type="submit"
              onClick={transform}>
              Exporteer toegangscodes
            </Button>
          </div>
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
              <option value="code">Code</option>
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
            <div className="grid grid-cols-1 lg:grid-cols-3 items-center py-2 px-2 border-b border-border">
              <ListHeading className="hidden lg:flex truncate">
                <button {...sortButton('id')}>ID</button>
              </ListHeading>
              <ListHeading className="flex truncate">
                <button {...sortButton('code')}>Toegangscode</button>
              </ListHeading>
            </div>
            <ul className="admin-overview">
              {filterData?.map((code: any) => (
                <li
                  key={code.id}
                  className="grid grid-cols-2 lg:grid-cols-3 items-center py-3 px-2 hover:bg-muted hover:cursor-pointer transition-all duration-200 border-b">
                  <Paragraph className="hidden lg:flex truncate">
                    {code.id || null}
                  </Paragraph>
                  <Paragraph className="hidden lg:flex truncate">
                    {code.code || null}
                  </Paragraph>
                  <div
                    onClick={(e) => e.preventDefault()}
                    className="hidden lg:flex ml-auto">
                    <RemoveResourceDialog
                      header="Toegangscode verwijderen"
                      message="Weet je zeker dat je deze toegangscode wilt verwijderen?"
                      onDeleteAccepted={() =>
                        deleteAccessCode(code.id)
                          .then(() => toast.success('Toegangscode verwijderd'))
                          .catch((e) =>
                            toast.error(
                              'Toegangscode kon niet worden verwijderd'
                            )
                          )
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </PageLayout>
    </div>
  );
}
