import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { TraceMap } from '../../../../dashboard/fmd/calendar/trace-map';
import { traceTypesLabels } from '../../../../dashboard/traces/format';
import { TraceStats } from '../../../../dashboard/traces/trace-stats';
import { formatDays, formatSummary } from '../../../../dashboard/trips/format';
import { findPublicTrace, findPublicUser, getPublicName } from '../../../../utils/public-profile';
import { BackLink } from '../../../back-link';

type TProps = { params: Promise<{ traceId: string; userId: string }> };

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
  const { traceId, userId } = await params;
  const [trace, user] = await Promise.all([
    findPublicTrace(userId, traceId),
    findPublicUser(userId),
  ]);
  if (!trace || !user) return {};

  return {
    title: `${trace.title || 'Trace'}, par ${getPublicName(user.username)}`,
    description: formatSummary({
      startDate: trace.day,
      endDate: trace.day,
      distance: trace.distance ?? 0,
    }),
  };
}

export default async function PublicTracePage({ params }: TProps) {
  const { traceId, userId } = await params;
  const [trace, user] = await Promise.all([
    findPublicTrace(userId, traceId),
    findPublicUser(userId),
  ]);
  if (!trace || !user) notFound();

  const { day, geometry, title, type } = trace;

  return (
    <>
      <BackLink userId={userId} username={getPublicName(user.username)} />
      <div className="flex flex-col">
        <h1 className="font-display text-2xl font-semibold break-words">{title || 'Sans titre'}</h1>
        <p className="text-muted">
          {[formatDays(day, day), traceTypesLabels[type ?? 'other']].filter(Boolean).join(' · ')}
        </p>
      </div>
      <TraceStats trace={trace} />
      {geometry && (
        <>
          <TraceMap fullscreen className="h-80 md:h-[28rem]" geometry={geometry} />
          <p className="text-sm text-muted">
            Le départ et l&apos;arrivée sont masqués : la carte montre un peu moins que la distance
            totale.
          </p>
        </>
      )}
    </>
  );
}
