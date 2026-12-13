import { NextRequest, NextResponse } from 'next/server';

import { getTrace } from '../../../../../utils/db';
import { proxyToGeovelo, unauthorized } from '../../../../utils';

// traceId is the Geovelo id, as the commute occurrences give it
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; traceId: string }> },
) {
  const { id, traceId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const trace = await getTrace(id, traceId);
  if (!trace) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return NextResponse.json({
    start_datetime: trace.startedAt,
    end_datetime: trace.endedAt,
    distance: trace.distance,
    duration: trace.duration,
    geometry: trace.geometry,
  });
}

// Validating a commute marks its trace as commuting on Geovelo

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; traceId: string }> },
) {
  const { id, traceId } = await params;

  return proxyToGeovelo(
    request,
    id,
    `/v6/users/${encodeURIComponent(id)}/traces/${encodeURIComponent(traceId)}`,
  );
}
