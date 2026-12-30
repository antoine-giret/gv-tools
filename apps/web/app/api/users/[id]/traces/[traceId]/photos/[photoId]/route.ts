import { after, NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../../../utils/commutes';
import { deleteTracePhoto, getTracePhoto, setPhotoHidden } from '../../../../../../../utils/db';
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

export async function PATCH(request: NextRequest, { params }: TParams) {
  const { id, traceId, photoId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as { isHidden?: unknown } | null;
  if (typeof body?.isHidden !== 'boolean')
    return NextResponse.json({ detail: 'Invalid photo.' }, { status: 400 });

  const found =
    isId(Number(traceId)) &&
    isId(Number(photoId)) &&
    (await setPhotoHidden(id, Number(traceId), Number(photoId), body.isHidden));
  if (!found) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return new NextResponse(null, { status: 204 });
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
