import { useMemo } from 'react';

import { Skeleton } from '../../components';

import { statsMap, TValues, weekDays, weekDaysMap } from './types';

const { format: formatDistance } = statsMap.distance;

export function Days({ values }: { values: TValues | undefined }) {
  const bestWeekDayIndex = useMemo(() => {
    let bestWeekDayIndex = 0;
    let bestWeekDayDistance = 0;
    if (values) {
      weekDays.forEach((index) => {
        const distance = values.distancesByWeekDays[index];
        if (distance > bestWeekDayDistance) {
          bestWeekDayIndex = index;
          bestWeekDayDistance = distance;
        }
      });
    }

    return bestWeekDayIndex;
  }, [values]);
  const bestWeekDayDistance = useMemo(
    () => values?.distancesByWeekDays[bestWeekDayIndex],
    [values, bestWeekDayIndex],
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-semibold leading-tight">
          Selon le jour de la semaine
        </h2>
        {bestWeekDayDistance === undefined ? (
          <Skeleton size="sm" variant="text" width="w-[200px]" />
        ) : (
          bestWeekDayDistance && (
            <p className="text-muted">
              Jour le plus roulé : le {weekDaysMap[bestWeekDayIndex].label}, avec{' '}
              <span className="font-semibold text-foreground">
                {formatDistance(bestWeekDayDistance)} km
              </span>
            </p>
          )
        )}
      </div>
      <div className="flex flex-col gap-2.5">
        {weekDays.map((index) => {
          const { label } = weekDaysMap[index];
          const isBestWeekDay = index === bestWeekDayIndex;
          const value = values ? values.distancesByWeekDays[index] || 0 : undefined;
          const percentage =
            value !== undefined && bestWeekDayDistance
              ? (value / bestWeekDayDistance) * 100
              : undefined;

          return (
            <div className="grid grid-cols-[6rem_1fr_5rem] items-center gap-3" key={index}>
              <span className="capitalize">{label}</span>
              <span className="h-5 overflow-hidden rounded-sm bg-subtle">
                {percentage !== undefined ? (
                  <span
                    className={`block h-full ${isBestWeekDay ? 'bg-accent' : 'bg-accent-fill'}`}
                    style={{ width: `${percentage}%` }}
                  />
                ) : (
                  <span className="block h-full w-1/2 animate-pulse bg-line" />
                )}
              </span>
              <span className="text-right font-semibold">
                {value !== undefined ? `${formatDistance(value)} km` : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
