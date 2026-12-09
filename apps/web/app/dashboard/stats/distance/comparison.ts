import { TPeriod } from '@repo/models';
import { match } from 'ts-pattern';

import { statsMap } from '../types';

const { format: formatDistance } = statsMap.distance;

// Mirrors how the page builds the previous period: same month or year one year earlier, cut at today's date for the current one.
// Exports compare with the whole previous period and only show a gain.
export function getComparison(
  period: TPeriod,
  distance: number,
  prevDistance: number | undefined,
  exported?: boolean,
) {
  if (period.type === 'allTime') return 'parcourus depuis le début.';
  if (prevDistance === undefined) return 'parcourus.';

  const year = period.startDate.getFullYear();
  const isCurrent = period.endDate.getTime() > Date.now();
  const reference = match(period.type)
    .with('week', () => 'que la semaine précédente')
    .with(
      'month',
      () =>
        `qu'en ${new Intl.DateTimeFormat('fr', { month: 'long' }).format(period.startDate)} ${year - 1}`,
    )
    .with('year', () => `qu'en ${year - 1}`)
    .exhaustive();
  const suffix = isCurrent && !exported && period.type !== 'week' ? ' à la même date' : '';
  const diff = distance - prevDistance;
  const formattedDiff = formatDistance(Math.abs(diff));

  if (exported && (diff < 0 || formattedDiff === '0')) return 'parcourus.';

  if (formattedDiff === '0') return `parcourus, autant ${reference}${suffix}.`;

  return `parcourus, soit ${formattedDiff} km de ${diff > 0 ? 'plus' : 'moins'} ${reference}${suffix}.`;
}
