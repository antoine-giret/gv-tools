import { NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../utils/commutes';
import { getTracesPage, importTrace, type TTraceType } from '../../../../utils/db';
import { simplifyLineString } from '../../../../utils/geometry';
import { processTrace, type TTracePoint } from '../../../../utils/trace-points';
import { getTraceCells, traceTypes } from '../../../../utils/traces-sync';
import { parseBounds, unauthorized } from '../../../utils';

const PAGE_SIZE = 12;
// Below the error of a good GPS, to keep the turns as they were ridden
const SIMPLIFY_TOLERANCE_M = 2;
const MAX_POINTS = 100_000;
const MAX_BYTES = 10 * 1024 * 1024;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const { searchParams } = request.nextUrl;
  const bounds = parseBounds(searchParams);
  const page = Number(searchParams.get('page') ?? '1');
  const type = searchParams.get('type');
  const bike = searchParams.get('bike');
  // The shortest one listed, in kilometers
  const distance = searchParams.get('distance');
  if (
    !bounds ||
    !Number.isInteger(page) ||
    page < 1 ||
    (type !== null && !traceTypes.includes(type)) ||
    (bike !== null && bike !== 'none' && !isId(Number(bike))) ||
    (distance !== null && !/^[1-9]\d{0,4}$/.test(distance))
  )
    return NextResponse.json({ detail: 'Invalid parameters.' }, { status: 400 });

  const { count, traces } = await getTracesPage(id, bounds.startDate, bounds.endDate, {
    title: searchParams.get('title')?.trim() ?? '',
    type: type as TTraceType | null,
    bike,
    minDistance: distance === null ? null : Number(distance) * 1000,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });

  return NextResponse.json({ count, pages: Math.ceil(count / PAGE_SIZE), results: traces });
}

const isPoint = (point: unknown): point is TTracePoint =>
  Array.isArray(point) &&
  point.length === 4 &&
  point.every((value) => value === null || typeof value === 'number');

// Body: { title, type, source, segments, bikeId, isPublic }, source being 'app' for a ride recorded here or
// 'gpx', the default, for an imported file. Each segment a list of [longitude, latitude,
// elevation, epoch in ms]. 409 with the id of the stored trace when it is already there: a client that got
// no answer can send it again
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const tooLarge = () => NextResponse.json({ detail: 'Trace too large.' }, { status: 413 });
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return tooLarge();

  const body = (await request.json().catch(() => null)) as {
    bikeId?: unknown;
    isPublic?: unknown;
    segments?: unknown;
    source?: unknown;
    title?: unknown;
    type?: unknown;
  } | null;
  if (
    typeof body?.title !== 'string' ||
    body.title.length > 255 ||
    typeof body.type !== 'string' ||
    !traceTypes.includes(body.type) ||
    ![undefined, 'app', 'gpx'].includes(body.source as string | undefined) ||
    // Missing from the pages opened before bikes existed
    ((body.bikeId ?? null) !== null && !isId(body.bikeId)) ||
    ![undefined, true, false].includes(body.isPublic as boolean | undefined) ||
    !Array.isArray(body.segments) ||
    !body.segments.every((segment) => Array.isArray(segment) && segment.every(isPoint))
  )
    return NextResponse.json({ detail: 'Invalid trace.' }, { status: 400 });

  const segments = body.segments as TTracePoint[][];
  if (segments.reduce((count, { length }) => count + length, 0) > MAX_POINTS) return tooLarge();

  const trace = processTrace(segments);
  if (!trace) return NextResponse.json({ detail: 'No ride in these points.' }, { status: 422 });

  const { id: traceId, created } = await importTrace(
    id,
    {
      ...trace,
      title: body.title.trim() || null,
      type: body.type as TTraceType,
      source: body.source === 'app' ? 'app' : 'gpx',
      geometry: simplifyLineString(trace.geometry, SIMPLIFY_TOLERANCE_M),
      points: segments,
      bikeId: (body.bikeId ?? null) as number | null,
      isPublic: body.isPublic === true,
    },
    getTraceCells(trace.geometry),
  );

  return NextResponse.json({ id: traceId }, { status: created ? 201 : 409 });
}
