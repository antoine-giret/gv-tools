import type { TTraceItem } from '../hooks/queries/use-traces-list';

import { isDay, isId } from './commutes';

// Readable on the light and dark basemaps (contrast of 3:1 at least), and told apart
export const TRIP_COLORS = [
  { value: '#2563eb', label: 'Bleu' },
  { value: '#ea580c', label: 'Orange' },
  { value: '#15803d', label: 'Vert' },
  { value: '#c026d3', label: 'Fuchsia' },
  { value: '#0891b2', label: 'Turquoise' },
  { value: '#c81e3a', label: 'Rouge' },
  { value: '#7c5cf0', label: 'Violet' },
  { value: '#8a7000', label: 'Ocre' },
];

export const NAME_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 2000;
const TRACES_MAX = 100;

export type TTripInput = {
  title: string;
  color: string;
  description: string;
  // Unchanged when missing: not sent by the pages opened before it existed
  isPublic?: boolean;
};

// What is typed for a stage without traces. Days are YYYY-MM-DD, the distance in meters
type TStageFigures = {
  startDate: string | null;
  endDate: string | null;
  distance: number | null;
};

type TStageTexts = { departure: string; arrival: string; description: string };

export type TStageInput = TStageTexts & TStageFigures & { traceIds: number[] };

export type TStage = TStageTexts & TStageFigures & { id: number; traces: TTraceItem[] };

export type TTrip = Required<TTripInput> & { id: number; publicId: string; stages: TStage[] };

type TSummaryStage = TStageFigures & {
  traces: Pick<TTraceItem, 'distance' | 'endedAt' | 'startedAt'>[];
};

const parseText = (value: unknown, max: number) =>
  typeof value === 'string' && value.trim().length <= max ? value.trim() : null;

export function parseTrip(body: unknown): TTripInput | null {
  const { title, color, description, isPublic } = (body ?? {}) as Record<string, unknown>;
  const parsedTitle = parseText(title, NAME_MAX_LENGTH);
  const parsedDescription = parseText(description, DESCRIPTION_MAX_LENGTH);

  if (!parsedTitle || parsedDescription === null) return null;
  if (!TRIP_COLORS.some(({ value }) => value === color)) return null;
  if (isPublic !== undefined && typeof isPublic !== 'boolean') return null;

  return { title: parsedTitle, color: color as string, description: parsedDescription, isPublic };
}

export const parseIds = (value: unknown, max: number): number[] | null =>
  Array.isArray(value) &&
  value.length <= max &&
  value.every(isId) &&
  new Set(value).size === value.length
    ? value
    : null;

const isDistance = (value: unknown): value is number =>
  typeof value === 'number' && value > 0 && value <= 10_000_000;

export function parseStage(body: unknown): TStageInput | null {
  const { startDate, endDate, distance, ...rest } = (body ?? {}) as Record<string, unknown>;
  const departure = parseText(rest.departure, NAME_MAX_LENGTH);
  const arrival = parseText(rest.arrival, NAME_MAX_LENGTH);
  const description = parseText(rest.description, DESCRIPTION_MAX_LENGTH);
  const traceIds = parseIds(rest.traceIds, TRACES_MAX);

  if (!departure || !arrival || description === null || !traceIds) return null;
  const texts = { departure, arrival, description, traceIds };

  // The traces are the only source once there are some
  if (traceIds.length > 0) return { ...texts, startDate: null, endDate: null, distance: null };

  if (startDate !== null && !isDay(startDate)) return null;
  if (endDate !== null && (!isDay(endDate) || !startDate || endDate < startDate)) return null;
  if (distance !== null && !isDistance(distance)) return null;

  return { ...texts, startDate, endDate: endDate ?? startDate, distance };
}

// The local day, as YYYY-MM-DD
const toLocalDay = (date: string, timeZone?: string) =>
  new Date(date).toLocaleDateString('sv', { timeZone });

function getStageFigures(
  { traces, startDate, endDate, distance }: TSummaryStage,
  timeZone?: string,
) {
  if (traces.length === 0) return { days: [startDate, endDate], distance: distance ?? 0 };

  return {
    days: traces.flatMap(({ startedAt, endedAt }) =>
      [startedAt, endedAt].map((date) => date && toLocalDay(date, timeZone)),
    ),
    distance: traces.reduce((total, trace) => total + (trace.distance ?? 0), 0),
  };
}

// The first and last days and the distance of one or several stages. The time zone is needed on the
// server, which is not in the one of the user
export function getSummary(stages: TSummaryStage[], timeZone?: string) {
  const figures = stages.map((stage) => getStageFigures(stage, timeZone));
  const days = figures
    .flatMap(({ days }) => days)
    .filter((day) => !!day)
    .sort() as string[];

  return {
    startDate: days[0] ?? null,
    endDate: days.at(-1) ?? null,
    distance: figures.reduce((total, { distance }) => total + distance, 0),
  };
}

// Latest first, after the ones without a date: they are being filled in
export function sortTrips<T extends { id: number; stages: TSummaryStage[] }>(trips: T[]) {
  return trips
    .map((trip) => ({ trip, startDate: getSummary(trip.stages).startDate ?? '9999' }))
    .sort((a, b) => b.startDate.localeCompare(a.startDate) || b.trip.id - a.trip.id)
    .map(({ trip }) => trip);
}

// Before the first later trace, so that the order set by hand is kept
export function insertTrace(traces: TTraceItem[], trace: TTraceItem) {
  const time = ({ startedAt }: TTraceItem) => (startedAt ? Date.parse(startedAt) : Infinity);
  const index = traces.findIndex((other) => time(other) > time(trace));

  return index < 0 ? [...traces, trace] : traces.toSpliced(index, 0, trace);
}

export function moveItem<T>(items: T[], index: number, offset: -1 | 1) {
  return items.toSpliced(index, 1).toSpliced(index + offset, 0, items[index] as T);
}
