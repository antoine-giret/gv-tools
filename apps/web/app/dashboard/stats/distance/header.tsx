import { TPeriod } from '@repo/models';
import { useMemo } from 'react';

import { Skeleton } from '../../../components';
import { statsMap, TValues, weekDays, weekDaysMap } from '../types';

const { format: formatDistance } = statsMap.distance;

type THeader = {
  period: TPeriod;
  values: TValues | undefined;
  exported?: boolean;
};

function Header({
  exported,
  marker,
  title,
  bestValue,
  averageValue,
}: {
  exported?: boolean;
  marker?: boolean;
  title: string;
  bestValue: { distance: string; label: string } | null | undefined;
  averageValue: { distance: string; label: string } | null | undefined;
}) {
  return (
    <div className={`flex flex-col ${exported ? 'gap-[16px] text-[36px]' : 'gap-1'}`}>
      <h2
        className={`font-display font-semibold ${exported ? 'text-[56px] leading-none' : 'text-2xl leading-tight'}`}
      >
        {title}
      </h2>
      {bestValue === undefined ? (
        <Skeleton size="sm" variant="text" width="w-[200px]" />
      ) : (
        bestValue && (
          <p className={`flex items-center ${exported ? 'gap-[16px]' : 'gap-2'}`}>
            {marker && (
              <span
                aria-hidden="true"
                className={`shrink-0 rounded-full border-foreground bg-record ${exported ? 'size-[32px] border-[5px]' : 'size-3.5 border-2'}`}
              />
            )}
            <span>
              <span className="font-semibold">{bestValue.distance}</span> {bestValue.label}
            </span>
          </p>
        )
      )}
      {averageValue === undefined ? (
        <Skeleton size="sm" variant="text" width="w-[200px]" />
      ) : (
        averageValue && (
          <p className="text-muted">
            En moyenne {averageValue.distance} {averageValue.label}
          </p>
        )
      )}
    </div>
  );
}

function AllTimeHeader({ period, values, exported }: THeader) {
  const firstYear = useMemo(() => period.startDate.getFullYear(), [period]);
  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return new Array(currentYear - firstYear + 1).fill(null).map((_, index) => firstYear + index);
  }, [firstYear, period]);
  const bestYear = useMemo(() => {
    if (!values) return undefined;

    let _bestYear = firstYear;
    let bestYearDistance = 0;
    years.forEach((year) => {
      const distance = values.distancesByYears[year];
      if (distance > bestYearDistance) {
        _bestYear = year;
        bestYearDistance = distance;
      }
    });

    const distance = values.distancesByYears[_bestYear];
    if (!distance) return null;

    return {
      label: `en ${_bestYear}`,
      distance: `${formatDistance(distance)} km`,
    };
  }, [firstYear, years, values]);
  const averageYear = useMemo(() => {
    if (!values) return undefined;

    return {
      label: 'par an',
      distance: `${formatDistance(values.distance / years.length)} km`,
    };
  }, [period, values]);

  return (
    <Header
      averageValue={averageYear}
      bestValue={bestYear}
      exported={exported}
      title="Distance parcourue depuis le début"
    />
  );
}

function DayHeader({ period, values, exported }: THeader) {
  const bestDay = useMemo(() => {
    if (!values) return undefined;

    const bestDayIndex = values.distancesByDays.reduce(
      (best, distance, index) => (distance > values.distancesByDays[best] ? index : best),
      0,
    );
    const distance = values.distancesByDays[bestDayIndex];
    if (!distance) return null;

    const day = new Date(period.startDate);
    day.setDate(day.getDate() + bestDayIndex);

    return {
      label: `le ${new Intl.DateTimeFormat('fr', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(day)}`,
      distance: `${formatDistance(distance)} km`,
    };
  }, [period, values]);
  const averageDay = useMemo(() => {
    if (!values) return undefined;

    const today = new Date();
    const elapsedDays =
      period.endDate.getTime() > today.getTime()
        ? Math.floor((today.getTime() - period.startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
        : values.distancesByDays.length;

    return {
      label: 'par jour',
      distance: `${formatDistance(values.distance / elapsedDays)} km`,
    };
  }, [period, values]);

  return (
    <Header
      marker
      averageValue={averageDay}
      bestValue={bestDay}
      exported={exported}
      title="Distance parcourue par jour"
    />
  );
}

function MonthHeader({ period, values, exported }: THeader) {
  const bestMonth = useMemo(() => {
    if (!values) return undefined;

    const bestMonthIndex = values.distancesByMonth.reduce(
      (best, distance, index) => (distance > values.distancesByMonth[best] ? index : best),
      0,
    );
    const distance = values.distancesByMonth[bestMonthIndex];
    if (!distance) return null;

    return {
      label: `en ${new Intl.DateTimeFormat('fr', { month: 'long' }).format(
        new Date(period.startDate.getFullYear(), bestMonthIndex, 1),
      )}`,
      distance: `${formatDistance(distance)} km`,
    };
  }, [period, values]);
  const averageMonth = useMemo(() => {
    if (!values) return undefined;

    const today = new Date();
    const elapsedMonths = period.endDate.getTime() > today.getTime() ? today.getMonth() + 1 : 12;

    return {
      label: 'par mois',
      distance: `${formatDistance(values.distance / elapsedMonths)} km`,
    };
  }, [period, values]);

  return (
    <Header
      marker
      averageValue={averageMonth}
      bestValue={bestMonth}
      exported={exported}
      title="Distance parcourue par mois"
    />
  );
}

function WeekHeader({ period, values, exported }: THeader) {
  const bestWeekDay = useMemo(() => {
    if (!values) return undefined;

    let bestWeekDayIndex = 0;
    let bestWeekDayDistance = 0;
    weekDays.forEach((index) => {
      const distance = values.distancesByWeekDays[index];
      if (distance > bestWeekDayDistance) {
        bestWeekDayIndex = index;
        bestWeekDayDistance = distance;
      }
    });

    const distance = values.distancesByWeekDays[bestWeekDayIndex];
    if (!distance) return null;

    return {
      label: `le ${weekDaysMap[bestWeekDayIndex].label}`,
      distance: `${formatDistance(distance)} km`,
    };
  }, [period, values]);
  const averageWeekDay = useMemo(() => {
    if (!values) return undefined;

    const today = new Date();
    const todayWeekDay = today.getDay() === 0 ? 7 : today.getDay();
    const isCurrentWeek =
      period.startDate.getTime() < today.getTime() && today.getTime() < period.endDate.getTime();

    return {
      label: 'par jour',
      distance: `${formatDistance(values.distance / (isCurrentWeek ? todayWeekDay : 7))} km`,
    };
  }, [period, values]);

  return (
    <Header
      marker
      averageValue={averageWeekDay}
      bestValue={bestWeekDay}
      exported={exported}
      title="Distance parcourue par jour"
    />
  );
}

export function DistanceHeader(props: THeader) {
  if (props.period.type === 'year') return <MonthHeader {...props} />;
  if (props.period.type === 'month') return <DayHeader {...props} />;
  if (props.period.type === 'allTime') return <AllTimeHeader {...props} />;

  return <WeekHeader {...props} />;
}
