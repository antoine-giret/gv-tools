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
