import { NextRequest, NextResponse } from 'next/server';

import { getTracesGeometries } from '../../../../utils/db';
import { parseBounds, unauthorized } from '../../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const bounds = parseBounds(request.nextUrl.searchParams);
  if (!bounds) return NextResponse.json({ detail: 'Invalid start or end.' }, { status: 400 });

  const traces = await getTracesGeometries(id, bounds.startDate, bounds.endDate);

  return NextResponse.json({
    type: 'FeatureCollection',
    features: traces.map(({ id, geometry }) => ({ type: 'Feature', id, geometry, properties: {} })),
  });
}
