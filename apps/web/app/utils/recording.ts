import { getDistance } from './geometry';
import type { TTracePoint } from './trace-points';

export type TLoggedPoint = {
  altitude: number | null;
  id: number;
  latitude: number;
  longitude: number;
  time: number | null;
};

// The noise of the GPS while standing still does not count as distance
const MIN_MOVE_M = 10;

const round = (value: number, digits: number) => Number(value.toFixed(digits));

// starts: for each segment, the id of the last point logged before it. The values are rounded
// (~10 cm) to keep the upload of a long ride small
export function toSegments(points: TLoggedPoint[], starts: number[]): TTracePoint[][] {
  return starts
    .map((start, index) =>
      points
        .filter(({ id }) => id > start && id <= (starts[index + 1] ?? Infinity))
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

// "0:04:09"
export function formatTimer(duration: number) {
  const pad = (value: number) => `${value}`.padStart(2, '0');

  return `${Math.floor(duration / 3600)}:${pad(Math.floor(duration / 60) % 60)}:${pad(duration % 60)}`;
}
