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

export function isCurrentPeriod(period: TPeriod) {
  const { start, end } = getPeriodBounds(period);
  const now = Date.now();

  return start.getTime() <= now && now < end.getTime();
}

// "du 7 au 13 déc. 2026", the month and the year of the first day only when they differ
export function formatWeek({ startDate, endDate }: TPeriod) {
  const sameYear = startDate.getFullYear() === endDate.getFullYear();
  const sameMonth = sameYear && startDate.getMonth() === endDate.getMonth();
  const start = new Intl.DateTimeFormat('fr', {
    day: 'numeric',
    month: sameMonth ? undefined : 'short',
    year: sameYear ? undefined : 'numeric',
  }).format(startDate);
  const end = new Intl.DateTimeFormat('fr', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(endDate);

  return `du ${start} au ${end}`;
}

// "7 – 13 déc." and "2026" apart, short enough for a phone
export function formatShortWeek({ startDate, endDate }: TPeriod) {
  const dayFormat = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short' });
  const start =
    startDate.getMonth() === endDate.getMonth() ? startDate.getDate() : dayFormat.format(startDate);
  const years = [...new Set([startDate.getFullYear(), endDate.getFullYear()])];

  return { days: `${start} – ${dayFormat.format(endDate)}`, year: years.join(' – ') };
}

function dayToSearchParam(date: Date) {
  const pad = (value: number) => `${value}`.padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function dayFromSearchParam(value: string | null) {
  const [, year, month, day] = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/) ?? [];

  return year ? new Date(Number(year), Number(month) - 1, Number(day), 12) : null;
}

// A period in the URL: its type and its first day, the end follows
export function periodToSearchParams({ type, startDate }: Pick<TPeriod, 'startDate' | 'type'>) {
  return { period: type, start: dayToSearchParam(startDate) };
}

// Only the period of a query string, empty without any
export function getPeriodQuery(searchParams: { get: (key: string) => string | null }) {
  const period = searchParams.get('period');
  const start = searchParams.get('start');

  return period && start ? `?${new URLSearchParams({ period, start })}` : '';
}

// The traces of a day within the period, or of a whole month or year
export function getTracesHref(period: TPeriod, unit: 'day' | 'month' | 'year', date: Date) {
  const params = new URLSearchParams(
    unit === 'day'
      ? { ...periodToSearchParams(period), day: dayToSearchParam(date) }
      : periodToSearchParams({ type: unit, startDate: date }),
  );

  return `/dashboard/traces?${params}`;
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

  const startDate = dayFromSearchParam(start);
  if ((type !== 'week' && type !== 'month' && type !== 'year') || !startDate)
    return getInitialPeriod('month');

  endDate.setTime(startDate.getTime());

  match(type)
    .with('week', () => endDate.setDate(endDate.getDate() + 6))
    .with('month', () => endDate.setMonth(endDate.getMonth() + 1, 0))
    .with('year', () => endDate.setMonth(11, 31))
    .exhaustive();

  return { type, startDate, endDate };
}
