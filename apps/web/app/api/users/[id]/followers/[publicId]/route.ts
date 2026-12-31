import { after, NextRequest, NextResponse } from 'next/server';

import { acceptFollower, removeFollower } from '../../../../../utils/db';
import { isPublicId } from '../../../../../utils/public-profile';
import { unauthorized } from '../../../../utils';
import { sendCommunityEmail } from '../../community-email';

type TContext = { params: Promise<{ id: string; publicId: string }> };

// Accepts the request of this person
export async function PUT(request: NextRequest, { params }: TContext) {
  const { id, publicId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const followerId = isPublicId(publicId) ? await acceptFollower(id, publicId) : undefined;
  if (!followerId) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  after(() => sendCommunityEmail(request, followerId, 'accepted'));

  return new NextResponse(null, { status: 204 });
}

// Refuses the request, or removes the follower
export async function DELETE(request: NextRequest, { params }: TContext) {
  const { id, publicId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  if (isPublicId(publicId)) await removeFollower(id, publicId);

  return new NextResponse(null, { status: 204 });
}
