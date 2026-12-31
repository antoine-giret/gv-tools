'use client';

import {
  CaretLeftIcon,
  CaretRightIcon,
  FunnelIcon,
  UploadSimpleIcon,
  XIcon,
} from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useContext, useEffect, useState } from 'react';

import { Button, IconButton, PeriodSelector, Skeleton } from '../../components';
import { EmptyState } from '../../components/empty-state';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import { useBikes } from '../../hooks/queries/use-bikes';
import {
  traceDistances,
  traceTypes,
  TTraceDistance,
  TTraceType,
  useTracesList,
} from '../../hooks/queries/use-traces-list';
import { usePeriod } from '../../hooks/use-period';
import { dayFromSearchParam, periodToSearchParams } from '../../utils/period';

import { FiltersDialog } from './filters';
import { ImportDialog } from './import-dialog';
import { TraceCard } from './trace-card';

const dayFormat = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long', year: 'numeric' });

export default function TracesPage() {
  const { signedInUser } = useContext(UserContext);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Kept in the URL to find them back when returning from a trace
  const [period] = usePeriod();
  // A single day of the period, opened from the stats
  const day = dayFromSearchParam(searchParams.get('day'));
  const listedPeriod = day ? { ...period, startDate: day, endDate: day } : period;
  const title = searchParams.get('title') ?? '';
  const typeParam = searchParams.get('type') as TTraceType;
  const type: TTraceType | 'all' = traceTypes.includes(typeParam) ? typeParam : 'all';
  const bikeParam = searchParams.get('bike') ?? '';
  const bike = /^(none|[1-9]\d{0,8})$/.test(bikeParam) ? bikeParam : 'all';
  const distanceParam = searchParams.get('distance') as TTraceDistance;
  const distance: TTraceDistance | 'all' = traceDistances.includes(distanceParam)
    ? distanceParam
    : 'all';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  // Loaded along with the traces, whose cards show them
  useBikes(signedInUser);
  const [titleInput, setTitleInput] = useState(title);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // Replaced, not pushed: the back button leaves the list instead of undoing a filter
  function setParams(params: Record<string, string>) {
    // Read at call time: the debounced title search may run after another filter changed
    const next = new URLSearchParams(window.location.search);
    Object.entries(params).forEach(([key, value]) => next.set(key, value));
    if (!params.page) next.delete('page');
    for (const [key, value] of [...next])
      if (!value || (key !== 'title' && value === 'all')) next.delete(key);

    router.replace(`${pathname}?${next}`, { scroll: false });
  }

  const setPeriod = (value: TPeriod) => setParams({ ...periodToSearchParams(value), day: '' });
  const setPage = (value: number) => setParams({ page: value > 1 ? `${value}` : '' });
  const { data, isLoading, isError, isPlaceholderData } = useTracesList({
    user: signedInUser,
    period: listedPeriod,
    title,
    type: type === 'all' ? null : type,
    bike: bike === 'all' ? null : bike,
    distance: distance === 'all' ? null : distance,
    page,
  });

  // Searched once the user stops typing
  useEffect(() => {
    const value = titleInput.trim();
    if (value === title) return;

    const timeout = setTimeout(() => setParams({ title: value }), 300);

    return () => clearTimeout(timeout);
  }, [titleInput]);

  // A page past the end, once its only trace was deleted, counts no trace at all
  const pastTheEnd = !!data && !isPlaceholderData && data.results.length === 0 && page > 1;
  useEffect(() => {
    if (pastTheEnd) setPage(1);
  }, [pastTheEnd]);

  const filtersCount =
    Number(title !== '') +
    Number(type !== 'all') +
    Number(bike !== 'all') +
    Number(distance !== 'all');
  const filtered = filtersCount > 0;
  const filtersProps = {
    title: titleInput,
    type,
    bike,
    distance,
    onTitleChange: setTitleInput,
    onTypeChange: (value: TTraceType | 'all') => setParams({ type: value }),
    onBikeChange: (value: string) => setParams({ bike: value }),
    onDistanceChange: (value: TTraceDistance | 'all') => setParams({ distance: value }),
  };

  return (
    <PrivatePage>
      <div className="flex flex-col items-stretch gap-6 grow">
        <div className="flex flex-wrap items-center justify-end gap-3 md:justify-between">
          {/* The tab already says it on a phone */}
          <h1 className="font-display text-xl font-semibold text-muted max-md:sr-only">
            Mes traces
          </h1>
          <div className="flex items-center gap-2">
            <div className="relative">
              <IconButton
                Icon={FunnelIcon}
                label={filtered ? `Filtrer (${filtersCount})` : 'Filtrer'}
                onClick={() => setFiltersOpen(true)}
              />
              {filtered && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 right-0 flex size-4 items-center justify-center rounded-full bg-accent text-xs font-semibold text-on-accent"
                >
                  {filtersCount}
                </span>
              )}
            </div>
            <Button
              Icon={UploadSimpleIcon}
              label="Importer"
              onClick={() => setImportOpen(true)}
              variant="outlined"
            />
          </div>
        </div>
        <PeriodSelector period={period} setPeriod={setPeriod} />
        {day && (
          <button
            aria-label={`${dayFormat.format(day)}, retirer ce jour`}
            className="flex h-control cursor-pointer items-center gap-2 self-start rounded-full bg-subtle px-4 text-sm font-semibold outline-offset-2 outline-accent hover:opacity-80 focus-visible:outline-2"
            onClick={() => setParams({ day: '' })}
            type="button"
          >
            {dayFormat.format(day)}
            <XIcon aria-hidden="true" className="size-4" />
          </button>
        )}
        {isError ? (
          <p className="text-center" role="alert">
            Impossible de charger les traces. Vérifiez votre connexion et réessayez.
          </p>
        ) : isLoading || !data ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton height="h-[106px]" key={index} variant="rounded" width="w-full" />
            ))}
          </div>
        ) : data.count === 0 ? (
          filtered ? (
            <p className="py-12 text-center text-muted">
              Aucune trace ne correspond à ces filtres.
            </p>
          ) : (
            <EmptyState period={listedPeriod} />
          )
        ) : (
          <>
            <ul
              aria-busy={isPlaceholderData}
              className={`flex flex-col gap-3 ${isPlaceholderData ? 'opacity-60' : ''}`}
            >
              {data.results.map((trace) => (
                <li key={trace.id}>
                  <TraceCard trace={trace} />
                </li>
              ))}
            </ul>
            {data.pages > 1 && (
              <nav aria-label="Pagination" className="flex items-center justify-center gap-3">
                <IconButton
                  disabled={page <= 1}
                  Icon={CaretLeftIcon}
                  label="Page précédente"
                  onClick={() => setPage(page - 1)}
                />
                <span className="text-sm">
                  Page {page} / {data.pages}
                </span>
                <IconButton
                  disabled={page >= data.pages}
                  Icon={CaretRightIcon}
                  label="Page suivante"
                  onClick={() => setPage(page + 1)}
                />
              </nav>
            )}
          </>
        )}
      </div>
      {importOpen && <ImportDialog onClose={() => setImportOpen(false)} />}
      {filtersOpen && (
        <FiltersDialog
          onClose={() => setFiltersOpen(false)}
          onReset={() => {
            setTitleInput('');
            setParams({ type: 'all', bike: 'all', distance: 'all' });
          }}
          {...filtersProps}
        />
      )}
    </PrivatePage>
  );
}
