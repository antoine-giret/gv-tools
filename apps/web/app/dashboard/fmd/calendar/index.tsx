import { TCommuteToWork, TCommuteToWorkOccurencesMap, TPeriod } from '@repo/models';
import { useMemo, useState } from 'react';

import { getWeekdays, TFmdConfig } from '../../../utils/fmd';
import { weekDays, weekDaysMap } from '../../stats/types';

import { Day, isValidated, statusStyles, TCommuteStatus, TDirection } from './day';
import { AddOccurrenceDialog, OccurrencesDialog } from './occurrences-dialog';

const legend: Array<{ status: TCommuteStatus; label: string }> = [
  { status: 'validated', label: 'Validé' },
  { status: 'manual', label: 'Ajouté manuellement' },
  { status: 'candidate', label: 'À valider' },
  { status: 'missing', label: 'Non détecté' },
];

export function Calendar({
  period,
  configs,
  commutesToWork,
  commuteToWorkOccurrencesMap,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
  commuteToWorkOccurrencesMap: TCommuteToWorkOccurencesMap | undefined;
  configs: TFmdConfig[] | undefined;
  period: TPeriod;
}) {
  const [selected, setSelected] = useState<{
    date: Date;
    direction: TDirection;
    key: string;
    status: TCommuteStatus;
  }>();
  const validated = selected?.status === 'validated' || selected?.status === 'manual';
  // Read from the map so the list follows the refetch after a change: the dialog closes
  // once its last occurrence is deleted or added
  const selectedOccurrences = selected
    ? commuteToWorkOccurrencesMap?.[selected.key]?.[selected.direction].filter(
        (occurrence) => isValidated(occurrence) === validated,
      )
    : undefined;
  // Noon, like the period days, so the key is the local date
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const todayKey = today.toISOString().split('T')[0];

  const prevMonthDays = useMemo(() => {
    const firstDay = period.startDate.getDay();

    return new Array(firstDay === 0 ? 6 : firstDay - 1)
      .fill(null)
      .map((_, index) => {
        const date = new Date(period.startDate);
        date.setDate(date.getDate() - index - 1);
        const key = date.toISOString().split('T')[0];

        return { key, date };
      })
      .reverse();
  }, [period]);
  const days = useMemo(() => {
    const days: Array<{ date: Date; key: string }> = [];
    const { startDate, endDate } = period;
    const currentDay = new Date(startDate);

    while (currentDay.getTime() <= endDate.getTime()) {
      const key = currentDay.toISOString().split('T')[0];
      days.push({ key, date: new Date(currentDay) });
      currentDay.setDate(currentDay.getDate() + 1);
    }

    return days;
  }, [period]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-7 gap-x-1.5 gap-y-3">
        {weekDays.map((index) => (
          <span className="text-center text-sm text-muted capitalize" key={index}>
            {weekDaysMap[index].shortLabel}
          </span>
        ))}
        {prevMonthDays.map(({ key }) => (
          <div key={key} />
        ))}
        {days.map((day) => (
          <Day
            canAdd={day.key <= todayKey && !!commutesToWork?.length}
            commuteToWorkOccurrencesMap={
              commuteToWorkOccurrencesMap
                ? commuteToWorkOccurrencesMap[day.key] || { homeToWork: [], workToHome: [] }
                : undefined
            }
            day={day}
            key={day.key}
            onSelect={(direction, status) => setSelected({ ...day, direction, status })}
            workDay={getWeekdays(configs, day.key).includes(day.date.getDay())}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
        <span>Pour chaque jour applicable, l'aller puis le retour :</span>
        {legend.map(({ status, label }) => {
          const { className, Icon } = statusStyles[status];

          return (
            <span className="flex items-center gap-2" key={status}>
              <span
                aria-hidden="true"
                className={`flex size-5 items-center justify-center rounded-sm text-xs font-semibold ${className}`}
              >
                {Icon ? <Icon className="size-3" /> : '?'}
              </span>
              {label}
            </span>
          );
        })}
      </div>
      {selected?.status === 'missing' && commutesToWork && (
        <AddOccurrenceDialog
          commutesToWork={commutesToWork}
          date={selected.date}
          dateKey={selected.key}
          direction={selected.direction}
          onClose={() => setSelected(undefined)}
        />
      )}
      {selected &&
        selected.status !== 'missing' &&
        selectedOccurrences &&
        selectedOccurrences.length > 0 && (
          <OccurrencesDialog
            commutesToWork={commutesToWork}
            date={selected.date}
            direction={selected.direction}
            occurrences={selectedOccurrences}
            onClose={() => setSelected(undefined)}
          />
        )}
    </div>
  );
}
