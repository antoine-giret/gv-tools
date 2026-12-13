import Link from 'next/link';

import { TTraceItem } from '../../hooks/queries/use-traces-list';
import { getSilhouettePath, SILHOUETTE_SIZE } from '../../utils/geometry';

import { formatTraceDetails, traceTypesLabels } from './format';

// Lets the trace page go back to the list as it was left, filters and scroll included
export const openedFromList = { current: false };

export function TraceCard({ trace }: { trace: TTraceItem }) {
  const path = getSilhouettePath(trace.geometry);

  return (
    <Link
      className="flex w-full cursor-pointer items-center gap-4 rounded-md border border-line bg-surface p-3 text-left outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2"
      href={`/dashboard/traces/${trace.id}`}
      onClick={() => (openedFromList.current = true)}
    >
      <svg
        aria-hidden="true"
        className="size-14 shrink-0 sm:size-20 rounded-sm bg-subtle"
        viewBox={`0 0 ${SILHOUETTE_SIZE} ${SILHOUETTE_SIZE}`}
      >
        {path && (
          <path
            className="stroke-accent"
            d={path}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
          />
        )}
      </svg>
      <div className="flex min-w-0 flex-col gap-1">
        <span className={`truncate font-semibold ${trace.title ? '' : 'text-muted'}`}>
          {trace.title || 'Sans titre'}
        </span>
        <span className="text-sm text-muted">{formatTraceDetails(trace)}</span>
        <span className="self-start rounded-sm bg-subtle px-2 py-0.5 text-xs font-medium">
          {traceTypesLabels[trace.type ?? 'other']}
        </span>
      </div>
    </Link>
  );
}
