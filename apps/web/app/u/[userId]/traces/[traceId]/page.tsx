import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ShareButton } from '../../../../components/share-button';
import { TraceMap } from '../../../../dashboard/fmd/calendar/trace-map';
import { traceTypesLabels } from '../../../../dashboard/traces/format';
import { PublicPhotoGallery } from '../../../../dashboard/traces/photo-gallery';
import { TraceStats } from '../../../../dashboard/traces/trace-stats';
import { formatDays, formatSummary } from '../../../../dashboard/trips/format';
import { findPublicTrace, findPublicUser, getPublicName } from '../../../../utils/public-profile';
import { BackLink } from '../../../back-link';

type TProps = { params: Promise<{ traceId: string; userId: string }> };

const getTitle = (trace: { title: string | null }, user: { username: string | null }) =>
  `${trace.title || 'Trace'}, par ${getPublicName(user.username)}`;

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
  const { traceId, userId } = await params;
  const [trace, user] = await Promise.all([
    findPublicTrace(userId, traceId),
    findPublicUser(userId),
  ]);
  if (!trace || !user) return {};

  return {
    title: getTitle(trace, user),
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

  const { day, geometry, photos, title, type } = trace;

  return (
    <>
      <BackLink userId={userId} username={getPublicName(user.username)} />
      <div className="flex items-start gap-4">
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="font-display text-2xl font-semibold break-words">
            {title || 'Sans titre'}
          </h1>
          <p className="text-muted">
            {[formatDays(day, day), traceTypesLabels[type ?? 'other']].filter(Boolean).join(' · ')}
          </p>
        </div>
        <ShareButton
          kind="trace"
          name={getTitle(trace, user)}
          path={`/u/${userId}/traces/${traceId}`}
          userId={userId}
        />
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
      {photos.length > 0 && (
        <section aria-labelledby="photos-title" className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-semibold text-muted" id="photos-title">
            Photos
          </h2>
          <PublicPhotoGallery
            className="flex-wrap"
            label="Photos de la trace"
            photoIds={photos.map(({ id }) => id)}
            userId={userId}
          />
        </section>
      )}
    </>
  );
}
