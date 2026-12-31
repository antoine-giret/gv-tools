import { NextRequest, NextResponse } from 'next/server';

import { getPublicAvatar } from '../../../../../utils/db';
import { isPublicId } from '../../../../../utils/public-profile';
import { getSignedInUserId } from '../../../../../utils/session';
import { loadImage } from '../../../../../utils/storage';
import { imageResponse } from '../../../../utils';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await params;
  const row = isPublicId(publicId)
    ? await getPublicAvatar(publicId, !!(await getSignedInUserId()))
    : undefined;
  if (!row) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return imageResponse(await loadImage(row));
}
