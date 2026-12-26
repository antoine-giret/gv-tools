import { USERNAME_MAX_LENGTH } from '@repo/models';
import { NextRequest, NextResponse } from 'next/server';

import { getUser, setUsername } from '../../../utils/db';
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
    profile_picture: user.hasAvatar ? `/api/users/${user.id}/avatar?v=${user.avatarVersion}` : null,
    created: user.createdAt,
    first_trace_at: user.firstTraceAt,
    email: user.email,
    // Kept once unlinked: linking another account asks what to do with its data
    geovelo_id: user.geoveloId,
    geovelo_linked: user.geoveloLinked,
    google_linked: user.googleId !== null,
  });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as { username?: unknown } | null;
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  if (!username || username.length > USERNAME_MAX_LENGTH)
    return NextResponse.json({ detail: 'Invalid username.' }, { status: 400 });

  await setUsername(id, username);

  return new NextResponse(null, { status: 204 });
}
