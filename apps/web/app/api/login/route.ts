import { randomBytes } from 'node:crypto';

import { NextResponse } from 'next/server';

import { LOGIN_PENDING_COOKIE } from '../../utils/cookies';

const LOGIN_PENDING_MAX_AGE_SECONDS = 10 * 60;

export function GET() {
  const url = new URL(`${process.env.NEXT_PUBLIC_GV_FRONTEND_URL}/fr/sign-in/`);

  url.searchParams.set(
    'redirect-url',
    `${process.env.NEXT_PUBLIC_FRONTEND_URL}/api/login/callback`,
  );
  url.searchParams.set('redirect-params', 'userId,authorizationToken');

  const response = NextResponse.redirect(url);
  // Sent back on the top-level redirect from Geovelo thanks to sameSite lax
  response.cookies.set(LOGIN_PENDING_COOKIE, randomBytes(16).toString('hex'), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: LOGIN_PENDING_MAX_AGE_SECONDS,
    path: '/api/login',
  });

  return response;
}
