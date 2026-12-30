import { statsMap } from '../../../../dashboard/stats/types';
import { formatDays } from '../../../../dashboard/trips/format';
import { getSilhouettePath } from '../../../../utils/geometry';
import { findPublicTrace } from '../../../../utils/public-profile';
import { PREVIEW_SIZE, previewNotFound, renderPreview } from '../../../preview-image';

// Never kept from the build or a former visit: the trace may be private again
export const dynamic = 'force-dynamic';
export const alt = 'Trace à vélo : date, distance et tracé';
export const size = PREVIEW_SIZE;
export const contentType = 'image/png';

export default async function Image({
  params,
}: {
  params: Promise<{ traceId: string; userId: string }>;
}) {
  const { traceId, userId } = await params;
  const trace = await findPublicTrace(userId, traceId);
  if (!trace) return previewNotFound();

  const { day, distance, geometry, title } = trace;

  return renderPreview({
    path: getSilhouettePath([geometry]),
    subtitle: formatDays(day, day),
    title: title || 'Trace',
    stats: distance ? [{ label: 'km', value: statsMap.distance.format(distance) }] : [],
  });
}
