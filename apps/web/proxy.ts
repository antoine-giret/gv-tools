import { type NextRequest, NextResponse } from 'next/server';

import { SESSION_COOKIE } from './app/utils/cookies';
import { getSessionUserId } from './app/utils/db';
import { getHomePath, isNativeApp } from './app/utils/native-app';

// Before anything is sent: from the page, the redirect came after the header and footer were shown
export async function proxy(request: NextRequest) {
  const userAgent = request.headers.get('user-agent') ?? '';
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  // Shown as signed out when the database is unreachable
  const userId =
    token &&
    (await getSessionUserId(token).catch((err) => console.error('Session lookup failed', err)));

  if (userId) return NextResponse.redirect(new URL(getHomePath(userAgent), request.url));
  // The app is already installed: nothing to present
  if (isNativeApp(userAgent)) return NextResponse.redirect(new URL('/login', request.url));

  return NextResponse.next();
}

export const config = {
  // A prefetched redirect would still apply after signing out
  matcher: [{ source: '/', missing: [{ type: 'header', key: 'next-router-prefetch' }] }],
};
