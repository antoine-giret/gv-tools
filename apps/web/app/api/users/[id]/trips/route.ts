import { NextRequest, NextResponse } from 'next/server';

import { addTrip, getTrips } from '../../../../utils/db';
import { parseTrip } from '../../../../utils/trips';
import { unauthorized } from '../../../utils';

type TParams = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  return NextResponse.json(await getTrips(id));
}

export async function POST(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const trip = parseTrip(await request.json().catch(() => null));
  if (!trip) return NextResponse.json({ detail: 'Invalid trip.' }, { status: 400 });

  return NextResponse.json(await addTrip(id, trip), { status: 201 });
}
