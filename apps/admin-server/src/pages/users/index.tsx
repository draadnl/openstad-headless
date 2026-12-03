import { Button } from '@/components/ui/button';
import { useClampPage, useFetchReady } from '@/hooks/use-overview-state';
import { useUsers, type userType } from '@/hooks/use-users';
import {
  DEFAULT_USER_PAGE_SIZE,
  USER_PAGE_SIZE_OPTIONS,
  type UserSortField,
  useUsersOverviewState,
} from '@/hooks/use-users-overview-state';
import { ChevronLeft, ChevronRight, Loader, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React, { useEffect, useRef } from 'react';
import { useDebouncedValue } from 'rooks';
import * as XLSX from 'xlsx';

import { PageLayout } from '../../components/ui/page-layout';
import { ListHeading, Paragraph } from '../../components/ui/typography';

const DEFAULT_PAGE_SIZE = DEFAULT_USER_PAGE_SIZE;
const SEARCH_DEBOUNCE_MS = 600;

export default function Users() {
  const router = useRouter();
  const [overview, patchOverview, hydrated] = useUsersOverviewState();
  const {
    currentPage,
    pageSize,
    showAll,
    searchQuery,
    sortField,
    sortDirection,
  } = overview;
  const [apiSearch] = useDebouncedValue(searchQuery, SEARCH_DEBOUNCE_MS);
  const ready = useFetchReady(hydrated, searchQuery, apiSearch);

  const { data, metadata, isValidating, fetchAll } = useUsers({
    page: currentPage,
    pageSize,
    q: apiSearch || undefined,
    sort: `${sortField}_${sortDirection}`,
    uniqueByIdpUser: true,
    excludeAnonymous: true,
    hideMembersWithoutEmail: true,
    enabled: ready,
  });
  const lastDataRef = useRef<userType[] | null>(null);

  const getUserRouteKey = (user: userType) => {
    if (user.idpUser?.identifier && user.idpUser?.provider) {
      return `${user.idpUser.provider}-*-${user.idpUser.identifier}`;
    }
    return user.id?.toString() || 'unknown';
  };

  useEffect(() => {
    if (!data) return;
    lastDataRef.current = data;
  }, [data]);

  useEffect(() => {
    if (!showAll || !metadata?.totalCount) return;
    if (pageSize === metadata.totalCount) return;
    patchOverview({ pageSize: metadata.totalCount });
  }, [metadata?.totalCount, pageSize, showAll, patchOverview]);

  useClampPage(currentPage, metadata?.pageCount ?? 0, (last) =>
    patchOverview({ currentPage: last })
  );

  if (!data && !lastDataRef.current) return null;

  const exportData = (data: any[], fileName: string) => {
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');

    XLSX.writeFile(workbook, fileName);
  };

  async function transform() {
    const today = new Date();
    const allUsers = await fetchAll({ hideMembersWithoutEmail: false });
    const projectId = router.query.project ?? 'users';
    const formattedDate = today.toISOString().split('T')[0].replace(/-/g, '');
    exportData(allUsers, `${projectId}_gebruikers_${formattedDate}.xlsx`);
  }

  function handlePageSizeChange(value: string) {
    if (value === 'all') {
      patchOverview({
        showAll: true,
        pageSize: Math.max(
          metadata?.totalCount ??
            lastDataRef.current?.length ??
            DEFAULT_PAGE_SIZE,
          1
        ),
        currentPage: 0,
      });
      return;
    }

    patchOverview({ showAll: false, pageSize: Number(value), currentPage: 0 });
  }

  function handleSort(field: UserSortField) {
    if (field === sortField) {
      patchOverview({
        sortDirection: sortDirection === 'asc' ? 'desc' : 'asc',
        currentPage: 0,
      });
    } else {
      patchOverview({ sortField: field, sortDirection: 'asc', currentPage: 0 });
    }
  }

  function getSortButtonClass(field: UserSortField) {
    if (field !== sortField) return 'filter-button';
    return `filter-button font-bold text-black ${sortDirection === 'asc' ? '--up' : ''}`;
  }

  return (
    <div>
      <PageLayout
        pageHeader="Gebruikers"
        breadcrumbs={[
          {
            name: 'Gebruikers',
            url: '/users',
          },
        ]}
        action={
          <div className="flex flex-row w-full md:w-auto my-auto gap-4">
            <Link href="/users/create">
              <Button variant="default" className="flex w-fit">
                <Plus size="20" className="hidden lg:flex" />
                Gebruiker toevoegen
              </Button>
            </Link>
            <Button
              className="text-xs p-2 w-fit"
              type="submit"
              onClick={transform}>
              Exporteer gebruikers
            </Button>
          </div>
        }>
        <div className="container py-6">
          <div className="float-right mb-4 flex gap-4">
            <p className="text-xs font-medium text-muted-foreground self-center">
              Zoeken (naam, e-mail, postcode):
            </p>
            <input
              type="text"
              className="p-2 rounded"
              placeholder="Zoeken..."
              autoFocus
              value={searchQuery}
              onChange={(e) =>
                patchOverview({ searchQuery: e.target.value, currentPage: 0 })
              }
            />
          </div>

          <div className="p-6 bg-white rounded-md clear-right relative">
            {isValidating && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-md z-10">
                <Loader className="animate-spin" size={32} strokeWidth={2} />
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 items-center py-2 px-2 border-b border-border">
              <ListHeading className="hidden lg:flex">
                <button
                  className={getSortButtonClass('email')}
                  onClick={() => handleSort('email')}>
                  E-mail
                </button>
              </ListHeading>
              <ListHeading className="hidden lg:flex">
                <button
                  className={getSortButtonClass('name')}
                  onClick={() => handleSort('name')}>
                  Naam
                </button>
              </ListHeading>
              <ListHeading className="hidden lg:flex">
                <button
                  className={getSortButtonClass('postcode')}
                  onClick={() => handleSort('postcode')}>
                  Postcode
                </button>
              </ListHeading>
            </div>
            <ul>
              {(data || [])?.map((user: any) => (
                <Link
                  href={`/users/${btoa(getUserRouteKey(user))}`}
                  key={getUserRouteKey(user)}>
                  <li className="grid grid-cols-2 lg:grid-cols-4 items-center py-3 px-2 hover:bg-muted hover:cursor-pointer transition-all duration-200 border-b">
                    <Paragraph className="hidden lg:flex truncate">
                      {user.email}
                    </Paragraph>
                    <Paragraph className="truncate -mr-16">
                      {user.name}
                    </Paragraph>
                    <Paragraph className="truncate -mr-16">
                      {user.postcode}
                    </Paragraph>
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

            {metadata && (
              <div className="flex items-center justify-between border-t border-border pt-4 mt-4">
                <Paragraph className="text-sm text-muted-foreground">
                  Pagina {metadata.page + 1} van {metadata.pageCount} (
                  {metadata.totalCount} gebruikers)
                </Paragraph>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Paragraph className="text-sm text-muted-foreground">
                      Rijen per pagina:
                    </Paragraph>
                    <select
                      className="p-2 rounded border"
                      value={showAll ? 'all' : pageSize}
                      onChange={(e) => handlePageSizeChange(e.target.value)}>
                      {USER_PAGE_SIZE_OPTIONS.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                      <option value={'all'}>Alle</option>
                    </select>
                  </div>
                  {metadata.pageCount > 1 && (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          patchOverview({
                            currentPage: Math.max(0, currentPage - 1),
                          })
                        }
                        disabled={metadata.page <= 0}>
                        <ChevronLeft className="w-4 h-4" />
                        Vorige
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          patchOverview({
                            currentPage: Math.min(
                              metadata.pageCount - 1,
                              currentPage + 1
                            ),
                          })
                        }
                        disabled={metadata.page >= metadata.pageCount - 1}>
                        Volgende
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </PageLayout>
    </div>
  );
}
