import { USERNAME_MAX_LENGTH } from '@repo/models';
import { NextRequest, NextResponse } from 'next/server';

import { searchUsers } from '../../../../utils/db';
import type { TUserSearch } from '../../../../utils/follows';
import { unauthorized } from '../../../utils';
import { getPerson } from '../feed/entries';

// Finds people by their exact username. Not a GET: it is counted, and the username stays out of the logs
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as { username?: unknown } | null;
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  if (!username || username.length > USERNAME_MAX_LENGTH)
    return NextResponse.json({ detail: 'Invalid username.' }, { status: 400 });

  const result = await searchUsers(id, username);
  if (result === 'limited')
    return NextResponse.json({ detail: 'Too many requests.' }, { status: 429 });

  return NextResponse.json({
    hasMore: result.hasMore,
    people: result.users.map(getPerson),
  } satisfies TUserSearch);
}
