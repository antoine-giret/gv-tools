import { NextRequest, NextResponse } from 'next/server';

import { getTracesStats } from '../../../../utils/db';
import { parseBounds, unauthorized } from '../../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const bounds = parseBounds(request.nextUrl.searchParams);
  if (!bounds) return NextResponse.json({ detail: 'Invalid start or end.' }, { status: 400 });

  const data = await getTracesStats(id, bounds.startDate, bounds.endDate);

  return NextResponse.json({
    count: data.reduce((sum, { count }) => sum + count, 0),
    distance: data.reduce((sum, { distance }) => sum + distance, 0),
    duration: data.reduce((sum, { duration }) => sum + duration, 0),
    data,
  });
}
