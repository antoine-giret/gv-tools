import type { TCommuteToWork } from '@repo/models';

import { getDistance, matchCommute } from './geometry';
import type { TTracePoint } from './trace-points';

export type TLoggedPoint = {
  accuracy: number | null;
  altitude: number | null;
  id: number;
  latitude: number;
  longitude: number;
  time: number | null;
};

// The noise of the GPS while standing still does not count as distance
const MIN_MOVE_M = 10;

// Radius of the error given by the phone: a worse point (first fix, tunnel) bends the track
const MAX_ACCURACY_M = 25;

// A shorter ride is not worth a trace
export const MIN_DISTANCE_M = 500;

const round = (value: number, digits: number) => Number(value.toFixed(digits));

// starts: for each segment, the id of the last point logged before it. The values are rounded
// (~10 cm) to keep the upload of a long ride small
export function toSegments(points: TLoggedPoint[], starts: number[]): TTracePoint[][] {
  return starts
    .map((start, index) =>
      points
        .filter(
          ({ accuracy, id }) =>
            id > start &&
            id <= (starts[index + 1] ?? Infinity) &&
            (accuracy === null || accuracy <= MAX_ACCURACY_M),
        )
        .map(
          ({ longitude, latitude, altitude, time }): TTracePoint => [
            round(longitude, 6),
            round(latitude, 6),
            altitude === null ? null : round(altitude, 1),
            time,
          ],
        ),
    )
    .filter(({ length }) => length > 0);
}

// Shown while recording: the server computes the figures of the trace. Meters and seconds
export function getLiveFigures(segments: TTracePoint[][]) {
  let distance = 0;
  let durationMs = 0;

  for (const segment of segments) {
    let from = segment[0] as number[];
    for (const point of segment as number[][]) {
      const move = getDistance(from, point);
      if (move < MIN_MOVE_M) continue;
      distance += move;
      from = point;
    }
    durationMs += (segment.at(-1)![3] ?? 0) - (segment[0]![3] ?? 0);
  }

  return { distance, duration: Math.round(durationMs / 1000) };
}

const RAD = Math.PI / 180;

// Low precision formulas of the Astronomical Almanac, right to about a minute
function isSunDown(time: number, [lng, lat]: number[]) {
  const days = (time - Date.UTC(2000, 0, 1, 12)) / 86_400_000;
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const longitude =
    (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude));
  const hourAngle = (280.4606 + 360.98564737 * days + (lng as number)) * RAD - ascension;
  const latitude = (lat as number) * RAD;
  const sinAltitude =
    Math.sin(latitude) * Math.sin(declination) +
    Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle);

  // The top of the sun touches the horizon, with the refraction of the air
  return sinAltitude < Math.sin(-0.833 * RAD);
}

// What the finish dialog suggests, from the ends of the ride and the time it started on the phone
export function getDefaultDetails(
  segments: TTracePoint[][],
  commutes: TCommuteToWork[] = [],
): { title: string; type: 'commute' | 'daily' } {
  const start = segments[0]?.[0];
  const end = segments.at(-1)?.at(-1);
  const startedAt = new Date(start?.[3] ?? Date.now());
  const hour = startedAt.getHours();
  // The local day, as YYYY-MM-DD
  const day = startedAt.toLocaleDateString('sv');
  const isCommute =
    !!start &&
    !!end &&
    commutes.some(
      ({ home, work, startDate, endDate }) =>
        (!startDate || day >= startDate) &&
        (!endDate || day <= endDate) &&
        matchCommute(
          start as number[],
          end as number[],
          home.geometry.coordinates,
          work.geometry.coordinates,
        ),
    );

  if (isCommute) {
    let period = 'du soir';
    if (hour < 12) period = 'du matin';
    else if (hour < 14) period = 'du midi';
    else if (hour < 16) period = "de l'après-midi";

    return { title: `Vélotaf ${period}`, type: 'commute' };
  }

  let period = 'le soir';
  // From sunset to 5 am: a ride before sunrise is a morning one
  if (hour < 5 || (hour >= 12 && !!start && isSunDown(startedAt.getTime(), start as number[])))
    period = 'la nuit';
  else if (hour < 12) period = 'le matin';
  else if (hour < 14) period = 'le midi';
  else if (hour < 18) period = "l'après-midi";

  return { title: `Vélo ${period}`, type: 'daily' };
}

// "0:04:09"
export function formatTimer(duration: number) {
  const pad = (value: number) => `${value}`.padStart(2, '0');

  return `${Math.floor(duration / 3600)}:${pad(Math.floor(duration / 60) % 60)}:${pad(duration % 60)}`;
}
