import { NextRequest, NextResponse } from 'next/server';

import { getTracePoints } from '../../../../../../utils/db';
import { unauthorized } from '../../../../../utils';

// The segments as received by POST /traces. The browser writes the GPX file from them: several
// times larger, it could exceed the size of a response on Vercel
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; traceId: string }> },
) {
  const { id, traceId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const points = /^\d{1,9}$/.test(traceId) ? await getTracePoints(id, Number(traceId)) : null;
  if (!points) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return NextResponse.json(points);
}
