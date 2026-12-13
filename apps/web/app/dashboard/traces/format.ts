import { TTraceItem, TTraceType } from '../../hooks/queries/use-traces-list';
import { statsMap } from '../stats/types';

// 'other' also covers the traces without a type
export const traceTypesLabels: { [key in TTraceType]: string } = {
  commute: 'Domicile-travail',
  leisure: 'Loisir',
  work: 'Professionnel',
  other: 'Autre',
};

const dateTimeFormat = new Intl.DateTimeFormat('fr', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatTraceDetails({ startedAt, distance, duration }: TTraceItem) {
  const minutes = duration ? Math.round(duration / 60) : null;

  return [
    startedAt ? dateTimeFormat.format(new Date(startedAt)) : null,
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
