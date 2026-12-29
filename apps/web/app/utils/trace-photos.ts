export const PHOTOS_MAX = 20;
export const PHOTO_MAX_BYTES = 1024 * 1024;
export const THUMBNAIL_MAX_BYTES = 100 * 1024;
export const THUMBNAIL_MAX_SIDE = 400;

export type TTracePhoto = { id: number; traceId: number };

// A photo never changes: its URL needs no version
export const getTracePhotoUrl = (
  userId: number,
  { id, traceId }: TTracePhoto,
  size?: 'thumbnail',
) => `/api/users/${userId}/traces/${traceId}/photos/${id}${size ? `?size=${size}` : ''}`;

// The EXIF dates are plain text at the start of the file, in local time. The earliest one is when
// the photo was taken, the others when it was edited. The date of the file is often the one of its
// download, or of the pick on Android: only used without EXIF data
export async function getTakenAt(file: File) {
  const head = await file.slice(0, 128 * 1024).text();
  const times = [...head.matchAll(/(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)/g)]
    .map(([, year, month, day, time]) => Date.parse(`${year}-${month}-${day}T${time}`))
    // Cameras without a clock write zeros
    .filter((time) => !isNaN(time));

  return new Date(times.length > 0 ? Math.min(...times) : file.lastModified);
}
