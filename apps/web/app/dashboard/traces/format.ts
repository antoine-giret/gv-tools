import { TTraceItem, TTraceType } from '../../hooks/queries/use-traces-list';
import { statsMap } from '../stats/types';

// 'other' also covers the traces without a type
export const traceTypesLabels: { [key in TTraceType]: string } = {
  daily: 'Quotidien',
  commute: 'Domicile-travail',
  leisure: 'Loisir',
  other: 'Autre',
};

const dateTimeFormat = new Intl.DateTimeFormat('fr', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hourCycle: 'h23',
});

// "Dim. 13 déc. à 18h04", the year only outside the current one
function formatDateTime(date: Date) {
  const parts = Object.fromEntries(
    dateTimeFormat.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  const weekday = parts.weekday.charAt(0).toUpperCase() + parts.weekday.slice(1);
  const year = date.getFullYear() === new Date().getFullYear() ? '' : ` ${parts.year}`;

  return `${weekday} ${parts.day} ${parts.month}${year} à ${parts.hour}h${parts.minute}`;
}

export function formatTraceDetails({ startedAt, distance, duration }: TTraceItem) {
  const minutes = duration ? Math.round(duration / 60) : null;

  return [
    startedAt ? formatDateTime(new Date(startedAt)) : null,
    distance ? `${statsMap.distance.format(distance)} km` : null,
    minutes === null
      ? null
      : minutes < 60
        ? `${minutes} min`
        : `${Math.floor(minutes / 60)} h ${`${minutes % 60}`.padStart(2, '0')}`,
  ]
    .filter(Boolean)
    .join(' · ');
}
