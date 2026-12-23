import type { TTracePoint } from './trace-points';

export type TGpxTrack = { segments: TTracePoint[][]; sport: string | null; title: string | null };

// Clearly not a ride outdoors. 4, 9 and 10 are the hikes, runs and walks of old Strava exports
const OTHER_SPORT = /^(4|9|10)$|run|walk|hik|trek|swim|ski|snow|row|paddl|kayak|skat|surf|virtual/i;

export const isOtherSport = ({ sport }: TGpxTrack) => sport !== null && OTHER_SPORT.test(sport);

export const hasTimes = ({ segments }: TGpxTrack) =>
  segments.some((segment) => segment.some(([, , , time]) => time !== null));

// Whatever the namespace: only its direct children, the extensions reuse the same names
function getChildText(element: Element, name: string) {
  for (let child = element.firstChild; child; child = child.nextSibling)
    if ((child as Element).localName === name) return child.textContent?.trim() || null;

  return null;
}

const toNumber = (value: number) => (Number.isFinite(value) ? value : null);

const parsePoint = (point: Element): TTracePoint => [
  toNumber(parseFloat(point.getAttribute('lon') ?? '')),
  toNumber(parseFloat(point.getAttribute('lat') ?? '')),
  toNumber(parseFloat(getChildText(point, 'ele') ?? '')),
  toNumber(Date.parse(getChildText(point, 'time') ?? '')),
];

// The recorded tracks, without the planned routes and the waypoints. Null when it is not a GPX
export function parseGpx(xml: string): TGpxTrack[] | null {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (
    document.documentElement?.localName !== 'gpx' ||
    document.getElementsByTagName('parsererror').length
  )
    return null;

  const getAll = (parent: Document | Element, name: string) =>
    Array.from(parent.getElementsByTagNameNS('*', name));

  return getAll(document, 'trk').map((track) => ({
    title: getChildText(track, 'name'),
    sport: getChildText(track, 'type'),
    segments: getAll(track, 'trkseg').map((segment) => getAll(segment, 'trkpt').map(parsePoint)),
  }));
}
