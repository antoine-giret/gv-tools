import { NextRequest, NextResponse } from 'next/server';

import { AUTHORIZATION_COOKIE, SESSION_COOKIE } from '../utils/cookies';
import { getSessionGeoveloId } from '../utils/db';

// Returns an error response unless the session token belongs to the requested user
export async function unauthorized(request: NextRequest, userId: string) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (
    !token ||
    !request.cookies.get(AUTHORIZATION_COOKIE)?.value ||
    (await getSessionGeoveloId(token)) !== userId
  )
    return NextResponse.json({ detail: 'Unauthorized.' }, { status: 401 });

  return null;
}

// Period bounds sent as ISO instants: null when invalid, undefined when both are missing
export function parseBounds(searchParams: URLSearchParams) {
  const start = searchParams.get('start');
  const end = searchParams.get('end');
  if (start === null && end === null) return undefined;

  const startDate = new Date(start ?? '');
  const endDate = new Date(end ?? '');
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate >= endDate)
    return null;

  return { startDate, endDate };
}

export function fetchGeovelo(
  endpoint: string,
  authorizationToken?: string,
  search = '',
  { method = 'GET', body }: { body?: string; method?: string } = {},
) {
  return fetch(`${process.env.NEXT_PUBLIC_GV_BACKEND_URL}/api${endpoint}${search}`, {
    method,
    body,
    // A hanging Geovelo call must not block a request or the scheduled sync forever
    signal: AbortSignal.timeout(30_000),
    headers: {
      'Api-Key': process.env.GV_API_KEY || '',
      source: process.env.GV_SOURCE || '',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(authorizationToken ? { Authorization: `Token ${authorizationToken}` } : {}),
    },
  });
}
