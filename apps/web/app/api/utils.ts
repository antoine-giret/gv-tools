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

// The image unless it cannot be stored, else an error response
export function checkImage(image: TImage, maxBytes: number) {
  if (!IMAGE_TYPES.includes(image.type))
    return NextResponse.json({ detail: 'Unsupported image type.' }, { status: 415 });
  if (image.data.length === 0 || image.data.length > maxBytes)
    return NextResponse.json({ detail: 'Image too large.' }, { status: 413 });

  return image;
}

// The image sent as the body, already resized by the browser, or an error response
export async function readImage(request: NextRequest, maxBytes: number) {
  // Refused before it is read
  if (Number(request.headers.get('content-length')) > maxBytes)
    return NextResponse.json({ detail: 'Image too large.' }, { status: 413 });

  const type = request.headers.get('content-type') ?? '';

  return checkImage({ data: Buffer.from(await request.arrayBuffer()), type }, maxBytes);
}

// The URL of the image must hold its version, unless it is cached for a short time
export const imageResponse = (
  { data, type }: TImage,
  cacheControl = 'private, max-age=31536000, immutable',
) =>
  new NextResponse(new Uint8Array(data), {
    headers: {
      'Content-Type': type,
      'Cache-Control': cacheControl,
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
