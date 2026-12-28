import Link from 'next/link';

import { TTraceItem } from '../../hooks/queries/use-traces-list';

import { formatTraceDetails } from './format';
import { TraceSilhouette } from './trace-silhouette';
import { TraceTags } from './trace-tags';

// Lets the trace page go back to the list as it was left, filters and scroll included
export const openedFromList = { current: false };

export function TraceCard({ trace }: { trace: TTraceItem }) {
  return (
    <Link
      className="flex w-full cursor-pointer items-center gap-4 rounded-md border border-line bg-surface p-3 text-left outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2"
      href={`/dashboard/traces/${trace.id}`}
      onClick={() => (openedFromList.current = true)}
    >
      <TraceSilhouette className="size-14 sm:size-20" geometry={trace.geometry} />
      <div className="flex min-w-0 flex-col gap-1">
        <span className={`truncate font-semibold ${trace.title ? '' : 'text-muted'}`}>
          {trace.title || 'Sans titre'}
        </span>
        <span className="text-sm text-muted">{formatTraceDetails(trace)}</span>
        <TraceTags trace={trace} />
      </div>
    </Link>
  );
}
