import { cookies } from 'next/headers';

import { SESSION_COOKIE } from './cookies';
import { getSessionUserId } from './db';

export async function getSignedInUserId() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  // Shown as signed out when the database is unreachable, rather than failing every page
  return token
    ? getSessionUserId(token).catch((err) => console.error('Session lookup failed', err))
    : undefined;
}
