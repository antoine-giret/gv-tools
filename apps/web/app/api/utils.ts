import { NextRequest, NextResponse } from 'next/server';

import { IMAGE_TYPES } from '../utils/avatar';
import { SESSION_COOKIE } from '../utils/cookies';
import { getSessionUserId, type TImage } from '../utils/db';

// Returns an error response unless the session token belongs to the requested user
export async function unauthorized(request: NextRequest, userId: string) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!token || (await getSessionUserId(token)) !== userId)
    return NextResponse.json({ detail: 'Unauthorized.' }, { status: 401 });

  return null;
}

// The image sent as the body, already resized by the browser, or an error response
export async function readImage(request: NextRequest, maxBytes: number) {
  const type = request.headers.get('content-type') ?? '';
  if (!IMAGE_TYPES.includes(type))
    return NextResponse.json({ detail: 'Unsupported image type.' }, { status: 415 });
  if (Number(request.headers.get('content-length')) > maxBytes)
    return NextResponse.json({ detail: 'Image too large.' }, { status: 413 });

  const data = Buffer.from(await request.arrayBuffer());
  if (data.length === 0 || data.length > maxBytes)
    return NextResponse.json({ detail: 'Image too large.' }, { status: 413 });

  return { data, type };
}

// The URL of the image must hold its version
export const imageResponse = ({ data, type }: TImage) =>
  new NextResponse(new Uint8Array(data), {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });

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
