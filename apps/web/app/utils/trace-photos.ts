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
