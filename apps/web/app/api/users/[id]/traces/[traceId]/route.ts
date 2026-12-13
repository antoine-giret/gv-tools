import { NextRequest, NextResponse } from 'next/server';

import { getTrace } from '../../../../../utils/db';
import { unauthorized } from '../../../../utils';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; traceId: string }> },
) {
  const { id, traceId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const trace = /^\d{1,9}$/.test(traceId) ? await getTrace(id, Number(traceId)) : undefined;
  if (!trace) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return NextResponse.json({
    start_datetime: trace.startedAt,
    end_datetime: trace.endedAt,
    distance: trace.distance,
    duration: trace.duration,
    geometry: trace.geometry,
  });
}
