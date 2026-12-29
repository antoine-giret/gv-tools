import { NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../../utils/commutes';
import { addTracePhoto, getTrace } from '../../../../../../utils/db';
import { deleteImage, storeImage } from '../../../../../../utils/storage';
import {
  PHOTO_MAX_BYTES,
  PHOTOS_MAX,
  THUMBNAIL_MAX_BYTES,
} from '../../../../../../utils/trace-photos';
import { checkImage, unauthorized } from '../../../../../utils';

type TParams = { params: Promise<{ id: string; traceId: string }> };

const notFound = () => NextResponse.json({ detail: 'Not found.' }, { status: 404 });

async function readFile(file: FormDataEntryValue | null | undefined, maxBytes: number) {
  if (!(file instanceof File))
    return NextResponse.json({ detail: 'Missing image.' }, { status: 400 });

  return checkImage({ data: Buffer.from(await file.arrayBuffer()), type: file.type }, maxBytes);
}

// The photo and its thumbnail, both made by the browser
export async function POST(request: NextRequest, { params }: TParams) {
  const { id, traceId: traceIdParam } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const traceId = Number(traceIdParam);
  const trace = isId(traceId) && (await getTrace(id, traceId));
  if (!trace) return notFound();
  // shortcut: simultaneous requests can exceed the maximum, lock the trace if it ever matters
  if (trace.photoIds.length >= PHOTOS_MAX)
    return NextResponse.json({ detail: 'Too many photos.' }, { status: 409 });

  const form = await request.formData().catch(() => null);
  const photo = await readFile(form?.get('photo'), PHOTO_MAX_BYTES);
  if (photo instanceof NextResponse) return photo;
  const thumbnail = await readFile(form?.get('thumbnail'), THUMBNAIL_MAX_BYTES);
  if (thumbnail instanceof NextResponse) return thumbnail;

  // Missing when sent by a page opened before the date was added
  const takenAt = new Date(String(form?.get('takenAt')));

  const storedPhoto = await storeImage('traces', photo);
  let added = false;
  let thumbnailKey: string | undefined;
  try {
    const storedThumbnail = await storeImage('traces', thumbnail);
    thumbnailKey = storedThumbnail.key;
    added = await addTracePhoto(
      id,
      traceId,
      storedPhoto,
      storedThumbnail,
      isNaN(takenAt.getTime()) ? null : takenAt,
    );
  } finally {
    if (!added) await Promise.all([deleteImage(storedPhoto.key), deleteImage(thumbnailKey)]);
  }
  // Deleted meanwhile
  if (!added) return notFound();

  return new NextResponse(null, { status: 204 });
}
