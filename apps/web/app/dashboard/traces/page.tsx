'use client';

import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react/ssr';
import dynamic from 'next/dynamic';
import { useContext, useEffect, useState } from 'react';

import { IconButton, Input, PeriodSelector, Select, Skeleton } from '../../components';
import { EmptyState } from '../../components/empty-state';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import {
  traceTypes,
  TTraceItem,
  TTraceType,
  useTracesList,
} from '../../hooks/queries/use-traces-list';
import { getInitialPeriod } from '../../utils/period';

import { traceTypesLabels } from './format';
import { TraceCard } from './trace-card';

// Loads MapLibre only once a trace is opened
const TraceDialog = dynamic(() => import('./trace-dialog').then(({ TraceDialog }) => TraceDialog));

const typeOptions: Array<{ label: string; value: TTraceType | 'all' }> = [
  { value: 'all', label: 'Tous les types' },
  ...traceTypes.map((value) => ({ value, label: traceTypesLabels[value] })),
];

export default function TracesPage() {
  const { signedInUser } = useContext(UserContext);
  const [period, setPeriod] = useState(getInitialPeriod('month'));
  const [titleInput, setTitleInput] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<TTraceType | 'all'>('all');
  const [page, setPage] = useState(1);
  const [openTrace, setOpenTrace] = useState<TTraceItem | null>(null);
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

  const filtered = title !== '' || type !== 'all';

  return (
    <PrivatePage>
      <div className="flex flex-col items-stretch gap-6 grow">
        <h1 className="font-display text-xl font-semibold text-muted">Mes traces</h1>
        <div className="flex flex-wrap items-end gap-6">
          <PeriodSelector
            period={period}
            setPeriod={(value) => {
              setPeriod(value);
              setPage(1);
            }}
          />
          <div className="w-full sm:w-60">
            <Input
              id="traces-title"
              label="Titre"
              onChange={setTitleInput}
              placeholder="Rechercher un titre"
              value={titleInput}
            />
          </div>
          <div className="w-full sm:w-48">
            <Select
              id="traces-type"
              label="Type"
              onChange={(value) => {
                setType(value);
                setPage(1);
              }}
              options={typeOptions}
              value={type}
            />
          </div>
        </div>
        {isError ? (
          <p className="text-center" role="alert">
            Impossible de charger les traces. Vérifiez votre connexion et réessayez.
          </p>
        ) : isLoading || !data ? (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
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
              className={`grid grid-cols-1 gap-3 lg:grid-cols-2 ${isPlaceholderData ? 'opacity-60' : ''}`}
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
      {openTrace && <TraceDialog onClose={() => setOpenTrace(null)} trace={openTrace} />}
    </PrivatePage>
  );
}
