import { NextRequest, NextResponse } from 'next/server';

import { parseBike } from '../../../../../utils/bikes';
import { isId } from '../../../../../utils/commutes';
import { deleteBike, updateBike } from '../../../../../utils/db';
import { deleteImage } from '../../../../../utils/storage';
import { unauthorized } from '../../../../utils';

type TParams = { params: Promise<{ id: string; bikeId: string }> };

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const bike = parseBike(await request.json().catch(() => null));
  if (!bike) return NextResponse.json({ detail: 'Invalid bike.' }, { status: 400 });

  if (!isId(Number(bikeId)) || !(await updateBike(id, Number(bikeId), bike)))
    return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  if (isId(Number(bikeId))) await deleteImage(await deleteBike(id, Number(bikeId)));

  return new NextResponse(null, { status: 204 });
}
