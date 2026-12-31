import Link from 'next/link';

import { statsMap } from '../dashboard/stats/types';
import { formatDuration, traceTypesLabels } from '../dashboard/traces/format';
import { TraceSilhouette } from '../dashboard/traces/trace-silhouette';
import { formatDays, formatSummary } from '../dashboard/trips/format';
import type { TPublicTrace } from '../utils/db';

const cardClassName =
  'flex h-full items-center gap-4 rounded-md border border-line bg-surface p-3 outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2';

export function TraceLink({
  href,
  trace: { day, distance, duration, geometry, title, type },
}: {
  href: string;
  trace: TPublicTrace;
}) {
  return (
    <Link className={cardClassName} href={href}>
      <TraceSilhouette className="size-14 sm:size-20" geometry={geometry} />
      <span className="flex min-w-0 flex-col gap-1">
        <span className={`truncate font-semibold ${title ? '' : 'text-muted'}`}>
          {title || 'Sans titre'}
        </span>
        <span className="text-sm text-muted">
          {[
            formatDays(day, day),
            distance ? `${statsMap.distance.format(distance)} km` : null,
            duration ? formatDuration(duration) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        <span className="text-sm text-muted">{traceTypesLabels[type ?? 'other']}</span>
      </span>
    </Link>
  );
}

export function TripLink({
  color,
  href,
  stagesCount,
  summary,
  title,
}: {
  color: string;
  href: string;
  stagesCount: number;
  summary: Parameters<typeof formatSummary>[0];
  title: string;
}) {
  return (
    <Link className={cardClassName} href={href}>
      <span
        aria-hidden="true"
        className="w-1.5 shrink-0 self-stretch rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate font-semibold">{title}</span>
        <span className="text-sm text-muted">{formatSummary(summary)}</span>
        <span className="text-sm text-muted">
          {stagesCount} {stagesCount > 1 ? 'étapes' : 'étape'}
        </span>
      </span>
    </Link>
  );
}
