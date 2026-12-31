import { cache } from 'react';

import { getFollowProfile, getPublicTrace, getPublicTrip, getPublicUser } from './db';

// PostgreSQL refuses to compare anything else with an id
export const isPublicId = (value: string) =>
  /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);

// Read once for both the metadata and the page. The viewer is left out by the preview images: the CDN
// keeps them for everyone
export const findPublicUser = cache(async (userId: string, viewerId?: string) =>
  isPublicId(userId) ? getPublicUser(userId, viewerId) : undefined,
);

export const findFollowProfile = cache(async (userId: string, viewerId?: string) =>
  viewerId && isPublicId(userId) ? getFollowProfile(userId, viewerId) : undefined,
);

export const findPublicTrace = cache(async (userId: string, traceId: string, viewerId?: string) =>
  isPublicId(userId) && isPublicId(traceId) ? getPublicTrace(userId, traceId, viewerId) : undefined,
);

export const findPublicTrip = cache(async (userId: string, tripId: string, viewerId?: string) =>
  isPublicId(userId) && isPublicId(tripId) ? getPublicTrip(userId, tripId, viewerId) : undefined,
);

export const getAvatarUrl = (
  userId: string,
  user: { avatarVersion: number; hasAvatar: boolean },
) => (user.hasAvatar ? `/api/public/users/${userId}/avatar?v=${user.avatarVersion}` : null);

export const getPublicName = (username: string | null) => username || 'Cycliste';

// The days are those of the stats
export const TIME_ZONE = 'Europe/Paris';
