import { StatCard } from '../../components/stat-card';
import { formatNumber } from '../../utils/stats';
import { statsMap } from '../stats/types';

import { formatDuration } from './format';

export function TraceStats({
  trace: { distance, duration },
}: {
  trace: { distance: number | null; duration: number | null };
}) {
  const stats = [
    distance ? { label: 'km', value: statsMap.distance.format(distance) } : null,
    duration ? { label: 'Durée', value: formatDuration(duration) } : null,
    distance && duration
      ? { label: 'km/h', value: formatNumber(Math.round((distance / duration) * 36) / 10) }
      : null,
  ].filter((stat) => stat !== null);

  if (stats.length === 0) return null;

  return (
    <div className="grid grid-cols-3 gap-x-6">
      {stats.map(({ label, value }) => (
        <StatCard key={label} label={label} value={value} />
      ))}
    </div>
  );
}
