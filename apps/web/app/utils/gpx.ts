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

const escapeXml = (text: string) =>
  text
    // Not allowed in XML, even escaped
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

// toFixed: GPX does not allow the exponents of the numbers close to zero
const buildPoint = ([lng, lat, elevation, time]: TTracePoint) =>
  lng === null || lat === null
    ? ''
    : `<trkpt lat="${lat.toFixed(7)}" lon="${lng.toFixed(7)}">` +
      (elevation === null ? '' : `<ele>${elevation.toFixed(2)}</ele>`) +
      (time === null ? '' : `<time>${new Date(time).toISOString()}</time>`) +
      '</trkpt>\n';

// The points as recorded, without the ones that have no position
export function buildGpx(title: string | null, segments: TTracePoint[][]) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Mon activité vélo" xmlns="http://www.topografix.com/GPX/1/1">
<trk>
${title ? `<name>${escapeXml(title)}</name>\n` : ''}<type>cycling</type>
${segments.map((segment) => `<trkseg>\n${segment.map(buildPoint).join('')}</trkseg>\n`).join('')}</trk>
</gpx>
`;
}

// 2026-05-14-titre-de-la-trace.gpx, on the local day of the start
export function getGpxFilename(title: string | null, startedAt: string | null) {
  // The Swedish dates are written as in ISO 8601
  const day = startedAt && new Date(startedAt).toLocaleDateString('sv');
  const slug = (title ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    // Far from the limit of the file systems
    .slice(0, 60)
    .replace(/^-|-$/g, '');

  return `${[day, slug || 'trace'].filter(Boolean).join('-')}.gpx`;
}
