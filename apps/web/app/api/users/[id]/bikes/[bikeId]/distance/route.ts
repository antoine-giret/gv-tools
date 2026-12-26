import { NextRequest, NextResponse } from 'next/server';

import { isDay, isId } from '../../../../../../utils/commutes';
import { getBikeDistance } from '../../../../../../utils/db';
import { unauthorized } from '../../../../../utils';

type TParams = { params: Promise<{ id: string; bikeId: string }> };

// The distance of the bike at the end of the given day
export async function GET(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const date = request.nextUrl.searchParams.get('date');
  if (!isDay(date)) return NextResponse.json({ detail: 'Invalid date.' }, { status: 400 });

  const distance = isId(Number(bikeId)) ? await getBikeDistance(id, Number(bikeId), date) : null;
  if (distance === null) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return NextResponse.json({ distance });
}
