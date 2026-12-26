import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react/ssr';
import { useContext, useEffect, useState } from 'react';

import { IconButton, Input, Skeleton } from '../../../components';
import { UserContext } from '../../../context';
import { TTraceItem, useTracesList } from '../../../hooks/queries/use-traces-list';
import { getToday } from '../../../utils/commutes';
import { fromDayKey } from '../../../utils/fmd';
import { getSilhouettePath, SILHOUETTE_SIZE } from '../../../utils/geometry';
import { formatTraceDetails } from '../../traces/format';

// Days searched at first after the last one known
const FIRST_SEARCH_DAYS = 7;

function addDays(day: string, days: number) {
  const date = fromDayKey(day);
  date.setDate(date.getDate() + days);

  return date.toISOString().slice(0, 10);
}

export function TracePicker({
  firstDay,
  onToggle,
  selectedIds,
  usedTraces,
}: {
  firstDay: string | null;
  onToggle: (trace: TTraceItem) => void;
  selectedIds: number[];
  // The trip title of the traces that are in another stage
  usedTraces: Map<number, string>;
}) {
  const { signedInUser } = useContext(UserContext);
  const [titleInput, setTitleInput] = useState('');
  const [filters, setFilters] = useState({
    title: '',
    start: firstDay ?? '',
    end: firstDay ? addDays(firstDay, FIRST_SEARCH_DAYS) : '',
    page: 1,
  });
  const { title, start, end, page } = filters;
  const { data, isError, isPlaceholderData } = useTracesList({
    user: signedInUser,
    period: {
      type: 'allTime',
      startDate: start ? fromDayKey(start) : new Date(0),
      endDate: fromDayKey(end || getToday()),
    },
    title,
    type: null,
    bike: null,
    page,
  });

  const setFilter = (filter: Partial<typeof filters>) =>
    setFilters((current) => ({ ...current, page: 1, ...filter }));

  // Searched once the user stops typing
  useEffect(() => {
    const value = titleInput.trim();
    if (value === title) return;

    const timeout = setTimeout(() => setFilter({ title: value }), 300);

    return () => clearTimeout(timeout);
  }, [title, titleInput]);

  return (
    <div
      className="flex flex-col gap-3 rounded-md border border-line p-3"
      onKeyDown={(event) => {
        // Enter in a filter must not save the stage
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement)
          event.preventDefault();
      }}
    >
      <Input
        id="picker-title"
        label="Rechercher une trace"
        onChange={setTitleInput}
        placeholder="Titre de la trace"
        value={titleInput}
      />
      <div className="grid grid-cols-2 gap-3">
        <Input
          id="picker-start"
          label="Du"
          onChange={(start) => setFilter({ start })}
          placeholder=""
          type="date"
          value={start}
        />
        <Input
          id="picker-end"
          label="Au"
          onChange={(end) => setFilter({ end })}
          placeholder=""
          type="date"
          value={end}
        />
      </div>
      {isError ? (
        <p className="text-sm" role="alert">
          Impossible de charger les traces. Vérifiez les dates et votre connexion.
        </p>
      ) : !data ? (
        <Skeleton height="h-64" variant="rounded" width="w-full" />
      ) : data.results.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted">Aucune trace ne correspond.</p>
      ) : (
        <ul
          aria-busy={isPlaceholderData}
          className={`flex max-h-64 flex-col overflow-y-auto ${isPlaceholderData ? 'opacity-60' : ''}`}
        >
          {data.results.map((trace) => (
            <li key={trace.id}>
              <TraceOption
                checked={selectedIds.includes(trace.id)}
                onToggle={() => onToggle(trace)}
                trace={trace}
                usedBy={usedTraces.get(trace.id)}
              />
            </li>
          ))}
        </ul>
      )}
      {data && data.pages > 1 && (
        <nav aria-label="Pagination des traces" className="flex items-center justify-center gap-3">
          <IconButton
            disabled={page <= 1}
            Icon={CaretLeftIcon}
            label="Page précédente"
            onClick={() => setFilter({ page: page - 1 })}
          />
          <span className="text-sm">
            Page {page} / {data.pages}
          </span>
          <IconButton
            disabled={page >= data.pages}
            Icon={CaretRightIcon}
            label="Page suivante"
            onClick={() => setFilter({ page: page + 1 })}
          />
        </nav>
      )}
    </div>
  );
}

function TraceOption({
  checked,
  onToggle,
  trace,
  usedBy,
}: {
  checked: boolean;
  onToggle: () => void;
  trace: TTraceItem;
  usedBy: string | undefined;
}) {
  const path = getSilhouettePath(trace.geometry);

  return (
    <label
      className={`flex items-center gap-3 rounded-md p-2 pointer-coarse:min-h-11 ${usedBy === undefined ? 'cursor-pointer hover:bg-subtle' : 'opacity-60'}`}
    >
      <input
        checked={checked}
        className="size-4 shrink-0 accent-accent"
        disabled={usedBy !== undefined}
        onChange={onToggle}
        type="checkbox"
      />
      <svg
        aria-hidden="true"
        className="size-10 shrink-0 rounded-sm bg-subtle"
        viewBox={`0 0 ${SILHOUETTE_SIZE} ${SILHOUETTE_SIZE}`}
      >
        {path && (
          <path
            className="stroke-accent"
            d={path}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={3}
          />
        )}
      </svg>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold">{trace.title || 'Sans titre'}</span>
        <span className="text-xs text-muted">{formatTraceDetails(trace)}</span>
        {usedBy !== undefined && <span className="text-xs">Déjà dans « {usedBy} »</span>}
      </span>
    </label>
  );
}
