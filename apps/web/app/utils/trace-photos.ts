export const PHOTOS_MAX = 20;
export const PHOTO_MAX_BYTES = 1024 * 1024;
export const THUMBNAIL_MAX_BYTES = 100 * 1024;
export const THUMBNAIL_MAX_SIDE = 400;

export type TTracePhoto = {
  id: number;
  // Longitude and latitude, null when unknown
  position: [number, number] | null;
  // Null when unknown
  takenAt: string | null;
  // From the public pages
  isHidden: boolean;
};

// A photo never changes: its URL needs no version
export const getTracePhotoUrl = (userId: number, traceId: number, photoId: number) =>
  `/api/users/${userId}/traces/${traceId}/photos/${photoId}`;

const getTime = ({ takenAt }: Pick<TTracePhoto, 'takenAt'>) => (takenAt ? Date.parse(takenAt) : 0);

// In the order of the page of a trace: those without a date first
export const sortPhotos = <T extends Pick<TTracePhoto, 'takenAt'>>(photos: T[]) =>
  photos.toSorted((a, b) => getTime(a) - getTime(b));

// The EXIF block of a JPEG, HEIC, WebP or PNG file. A HEIC file may have it at its very end
const EXIF_HEADER = /(?:Exif\0\0|EXIF[^]{4}|eXIf)(?=II\*\0|MM\0\*)/;
const EXIF_DATE = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)/;

function readTags(view: DataView, start: number, littleEndian: boolean) {
  const tags = new Map<number, { count: number; offset: number }>();
  const count = view.getUint16(start, littleEndian);
  for (let i = 0; i < count; i++) {
    const entry = start + 2 + i * 12;
    tags.set(view.getUint16(entry, littleEndian), {
      count: view.getUint32(entry + 4, littleEndian),
      offset: entry + 8,
    });
  }

  return tags;
}

function parseExif(view: DataView) {
  const littleEndian = view.getUint8(0) === 0x49;
  const uint = (offset: number) => view.getUint32(offset, littleEndian);
  const readIfd = (offset: number | undefined) =>
    offset === undefined
      ? new Map<number, { count: number; offset: number }>()
      : readTags(view, uint(offset), littleEndian);

  const main = readTags(view, uint(4), littleEndian);
  const exif = readIfd(main.get(0x8769)?.offset);
  const gps = readIfd(main.get(0x8825)?.offset);

  const text = (tag: { count: number; offset: number } | undefined) => {
    if (!tag) return '';
    // Up to 4 bytes, the value is in the entry itself
    const start = tag.count > 4 ? uint(tag.offset) : tag.offset;
    let value = '';
    for (let i = 0; i < Math.min(tag.count, 32); i++)
      value += String.fromCharCode(view.getUint8(start + i));

    return value;
  };
  // Without an offset, the date is in the time zone of the browser
  const date = (tag: number, offsetTag?: number) => {
    const [, year, month, day, time] =
      EXIF_DATE.exec(text((tag === 0x0132 ? main : exif).get(tag))) ?? [];
    const zone = offsetTag && /^[+-]\d\d:\d\d/.exec(text(exif.get(offsetTag)))?.[0];
    const value = new Date(`${year}-${month}-${day}T${time}${zone || ''}`);

    // Cameras without a clock write zeros
    return isNaN(value.getTime()) ? null : value.toISOString();
  };
  // Degrees, minutes and seconds, each one a fraction
  const angle = (tag: number, refTag: number, negative: string) => {
    const entry = gps.get(tag);
    if (entry?.count !== 3) return NaN;
    const start = uint(entry.offset);
    const [degrees, minutes, seconds] = [0, 8, 16].map(
      (offset) => uint(start + offset) / uint(start + offset + 4),
    ) as [number, number, number];
    const value = degrees + minutes / 60 + (seconds || 0) / 3600;

    return text(gps.get(refTag)).startsWith(negative) ? -value : value;
  };

  const [lng, lat] = [angle(4, 3, 'W'), angle(2, 1, 'S')];

  return {
    // Taken, digitized, then last changed
    takenAt: date(0x9003, 0x9011) ?? date(0x9004, 0x9012) ?? date(0x0132, 0x9010),
    // Without a fix, some cameras write zeros
    position:
      Math.abs(lng) <= 180 && Math.abs(lat) <= 90 && (lng || lat)
        ? ([lng, lat] as [number, number])
        : null,
  };
}

// When and where a photo was taken, null when the file does not tell. The date of the file is not
// used: it is often the one of its download, or of the pick on Android
export async function readExif(file: Blob): Promise<Pick<TTracePhoto, 'position' | 'takenAt'>> {
  const buffer = await file.arrayBuffer();
  // One character per byte
  const header = EXIF_HEADER.exec(new TextDecoder('latin1').decode(buffer));
  try {
    if (header) return parseExif(new DataView(buffer, header.index + header[0].length));
  } catch {
    // Damaged: an offset out of the file
  }

  return { position: null, takenAt: null };
}
