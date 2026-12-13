import { NextRequest, NextResponse } from 'next/server';

import { getH3Cells } from '../../../../utils/db';
import { parseBounds, unauthorized } from '../../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const bounds = parseBounds(request.nextUrl.searchParams);
  if (bounds === null)
    return NextResponse.json({ detail: 'Invalid start or end.' }, { status: 400 });

  return NextResponse.json({
    h3_indexes: await getH3Cells(id, bounds?.startDate, bounds?.endDate),
  });
}
