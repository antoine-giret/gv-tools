import { after, NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../../../utils/commutes';
import { deleteTracePhoto, getTracePhoto } from '../../../../../../../utils/db';
import { loadImage, purgeDeletedPhotos } from '../../../../../../../utils/storage';
import { imageResponse, unauthorized } from '../../../../../../utils';

type TParams = { params: Promise<{ id: string; traceId: string; photoId: string }> };

export async function GET(request: NextRequest, { params }: TParams) {
  const { id, traceId, photoId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const thumbnail = request.nextUrl.searchParams.get('size') === 'thumbnail';
  const row =
    isId(Number(traceId)) &&
    isId(Number(photoId)) &&
    (await getTracePhoto(id, Number(traceId), Number(photoId), thumbnail));
  if (!row) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return imageResponse(await loadImage(row));
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id, traceId, photoId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  if (isId(Number(traceId)) && isId(Number(photoId))) {
    await deleteTracePhoto(id, Number(traceId), Number(photoId));
    after(purgeDeletedPhotos);
  }

  return new NextResponse(null, { status: 204 });
}
