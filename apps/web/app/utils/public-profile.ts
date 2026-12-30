import { cache } from 'react';

import { getPublicTrace, getPublicTrip, getPublicUser } from './db';

// PostgreSQL refuses to compare anything else with an id
export const isPublicId = (value: string) =>
  /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);

// Read once for both the metadata and the page
export const findPublicUser = cache(async (userId: string) =>
  isPublicId(userId) ? getPublicUser(userId) : undefined,
);

export const findPublicTrace = cache(async (userId: string, traceId: string) =>
  isPublicId(userId) && isPublicId(traceId) ? getPublicTrace(userId, traceId) : undefined,
);

export const findPublicTrip = cache(async (userId: string, tripId: string) =>
  isPublicId(userId) && isPublicId(tripId) ? getPublicTrip(userId, tripId) : undefined,
);

export const getPublicName = (username: string | null) => username || 'Cycliste';

// The days are those of the stats
export const TIME_ZONE = 'Europe/Paris';
