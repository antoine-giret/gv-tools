import { statsMap } from '../../../../dashboard/stats/types';
import { formatDays } from '../../../../dashboard/trips/format';
import { getSilhouettePath } from '../../../../utils/geometry';
import { findPublicTrip, TIME_ZONE } from '../../../../utils/public-profile';
import { getSummary } from '../../../../utils/trips';
import { PREVIEW_SIZE, previewNotFound, renderPreview } from '../../../preview-image';

// Never kept from the build or a former visit: the trip may be private again
export const dynamic = 'force-dynamic';
export const alt = 'Voyage à vélo : dates, distance, étapes et parcours';
export const size = PREVIEW_SIZE;
export const contentType = 'image/png';

export default async function Image({
  params,
}: {
  params: Promise<{ tripId: string; userId: string }>;
}) {
  const { tripId, userId } = await params;
  const trip = await findPublicTrip(userId, tripId);
  if (!trip) return previewNotFound();

  const { stages, title } = trip;
  const { startDate, endDate, distance } = getSummary(stages, TIME_ZONE);

  return renderPreview({
    path: getSilhouettePath(stages.flatMap(({ traces }) => traces.map(({ geometry }) => geometry))),
    subtitle: formatDays(startDate, endDate),
    title,
    stats:
      stages.length > 0
        ? [
            { label: 'km', value: statsMap.distance.format(distance) },
            { label: stages.length > 1 ? 'étapes' : 'étape', value: `${stages.length}` },
          ]
        : [],
  });
}
