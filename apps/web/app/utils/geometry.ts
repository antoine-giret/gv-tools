import type { TCommuteToWorkOccurence } from '@repo/models';

const EARTH_RADIUS_M = 6371000;

// Squared distance in meters from p to segment [a, b], on a local flat projection
function segmentDistanceSq(p: number[], a: number[], b: number[], cosLat: number) {
  const toXY = ([lng, lat]: number[]) => [
    (((lng as number) * Math.PI) / 180) * EARTH_RADIUS_M * cosLat,
    (((lat as number) * Math.PI) / 180) * EARTH_RADIUS_M,
  ];
  const [px, py] = toXY(p) as [number, number];
  const [ax, ay] = toXY(a) as [number, number];
  const [bx, by] = toXY(b) as [number, number];
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq)) : 0;

  return (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
}

const COMMUTE_RADIUS_M = 300;

// In meters, for points a few kilometers apart at most
export const getDistance = (a: number[], b: number[]) =>
  Math.sqrt(segmentDistanceSq(a, b, b, Math.cos(((b[1] as number) * Math.PI) / 180)));

export const isNear = (point: number[], address: number[]) =>
  getDistance(point, address) <= COMMUTE_RADIUS_M;

const LOOP_RADIUS_M = 100;

// The end is null for a loop, which only shows its start
export function getTraceEnds({ coordinates }: GeoJSON.LineString) {
  const start = coordinates[0];
  const end = coordinates.at(-1);
  if (!start || !end) return null;

  return { start, end: getDistance(start, end) < LOOP_RADIUS_M ? null : end };
}

const HIDDEN_RADIUS_M = 300;

// What strangers can see: neither the start nor the end, often a home, nor what is around them.
// Null when nothing is left
export function hideTraceEnds(line: GeoJSON.LineString | null): GeoJSON.LineString | null {
  const start = line?.coordinates[0];
  const end = line?.coordinates.at(-1);
  if (!start || !end) return null;

  const { coordinates } = line;
  const first = coordinates.findIndex((point) => getDistance(point, start) > HIDDEN_RADIUS_M);
  const last = coordinates.findLastIndex((point) => getDistance(point, end) > HIDDEN_RADIUS_M);
  if (first < 0 || last <= first) return null;

  return { type: 'LineString', coordinates: coordinates.slice(first, last + 1) };
}

export type TCommuteMatch = Pick<TCommuteToWorkOccurence, 'direction' | 'status'>;

// A trip with only its work end near the address is a potential commute. Null when neither end
// is near the work address, or both (a loop)
export function matchCommute(
  start: number[],
  end: number[],
  home: number[],
  work: number[],
): TCommuteMatch | null {
  const endsAtWork = isNear(end, work);
  if (isNear(start, work) === endsAtWork) return null;

  return {
    direction: endsAtWork ? 'homeToWork' : 'workToHome',
    status: isNear(endsAtWork ? start : end, home) ? 'validated' : 'potential',
  };
}

// Douglas-Peucker: drops the points closer than toleranceM to the simplified line
export function simplifyLineString(line: GeoJSON.LineString, toleranceM = 5): GeoJSON.LineString {
  const points = line.coordinates;
  if (points.length <= 2) return line;

  const cosLat = Math.cos((((points[0] as number[])[1] as number) * Math.PI) / 180);
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];

  while (stack.length) {
    const [start, end] = stack.pop() as [number, number];
    let maxDistSq = 0;
    let index = -1;

    for (let i = start + 1; i < end; i++) {
      const distSq = segmentDistanceSq(
        points[i] as number[],
        points[start] as number[],
        points[end] as number[],
        cosLat,
      );
      if (distSq > maxDistSq) {
        maxDistSq = distSq;
        index = i;
      }
    }

    if (index !== -1 && maxDistSq > toleranceM * toleranceM) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }

  return { type: 'LineString', coordinates: points.filter((_, i) => keep[i]) };
}

export const SILHOUETTE_SIZE = 80;
const SILHOUETTE_PADDING = 6;

// The trace projected into a square, without a base map: cheap enough for a whole page of cards
export function getSilhouette(geometry: GeoJSON.LineString | null) {
  if (!geometry || geometry.coordinates.length < 2) return null;
  const { coordinates } = geometry;

  const lats = coordinates.map(([, lat]) => lat as number);
  const midLat = ((Math.min(...lats) + Math.max(...lats)) / 2) * (Math.PI / 180);
  // Equirectangular: longitudes shrink with the latitude, y grows downwards
  const points = coordinates.map(([lng, lat]) => [
    (lng as number) * Math.cos(midLat),
    -(lat as number),
  ]);
  const xs = points.map(([x]) => x as number);
  const ys = points.map(([, y]) => y as number);
  const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const scale = (SILHOUETTE_SIZE - 2 * SILHOUETTE_PADDING) / span;
  // Centered on the shorter axis
  const offsetX = (SILHOUETTE_SIZE - (Math.max(...xs) - minX) * scale) / 2;
  const offsetY = (SILHOUETTE_SIZE - (Math.max(...ys) - minY) * scale) / 2;

  const projected = points.map(([x, y]) => [
    (((x as number) - minX) * scale + offsetX).toFixed(1),
    (((y as number) - minY) * scale + offsetY).toFixed(1),
  ]);

  return {
    path: `M${projected.map((point) => point.join(' ')).join('L')}`,
    start: projected[0] as string[],
    end: getTraceEnds(geometry)?.end ? (projected.at(-1) as string[]) : null,
  };
}
