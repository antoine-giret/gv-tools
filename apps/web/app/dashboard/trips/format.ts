import { fromDayKey } from '../../utils/fmd';
import { statsMap } from '../stats/types';

const longDate = new Intl.DateTimeFormat('fr', { dateStyle: 'long' });

export function formatDays(startDate: string | null, endDate: string | null) {
  if (!startDate || !endDate) return null;

  return longDate.formatRange(fromDayKey(startDate), fromDayKey(endDate));
}

// "12–18 juillet 2026 · 412,5 km", with what is known only
export function formatSummary({
  startDate,
  endDate,
  distance,
}: {
  distance: number;
  endDate: string | null;
  startDate: string | null;
}) {
  return [
    formatDays(startDate, endDate),
    distance ? `${statsMap.distance.format(distance)} km` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
