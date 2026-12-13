import type { TPeriod, TPeriodType } from '@repo/models';
import { match } from 'ts-pattern';

export function getPeriodBounds(period: TPeriod) {
  const start = new Date(period.startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(period.endDate);
  end.setHours(0, 0, 0, 0);
  end.setDate(end.getDate() + 1);

  return { start, end };
}

export function getInitialPeriod(periodType: Exclude<TPeriodType, 'allTime'>): TPeriod {
  const startDate = new Date();
  const endDate = new Date();

  match(periodType)
    .with('week', () => {
      const day = startDate.getDay();

      startDate.setDate(startDate.getDate() - day + (day == 0 ? -6 : 1));
      endDate.setDate(endDate.getDate() - day + (day == 0 ? 0 : 7));
    })
    .with('month', () => {
      startDate.setDate(1);
      endDate.setMonth(endDate.getMonth() + 1, 0);
    })
    .with('year', () => {
      startDate.setMonth(0, 1);
      endDate.setMonth(11, 31);
    })
    .exhaustive();

  startDate.setHours(12, 0, 0, 0);
  endDate.setHours(12, 0, 0, 0);

  return { type: periodType, startDate, endDate };
}

// A period in the URL: its type and its first day, the end follows
export function periodToSearchParams({ type, startDate }: TPeriod) {
  const day = (value: number) => `${value}`.padStart(2, '0');

  return {
    period: type,
    start: `${startDate.getFullYear()}-${day(startDate.getMonth() + 1)}-${day(startDate.getDate())}`,
  };
}

export function periodFromSearchParams(
  type: string | null,
  start: string | null,
  firstDate: Date,
): TPeriod {
  const endDate = new Date();
  endDate.setHours(12, 0, 0, 0);

  if (type === 'allTime') {
    const startDate = new Date(firstDate);
    startDate.setHours(12, 0, 0, 0);

    return { type, startDate, endDate };
  }

  const [, year, month, day] = start?.match(/^(\d{4})-(\d{2})-(\d{2})$/) ?? [];
  if ((type !== 'week' && type !== 'month' && type !== 'year') || !year)
    return getInitialPeriod('month');

  const startDate = new Date(Number(year), Number(month) - 1, Number(day), 12);
  endDate.setTime(startDate.getTime());

  match(type)
    .with('week', () => endDate.setDate(endDate.getDate() + 6))
    .with('month', () => endDate.setMonth(endDate.getMonth() + 1, 0))
    .with('year', () => endDate.setMonth(11, 31))
    .exhaustive();

  return { type, startDate, endDate };
}
