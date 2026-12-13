'use client';

import { CaretLeftIcon, CaretRightIcon, FunnelIcon } from '@phosphor-icons/react/ssr';
import dynamic from 'next/dynamic';
import { useContext, useEffect, useState } from 'react';

import { Button, IconButton, PeriodSelector, Skeleton } from '../../components';
import { EmptyState } from '../../components/empty-state';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import { TTraceItem, TTraceType, useTracesList } from '../../hooks/queries/use-traces-list';
import { getInitialPeriod } from '../../utils/period';

import { FiltersDialog, TraceFilters } from './filters';
import { TraceCard } from './trace-card';

// Loads MapLibre only once a trace is opened
const TraceDialog = dynamic(() => import('./trace-dialog').then(({ TraceDialog }) => TraceDialog));

export default function TracesPage() {
  const { signedInUser } = useContext(UserContext);
  const [period, setPeriod] = useState(getInitialPeriod('month'));
  const [titleInput, setTitleInput] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<TTraceType | 'all'>('all');
  const [page, setPage] = useState(1);
  const [openTrace, setOpenTrace] = useState<TTraceItem | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { data, isLoading, isError, isPlaceholderData } = useTracesList({
    user: signedInUser,
    period,
    title,
    type: type === 'all' ? null : type,
    page,
  });

  // Searched once the user stops typing
  useEffect(() => {
    const timeout = setTimeout(() => {
      setTitle(titleInput.trim());
      setPage(1);
    }, 300);

    return () => clearTimeout(timeout);
  }, [titleInput]);

  // A page past the end, once its only trace was deleted, counts no trace at all
  if (data && !isPlaceholderData && data.results.length === 0 && page > 1) setPage(1);

  const filtersCount = Number(title !== '') + Number(type !== 'all');
  const filtered = filtersCount > 0;
  const filtersProps = {
    title: titleInput,
    type,
    onTitleChange: setTitleInput,
    onTypeChange: (value: TTraceType | 'all') => {
      setType(value);
      setPage(1);
    },
  };

  return (
    <PrivatePage>
      <div className="flex flex-col items-stretch gap-6 grow">
        <h1 className="font-display text-xl font-semibold text-muted">Mes traces</h1>
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <PeriodSelector
              period={period}
              setPeriod={(value) => {
                setPeriod(value);
                setPage(1);
              }}
            />
            <div className="sm:hidden">
              <Button
                Icon={FunnelIcon}
                label={filtered ? `Filtres (${filtersCount})` : 'Filtres'}
                onClick={() => setFiltersOpen(true)}
                variant="outlined"
              />
            </div>
          </div>
          <div className="hidden items-end gap-6 sm:flex">
            <TraceFilters idPrefix="traces" {...filtersProps} />
          </div>
        </div>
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
            <EmptyState period={period} />
          )
        ) : (
          <>
            <ul
              aria-busy={isPlaceholderData}
              className={`flex flex-col gap-3 ${isPlaceholderData ? 'opacity-60' : ''}`}
            >
              {data.results.map((trace) => (
                <li key={trace.id}>
                  <TraceCard onOpen={() => setOpenTrace(trace)} trace={trace} />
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
      {filtersOpen && (
        <FiltersDialog
          onClose={() => setFiltersOpen(false)}
          onReset={() => {
            setTitleInput('');
            filtersProps.onTypeChange('all');
          }}
          {...filtersProps}
        />
      )}
      {openTrace && <TraceDialog onClose={() => setOpenTrace(null)} trace={openTrace} />}
    </PrivatePage>
  );
}
