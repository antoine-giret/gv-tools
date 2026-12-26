import { NextRequest, NextResponse } from 'next/server';

import { BIKE_PHOTO_MAX_BYTES } from '../../../../../../utils/bikes';
import { isId } from '../../../../../../utils/commutes';
import { getBikePhoto, setBikePhoto } from '../../../../../../utils/db';
import { imageResponse, readImage, unauthorized } from '../../../../../utils';

type TParams = { params: Promise<{ id: string; bikeId: string }> };

export async function GET(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const photo = isId(Number(bikeId)) && (await getBikePhoto(id, Number(bikeId)));
  if (!photo) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return imageResponse(photo);
}

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const image = await readImage(request, BIKE_PHOTO_MAX_BYTES);
  if (image instanceof NextResponse) return image;

  if (!isId(Number(bikeId)) || !(await setBikePhoto(id, Number(bikeId), image)))
    return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  if (isId(Number(bikeId))) await setBikePhoto(id, Number(bikeId), null);

  return new NextResponse(null, { status: 204 });
}
