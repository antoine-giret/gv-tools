import { after, NextRequest, NextResponse } from 'next/server';

import { requestFollow, unfollow } from '../../../../../utils/db';
import { isPublicId } from '../../../../../utils/public-profile';
import { unauthorized } from '../../../../utils';
import { sendCommunityEmail } from '../../community-email';

type TContext = { params: Promise<{ id: string; publicId: string }> };

// Asks to follow this person
export async function PUT(request: NextRequest, { params }: TContext) {
  const { id, publicId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const result = isPublicId(publicId) ? await requestFollow(id, publicId) : 'not_found';
  if (result === 'not_found') return NextResponse.json({ detail: 'Not found.' }, { status: 404 });
  if (result === 'limited')
    return NextResponse.json({ detail: 'Too many requests.' }, { status: 429 });

  if (result.isNew) after(() => sendCommunityEmail(request, result.followedId, 'requested'));

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TContext) {
  const { id, publicId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  if (isPublicId(publicId)) await unfollow(id, publicId);

  return new NextResponse(null, { status: 204 });
}
