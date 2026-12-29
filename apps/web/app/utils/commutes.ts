export type TAddressInput = {
  // Kept, and renamed for every commute that uses it, unless the point is another one
  id: number | null;
  title: string;
  // [lng, lat]
  point: [number, number];
};

export type TCommuteSave = {
  home: TAddressInput;
  work: TAddressInput;
  homeToWorkDistance: number;
  workToHomeDistance: number;
  // First day of a new commute, or of the one replacing a commute whose address moved
  startDate: string | null;
};

export const TITLE_MAX_LENGTH = 200;

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object';

const isWithin = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Math.abs(value) <= max;

export const isId = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0 && (value as number) < 2 ** 31;

// A real day formatted as YYYY-MM-DD
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// The local day: noon avoids switching day with the time zone
export function getToday() {
  const now = new Date();
  now.setHours(12, 0, 0, 0);

  return now.toISOString().slice(0, 10);
}

const isDistance = (value: unknown): value is number => isWithin(value, 1_000_000) && value > 0;

export const parsePoint = (point: unknown): [number, number] | null =>
  Array.isArray(point) && isWithin(point[0], 180) && isWithin(point[1], 90)
    ? [point[0], point[1]]
    : null;

function parseAddress(value: unknown): TAddressInput | null {
  if (!isObject(value)) return null;
  const { id, title } = value;
  const point = parsePoint(value.point);

  if (id !== null && !isId(id)) return null;
  if (typeof title !== 'string' || !title.trim() || title.length > TITLE_MAX_LENGTH) return null;
  if (!point) return null;

  return { id, title: title.trim(), point };
}

export function parseCommute(body: unknown): TCommuteSave | null {
  if (!isObject(body)) return null;
  const { homeToWorkDistance, workToHomeDistance, startDate } = body;
  const home = parseAddress(body.home);
  const work = parseAddress(body.work);

  if (!home || !work) return null;
  if (!isDistance(homeToWorkDistance) || !isDistance(workToHomeDistance)) return null;
  if (startDate !== null && !isDay(startDate)) return null;

  return { home, work, homeToWorkDistance, workToHomeDistance, startDate };
}
