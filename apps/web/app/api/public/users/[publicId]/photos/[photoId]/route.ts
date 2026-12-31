import { NextRequest, NextResponse } from 'next/server';

import { getPublicPhoto } from '../../../../../../utils/db';
import { isPublicId } from '../../../../../../utils/public-profile';
import { getSignedInUserId } from '../../../../../../utils/session';
import { loadImage } from '../../../../../../utils/storage';
import { imageResponse } from '../../../../../utils';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ photoId: string; publicId: string }> },
) {
  const { photoId, publicId } = await params;
  const thumbnail = request.nextUrl.searchParams.get('size') === 'thumbnail';
  const row =
    isPublicId(publicId) && isPublicId(photoId)
      ? await getPublicPhoto(publicId, photoId, thumbnail, await getSignedInUserId())
      : undefined;
  if (!row) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  // Not for long: it may be hidden later
  return imageResponse(await loadImage(row), 'private, max-age=3600');
}
