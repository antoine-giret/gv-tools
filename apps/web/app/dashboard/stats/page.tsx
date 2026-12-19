'use client';

import { ShareNetworkIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { useContext, useMemo, useState } from 'react';
import { match } from 'ts-pattern';

import { Button, PeriodSelector } from '../../components';
import { EmptyState } from '../../components/empty-state';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import { TStatsData, useStats } from '../../hooks/queries/use-stats';
import { getInitialPeriod } from '../../utils/period';

import { Days } from './days';
import { DaysCalendar } from './days-calendar';
import { Distance } from './distance';
import { ExportDialog } from './export-dialog';
import { GlobalStats } from './global-stats';
import { months, TStat, TValues } from './types';

function parseStats({
  currentPeriod,
  period,
  data,
}: {
  currentPeriod?: boolean;
  data: TStatsData;
  period: TPeriod;
}): TValues {
  const daysMap = (data.data ?? []).reduce<{
    [key: string]: { [key in Exclude<TStat, 'activeDays'>]: number };
  }>((res, { unit, count: dataJourneys, distance: dataDistance, duration: dataDuration }) => {
    res[unit] = {
      journeys: dataJourneys,
      distance: dataDistance,
      duration: dataDuration,
    };
    return res;
  }, {});

  let activeDays = 0;
  let activeDaysInARow = 0;
  let maxActiveDaysInARow = 0;
  let maxActiveDaysInARowStartIndex = 0;
  const distancesByYears: { [key: number]: number } = {};
  const distancesByMonth: { [key: number]: number } = {};
  const distancesByDays: { [key: number]: number } = {};
  const distancesByWeekDays: { [key: number]: number } = {};
  const distancesByMonthsSinceStart: number[] = [];
  const msInOneDay = 1000 * 60 * 60 * 24;
  const { startDate, endDate } = period;
  const currentDay = new Date(startDate);

  let daysCount = 0;
  while (currentDay.getTime() <= endDate.getTime()) {
    const key = currentDay.toISOString().replace(/T.*/, '');
    const dayDiff =
      currentDay.getTime() -
      startDate.getTime() +
      (startDate.getTimezoneOffset() - currentDay.getTimezoneOffset()) * 60 * 1000;
    const day = Math.floor(dayDiff / msInOneDay);

    if (daysMap?.[key] && daysMap[key].journeys) {
      const year = currentDay.getFullYear();
      const month = currentDay.getMonth();
      const weekDay = currentDay.getDay();
      const { distance } = daysMap[key];

      ++activeDays;
      ++activeDaysInARow;

      if (!distancesByYears[year]) distancesByYears[year] = distance;
      else distancesByYears[year] += distance;

      if (!distancesByMonth[month]) distancesByMonth[month] = distance;
      else distancesByMonth[month] += distance;

      distancesByDays[day] = distance;

      const monthSinceStart = (year - startDate.getFullYear()) * 12 + month - startDate.getMonth();
      distancesByMonthsSinceStart[monthSinceStart] =
        (distancesByMonthsSinceStart[monthSinceStart] || 0) + distance;

      if (!distancesByWeekDays[weekDay]) distancesByWeekDays[weekDay] = distance;
      else distancesByWeekDays[weekDay] += distance;
    } else activeDaysInARow = 0;

    if (activeDaysInARow > maxActiveDaysInARow) {
      maxActiveDaysInARow = activeDaysInARow;
      maxActiveDaysInARowStartIndex = day - activeDaysInARow + 1;
    }

    currentDay.setDate(currentDay.getDate() + 1);
    ++daysCount;
  }

  let currentActiveDaysInARow = 0;
  if (currentPeriod && period.type === 'year') {
    const today = new Date();
    const firstDayOfYear = new Date(today.getFullYear(), 0, 0);
    const diff = today.getTime() - firstDayOfYear.getTime();
    const todayDayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    let lastActiveDayOfYearInARow: number | null = null;
    let lastActiveDate: Date | null = null;
    if (distancesByDays[todayDayOfYear - 1]) {
      lastActiveDayOfYearInARow = todayDayOfYear - 1;
      lastActiveDate = new Date(today);
    } else if (distancesByDays[todayDayOfYear - 2]) {
      lastActiveDayOfYearInARow = todayDayOfYear - 2;
      lastActiveDate = new Date(yesterday);
    }

    if (lastActiveDate && lastActiveDayOfYearInARow !== null) {
      while (true) {
        ++currentActiveDaysInARow;
        --lastActiveDayOfYearInARow;

        if (!distancesByDays[lastActiveDayOfYearInARow]) break;
        lastActiveDate.setDate(lastActiveDate.getDate() - 1);
      }
    }
  }

  return {
    journeys: data.count,
    distance: data.distance,
    duration: data.duration,
    activeDays,
    maxActiveDaysInARow,
    maxActiveDaysInARowStartIndex,
    currentActiveDaysInARow,
    distancesByYears,
    distancesByMonth: months.map((key) => distancesByMonth[key] || 0),
    distancesByDays: new Array(daysCount).fill(null).map((_, index) => distancesByDays[index] || 0),
    distancesByMonthsSinceStart: new Array(
      (endDate.getFullYear() - startDate.getFullYear()) * 12 +
        endDate.getMonth() -
        startDate.getMonth() +
        1,
    )
      .fill(null)
      .map((_, index) => distancesByMonthsSinceStart[index] || 0),
    distancesByWeekDays,
  };
}

function getPrevPeriod(period: TPeriod, full?: boolean): TPeriod | null {
  if (period.type === 'allTime') return null;

  const startDate = new Date(period.startDate);
  const endDate = new Date(period.endDate);
  const today = new Date();
  const comparingWithCurrentYear = !full && period.startDate.getFullYear() === today.getFullYear();
  const comparingWithCurrentMonth =
    comparingWithCurrentYear && period.startDate.getMonth() === today.getMonth();

  return match(period.type)
    .with('week', () => {
      startDate.setDate(startDate.getDate() - 7);
      endDate.setDate(endDate.getDate() - 7);

      return { type: 'week', startDate, endDate } as const;
    })
    .with('month', () => {
      startDate.setFullYear(startDate.getFullYear() - 1, startDate.getMonth(), 1);
      if (comparingWithCurrentMonth)
        endDate.setFullYear(today.getFullYear() - 1, today.getMonth(), today.getDate());
      else endDate.setFullYear(endDate.getFullYear() - 1, startDate.getMonth() + 1, 0);

      return { type: 'month', startDate, endDate } as const;
    })
    .with('year', () => {
      startDate.setFullYear(startDate.getFullYear() - 1, 0, 1);
      if (comparingWithCurrentYear)
        endDate.setFullYear(
          today.getFullYear() - 1,
          today.getMonth(),
          today.getMonth() === 1 && today.getDate() === 29 ? 28 : today.getDate(),
        );
      else endDate.setFullYear(endDate.getFullYear() - 1, 11, 31);

      return { type: 'year', startDate, endDate } as const;
    })
    .exhaustive();
}

export default function StatsPage() {
  const [period, setPeriod] = useState(getInitialPeriod('month'));
  const prevPeriod = useMemo(() => getPrevPeriod(period), [period]);
  // Exports compare with the whole previous month or year, not cut at today's date.
  const fullPrevPeriod = useMemo(() => getPrevPeriod(period, true), [period]);
  const [exporting, setExporting] = useState(false);
  const { signedInUser } = useContext(UserContext);

  const { data, isError, refetch } = useStats({ user: signedInUser, period });
  const {
    data: prevData,
    isError: prevIsError,
    refetch: refetchPrevious,
  } = useStats({ user: signedInUser, period: prevPeriod });
  // Same query as above when the period is over, so only fetched again for the current one.
  const { data: fullPrevData } = useStats({ user: signedInUser, period: fullPrevPeriod });

  const values = useMemo<TValues | undefined>(() => {
    return data && parseStats({ currentPeriod: true, period, data });
  }, [period, data]);
  const prevValues = useMemo<TValues | null | undefined>(() => {
    if (!prevPeriod) return null;
    return prevData && parseStats({ period: prevPeriod, data: prevData });
  }, [prevPeriod, prevData]);
  const fullPrevValues = useMemo<TValues | null | undefined>(() => {
    if (!fullPrevPeriod) return null;
    return fullPrevData && parseStats({ period: fullPrevPeriod, data: fullPrevData });
  }, [fullPrevPeriod, fullPrevData]);
  const isEmpty = useMemo(() => values && values.distance === 0, [values]);

  return (
    <PrivatePage>
      <div className="flex flex-col items-stretch gap-12 @container">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-xl font-semibold text-muted">Mes statistiques</h1>
            {!isEmpty && (
              <Button
                disabled={!values || fullPrevValues === undefined}
                Icon={ShareNetworkIcon}
                label="Exporter"
                onClick={() => setExporting(true)}
                variant="outlined"
              />
            )}
          </div>
          <PeriodSelector period={period} setPeriod={setPeriod} />
        </div>
        {(isError || prevIsError) && (
          <div className="flex flex-col items-center gap-3 text-center" role="alert">
            <p>
              Impossible de charger toutes les statistiques. Vérifiez votre connexion et réessayez.
            </p>
            <Button
              label="Réessayer"
              onClick={() => {
                if (isError) void refetch();
                if (prevIsError) void refetchPrevious();
              }}
            />
          </div>
        )}
        {isEmpty ? (
          <EmptyState period={period} />
        ) : (
          <>
            <Distance period={period} prevValues={prevValues} values={values} />
            <GlobalStats prevValues={prevValues} values={values} />
            {period.type !== 'week' && (
              <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-12">
                {(period.type === 'year' || period.type === 'month') && (
                  <DaysCalendar period={period} values={values} />
                )}
                <Days values={values} />
              </div>
            )}
          </>
        )}
        {exporting && values && fullPrevValues !== undefined && (
          <ExportDialog
            fullPrevValues={fullPrevValues}
            onClose={() => setExporting(false)}
            period={period}
            values={values}
          />
        )}
      </div>
    </PrivatePage>
  );
}
