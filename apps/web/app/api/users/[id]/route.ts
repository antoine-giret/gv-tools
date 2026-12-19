import { NextRequest, NextResponse } from 'next/server';

import { getUser } from '../../../utils/db';
import { unauthorized } from '../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const user = await getUser(id);

  if (!user) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return NextResponse.json({
    id: Number(user.id),
    username: user.username,
    profile_picture: user.profilePicture,
    created: user.createdAt,
    email: user.email,
    // Kept once unlinked: linking another account asks what to do with its data
    geovelo_id: user.geoveloId,
    geovelo_linked: user.geoveloLinked,
    google_linked: user.googleId !== null,
  });
}
