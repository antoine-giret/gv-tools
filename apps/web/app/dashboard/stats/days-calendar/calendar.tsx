import { TPeriod } from '@repo/models';
import { type KeyboardEvent, useMemo } from 'react';

import { Tooltip } from '../../../components';
import { Selection, useSelection } from '../selection';
import { statsMap, TValues, weekDaysMap } from '../types';

const {
  distance: { format: formatDistance },
} = statsMap;

// Distances are in meters: no trip, then under 10, 20, 30 km, then 30 km and more. More km reads as more contrast with the background, so the dark scale runs the other way.
export const distanceShades = [
  'bg-subtle text-muted',
  'bg-emerald-200 text-[#1e2622] dark:bg-emerald-800 dark:text-white',
  'bg-emerald-400 text-[#1e2622] dark:bg-emerald-600 dark:text-black',
  'bg-emerald-600 text-black dark:bg-emerald-400 dark:text-[#1e2622]',
  'bg-emerald-900 text-white dark:bg-emerald-200 dark:text-[#1e2622]',
];

// The same steps on the green of the exports: days without a trip darker than the background
export const exportedDistanceShades = [
  'bg-black/20 text-muted',
  'bg-white/40 text-[#1e2622]',
  'bg-white/65 text-[#1e2622]',
  'bg-white/85 text-[#1e2622]',
  'bg-white text-[#1e2622]',
];

function getShade(distance: number) {
  if (!distance) return 0;
  if (distance < 10_000) return 1;
  if (distance < 20_000) return 2;
  if (distance < 30_000) return 3;
  return 4;
}

export function Calendar({
  exported,
  period,
  values,
}: {
  exported?: boolean;
  period: TPeriod;
  values: TValues | undefined;
}) {
  const isMonth = period.type === 'month';
  // Three weeks per row on the year image: bigger days than four
  const columns = isMonth ? 7 : exported ? 21 : 28;
  const headers = useMemo(() => {
    return new Array(columns)
      .fill(null)
      .map((_, index) => ({ key: index, label: weekDaysMap[(index + 1) % 7].firstLetter }));
  }, [columns]);
  const fakeDays = useMemo(() => {
    const firstDay = period.startDate.getDay();

    return new Array(firstDay === 0 ? 6 : firstDay - 1).fill(null);
  }, [period]);
  const days = useMemo(() => {
    const result = [];
    const day = new Date(period.startDate);
    for (let index = 0; day.getTime() <= period.endDate.getTime(); ++index) {
      result.push({
        index,
        day: new Date(day),
        label: new Intl.DateTimeFormat('fr', {
          weekday: 'short',
          day: 'numeric',
          month: 'long',
        }).format(day),
      });
      day.setDate(day.getDate() + 1);
    }

    return result;
  }, [period]);
  const recordIndex = useMemo(() => {
    // the image only shows the streak: no longest ride
    if (!values || exported) return -1;
    const best = values.distancesByDays.reduce(
      (best, distance, index) => (distance > values.distancesByDays[best] ? index : best),
      0,
    );

    return values.distancesByDays[best] ? best : -1;
  }, [values, exported]);

  const [selectedIndex, select] = useSelection(period);
  const Cell = exported ? 'div' : 'button';

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
    if (!step) return;

    event.preventDefault();
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    buttons[buttons.findIndex((button) => button === event.target) + step]?.focus();
  }

  const calendar = (
    <div
      className={`w-full grid ${isMonth ? 'grid-cols-7' : exported ? 'grid-cols-21' : 'grid-cols-28'} ${exported ? (isMonth ? 'gap-[12px]' : 'gap-[8px]') : `gap-1 ${isMonth ? 'max-w-md' : ''}`}`}
      onKeyDown={exported ? undefined : moveFocus}
    >
      {headers.map(({ key, label }) => (
        <div className="flex justify-center" key={key}>
          <span className={`text-muted ${exported ? 'text-[28px]' : 'text-xs'}`}>{label}</span>
        </div>
      ))}
      {fakeDays.map((_, index) => (
        <div key={index} />
      ))}
      {days.map(({ index, day, label }) => {
        if (!values)
          return <div className="animate-pulse aspect-square rounded-sm bg-line" key={index} />;

        const distance = values.distancesByDays[index] || 0;

        return (
          <Tooltip
            key={index}
            label={
              exported ? (
                ''
              ) : (
                <>
                  {label}
                  <br />
                  {distance > 0 ? `${formatDistance(distance)} km` : 'Pas de trajet'}
                </>
              )
            }
            position="bottom"
          >
            <Cell
              {...(!exported && {
                'aria-label': `${label}, ${distance > 0 ? `${formatDistance(distance)} km` : 'pas de trajet'}`,
                'aria-pressed': index === selectedIndex,
                onClick: () => select(index),
                // A single stop for the keyboard, then the arrows
                tabIndex: index === (selectedIndex ?? 0) ? 0 : -1,
                type: 'button' as const,
              })}
              className={`aspect-square flex items-center justify-center ${exported ? 'rounded-[8px] text-[40px] font-semibold' : 'rounded-sm text-xs'} ${(exported ? exportedDistanceShades : distanceShades)[getShade(distance)]} ${index === recordIndex ? 'ring-3 ring-inset ring-record' : ''} ${exported ? '' : `w-full cursor-pointer outline-offset-1 focus-visible:outline-2 ${index === selectedIndex ? 'outline-2 outline-foreground' : 'outline-accent'}`}`}
            >
              {isMonth && day.getDate()}
            </Cell>
          </Tooltip>
        );
      })}
    </div>
  );
  if (exported) return calendar;

  const selectedDay = selectedIndex === null ? undefined : days[selectedIndex];

  return (
    <div className="flex flex-col gap-3">
      {calendar}
      <Selection
        period={period}
        selected={
          selectedDay && values
            ? {
                date: selectedDay.day,
                distance: values.distancesByDays[selectedDay.index] || 0,
                label: selectedDay.label,
              }
            : null
        }
        unit="day"
      />
    </div>
  );
}
