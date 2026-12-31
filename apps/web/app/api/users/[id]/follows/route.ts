import { NextRequest, NextResponse } from 'next/server';

import { getFollows } from '../../../../utils/db';
import type { TFollow } from '../../../../utils/follows';
import { getAvatarUrl, getPublicName } from '../../../../utils/public-profile';
import { unauthorized } from '../../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const follows = await getFollows(id);

  return NextResponse.json(
    follows.map(
      ({ canView, isFollower, publicId, status, username, ...avatar }): TFollow => ({
        canView,
        isFollower,
        name: getPublicName(username),
        profilePicture: getAvatarUrl(publicId, avatar),
        publicId,
        status,
      }),
    ),
  );
}
