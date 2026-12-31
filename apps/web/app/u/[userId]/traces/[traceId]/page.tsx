import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PageHeader } from '../../../../components/page-header';
import { ShareButton } from '../../../../components/share-button';
import { TraceMap } from '../../../../dashboard/fmd/calendar/trace-map';
import { traceTypesLabels } from '../../../../dashboard/traces/format';
import { PublicPhotoGallery } from '../../../../dashboard/traces/photo-gallery';
import { TraceStats } from '../../../../dashboard/traces/trace-stats';
import { formatDays, formatSummary } from '../../../../dashboard/trips/format';
import { findPublicTrace, findPublicUser, getPublicName } from '../../../../utils/public-profile';
import { getSignedInUserId } from '../../../../utils/session';
import { PublicContent } from '../../../public-content';

type TProps = { params: Promise<{ traceId: string; userId: string }> };

const getTitle = (trace: { title: string | null }, user: { username: string | null }) =>
  `${trace.title || 'Trace'}, par ${getPublicName(user.username)}`;

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
  const [{ traceId, userId }, viewerId] = await Promise.all([params, getSignedInUserId()]);
  const [trace, user] = await Promise.all([
    findPublicTrace(userId, traceId, viewerId),
    findPublicUser(userId, viewerId),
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
  const [{ traceId, userId }, viewerId] = await Promise.all([params, getSignedInUserId()]);
  const [trace, user] = await Promise.all([
    findPublicTrace(userId, traceId, viewerId),
    findPublicUser(userId, viewerId),
  ]);
  if (!trace || !user) notFound();

  const { day, geometry, photos, title, type } = trace;

  return (
    <>
      <PageHeader
        actions={
          <ShareButton
            kind="trace"
            name={getTitle(trace, user)}
            path={`/u/${userId}/traces/${traceId}`}
            userId={userId}
          />
        }
        back={{ href: `/u/${userId}`, label: 'Profil public' }}
        subtitle={[formatDays(day, day), traceTypesLabels[type ?? 'other']]
          .filter(Boolean)
          .join(' · ')}
        title={title}
      />
      <PublicContent>
        <TraceStats trace={trace} />
        {geometry && (
          <>
            <TraceMap fullscreen className="h-80 md:h-[28rem]" geometry={geometry} />
            <p className="text-sm text-muted">
              Le départ et l&apos;arrivée sont masqués : la carte montre un peu moins que la
              distance totale.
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
      </PublicContent>
    </>
  );
}
