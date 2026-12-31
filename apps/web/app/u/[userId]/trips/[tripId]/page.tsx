import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PageHeader } from '../../../../components/page-header';
import { ShareButton } from '../../../../components/share-button';
import { StatCard } from '../../../../components/stat-card';
import { statsMap } from '../../../../dashboard/stats/types';
import { formatDays, formatSummary } from '../../../../dashboard/trips/format';
import {
  findPublicTrip,
  findPublicUser,
  getPublicName,
  TIME_ZONE,
} from '../../../../utils/public-profile';
import { getSignedInUserId } from '../../../../utils/session';
import { sortPhotos } from '../../../../utils/trace-photos';
import { getSummary } from '../../../../utils/trips';
import { PublicContent } from '../../../public-content';

import { PublicStages } from './public-stages';

type TProps = { params: Promise<{ tripId: string; userId: string }> };

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
  const [{ tripId, userId }, viewerId] = await Promise.all([params, getSignedInUserId()]);
  const [trip, user] = await Promise.all([
    findPublicTrip(userId, tripId, viewerId),
    findPublicUser(userId, viewerId),
  ]);
  if (!trip || !user) return {};

  return {
    title: `${trip.title}, par ${getPublicName(user.username)}`,
    description: formatSummary(getSummary(trip.stages, TIME_ZONE)),
  };
}

export default async function PublicTripPage({ params }: TProps) {
  const [{ tripId, userId }, viewerId] = await Promise.all([params, getSignedInUserId()]);
  const [trip, user] = await Promise.all([
    findPublicTrip(userId, tripId, viewerId),
    findPublicUser(userId, viewerId),
  ]);
  if (!trip || !user) notFound();

  const { color, description, stages, title } = trip;
  const { startDate, endDate, distance } = getSummary(stages, TIME_ZONE);

  return (
    <>
      <PageHeader
        actions={
          <ShareButton
            kind="trip"
            name={`${title}, par ${getPublicName(user.username)}`}
            path={`/u/${userId}/trips/${tripId}`}
            userId={userId}
          />
        }
        back={{ href: `/u/${userId}`, label: 'Profil public' }}
        subtitle={formatDays(startDate, endDate)}
        title={title}
      />
      <PublicContent>
        {stages.length > 0 && (
          <div className="grid grid-cols-2 gap-x-6">
            <StatCard label="km" value={statsMap.distance.format(distance)} />
            <StatCard label={stages.length > 1 ? 'étapes' : 'étape'} value={`${stages.length}`} />
          </div>
        )}
        {description && (
          <p className="max-w-prose break-words whitespace-pre-line">{description}</p>
        )}
        {/* Only what is shown is sent: neither the ids of the traces nor any time */}
        <PublicStages
          color={color}
          stages={stages.map((stage) => ({
            description: stage.description,
            geometries: stage.traces.flatMap(({ geometry }) => geometry ?? []),
            name: `${stage.departure} → ${stage.arrival}`,
            photoIds: sortPhotos(stage.traces.flatMap(({ photos }) => photos)).map(({ id }) => id),
            summary: formatSummary(getSummary([stage], TIME_ZONE)),
          }))}
          userId={userId}
        />
      </PublicContent>
    </>
  );
}
