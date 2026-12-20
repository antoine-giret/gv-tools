import { NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../utils/commutes';
import { deleteTrip, updateTrip } from '../../../../../utils/db';
import { parseTrip } from '../../../../../utils/trips';
import { unauthorized } from '../../../../utils';

type TParams = { params: Promise<{ id: string; tripId: string }> };

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id, tripId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const trip = parseTrip(await request.json().catch(() => null));
  if (!trip) return NextResponse.json({ detail: 'Invalid trip.' }, { status: 400 });

  if (!isId(Number(tripId)) || !(await updateTrip(id, Number(tripId), trip)))
    return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id, tripId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  if (isId(Number(tripId))) await deleteTrip(id, Number(tripId));

  return new NextResponse(null, { status: 204 });
}
