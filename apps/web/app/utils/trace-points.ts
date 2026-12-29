import { greatCircleDistance, UNITS } from 'h3-js';

// Longitude, latitude, elevation in meters, epoch in milliseconds: as recorded, before any
// cleaning. A value the device did not record is null
export type TTracePoint = [number | null, number | null, number | null, number | null];

type TCleanPoint = { lng: number; lat: number; time: number; segment: number };

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_SPEED_MPS = 100 / 3.6;
// Bounds the work on a trace made of wrong points only
const MAX_CHAINS = 10;
const PAUSE_SPEED_MPS = 2 / 3.6;
const PAUSE_WINDOW_MS = 10_000;

const getDistance = (a: TCleanPoint, b: TCleanPoint) =>
  greatCircleDistance([a.lat, a.lng], [b.lat, b.lng], UNITS.m);

const isReachable = (from: TCleanPoint, to: TCleanPoint) =>
  to.time > from.time && getDistance(from, to) <= (MAX_SPEED_MPS * (to.time - from.time)) / 1000;

// Drops the points without a valid position and time, then keeps the longest chain of points
// that can be reached from one another: any point may be a wrong one, even the first
function cleanPoints(segments: TTracePoint[][]) {
  const maxTime = Date.now() + DAY_MS;
  const points: TCleanPoint[] = segments.flatMap((segment, index) =>
    segment.flatMap(([lng, lat, , time]) =>
      lng !== null &&
      lat !== null &&
      time !== null &&
      Math.abs(lng) <= 180 &&
      Math.abs(lat) <= 90 &&
      time > 0 &&
      time <= maxTime
        ? [{ lng, lat, time, segment: index }]
        : [],
    ),
  );

  const chains: TCleanPoint[][] = [];
  const longest = (candidates: TCleanPoint[][]) =>
    candidates.reduce((a, b) => (b.length > a.length ? b : a), candidates[0] ?? []);
  for (const point of points) {
    const reachable = chains.filter((chain) => isReachable(chain.at(-1)!, point));
    if (reachable.length) {
      longest(reachable).push(point);
      continue;
    }
    if (chains.length === MAX_CHAINS) {
      const shortest = chains.reduce((a, b) => (b.length < a.length ? b : a));
      chains.splice(chains.indexOf(shortest), 1);
    }
    chains.push([point]);
  }

  return longest(chains);
}

// Where the ride was at a time, null out of it
export function getPositionAt(segments: TTracePoint[][], time: number): [number, number] | null {
  const points = cleanPoints(segments);
  if (!points.length || time < points[0]!.time || time > points.at(-1)!.time) return null;

  const { lng, lat } = points.reduce((a, b) =>
    Math.abs(b.time - time) < Math.abs(a.time - time) ? b : a,
  );

  return [lng, lat];
}

// Without the pauses nor the gaps between two segments. A pause is measured over a few seconds:
// the GPS noise alone can exceed its speed between two points
function getFigures(points: TCleanPoint[]) {
  let distance = 0;
  let durationMs = 0;

  for (let i = 0, from = 0, to = 0; i < points.length - 1; i++) {
    const [point, next] = [points[i]!, points[i + 1]!];
    if (point.segment !== next.segment) {
      from = i + 1;
      continue;
    }

    const middle = (point.time + next.time) / 2;
    while (from < i && points[from]!.time < middle - PAUSE_WINDOW_MS / 2) from++;
    to = Math.max(to, i + 1);
    while (
      points[to + 1]?.segment === point.segment &&
      points[to + 1]!.time <= middle + PAUSE_WINDOW_MS / 2
    )
      to++;

    const [first, last] = [points[from]!, points[to]!];
    if (getDistance(first, last) / ((last.time - first.time) / 1000) < PAUSE_SPEED_MPS) continue;

    distance += getDistance(point, next);
    durationMs += next.time - point.time;
  }

  return { distance, duration: Math.round(durationMs / 1000) };
}

// Null when the points do not make a ride
export function processTrace(segments: TTracePoint[][]) {
  const points = cleanPoints(segments);
  const { distance, duration } = getFigures(points);
  if (!distance || !duration) return null;

  return {
    startedAt: new Date(points[0]!.time).toISOString(),
    endedAt: new Date(points.at(-1)!.time).toISOString(),
    distance,
    duration,
    // Not simplified: the heatmap cells are read from it
    geometry: {
      type: 'LineString',
      coordinates: points.map(({ lng, lat }) => [lng, lat]),
    } satisfies GeoJSON.LineString,
  };
}
