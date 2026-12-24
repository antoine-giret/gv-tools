import { cookies } from 'next/headers';
import { cache } from 'react';

import { SESSION_COOKIE } from './cookies';
import { getSessionUserId } from './db';

// Once per request: read by the layout and by the home page
export const getSignedInUserId = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  // Shown as signed out when the database is unreachable, rather than failing every page
  return token
    ? getSessionUserId(token).catch((err) => console.error('Session lookup failed', err))
    : undefined;
});
