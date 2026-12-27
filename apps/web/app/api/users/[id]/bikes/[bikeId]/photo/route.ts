import { NextRequest, NextResponse } from 'next/server';

import { BIKE_PHOTO_MAX_BYTES } from '../../../../../../utils/bikes';
import { isId } from '../../../../../../utils/commutes';
import { getBikePhoto, setBikePhoto } from '../../../../../../utils/db';
import { loadImage, replaceImage } from '../../../../../../utils/storage';
import { imageResponse, readImage, unauthorized } from '../../../../../utils';

type TParams = { params: Promise<{ id: string; bikeId: string }> };

export async function GET(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const row = isId(Number(bikeId)) && (await getBikePhoto(id, Number(bikeId)));
  const photo = row && (await loadImage(row));
  if (!photo) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return imageResponse(photo);
}

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const image = await readImage(request, BIKE_PHOTO_MAX_BYTES);
  if (image instanceof NextResponse) return image;

  if (
    !isId(Number(bikeId)) ||
    !(await replaceImage('bikes', image, (stored) => setBikePhoto(id, Number(bikeId), stored)))
  )
    return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  if (isId(Number(bikeId)))
    await replaceImage('bikes', null, () => setBikePhoto(id, Number(bikeId), null));

  return new NextResponse(null, { status: 204 });
}
