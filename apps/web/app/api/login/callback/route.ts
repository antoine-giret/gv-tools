import { NextRequest, NextResponse } from 'next/server';

import { LOGIN_PENDING_COOKIE } from '../../../utils/cookies';
import { fetchGeovelo } from '../../utils';
import {
  finishSignIn,
  frontendUrl,
  getCurrentUserId,
  readPending,
  resolveSignIn,
  type TIdentity,
} from '../sign-in';

// The account the Geovelo sign-in redirected back with, once Geovelo confirmed the token
async function getIdentity(request: NextRequest): Promise<TIdentity | null> {
  const { searchParams } = request.nextUrl;
  const userId = searchParams.get('userId');
  const token = searchParams.get('authorizationToken')?.replace('Token ', '');
  if (!userId || !token) return null;

  const verification = await fetchGeovelo(`/v1/users/${encodeURIComponent(userId)}`, token).catch(
    () => null,
  );
  if (!verification?.ok) return null;

  const user = (await verification.json()) as {
    email?: string | null;
    username?: string;
    profile_picture?: string | null;
    created?: string;
  };

  return {
    provider: 'geovelo',
    id: userId,
    token,
    email: user.email ?? null,
    username: user.username ?? null,
    profilePicture: user.profile_picture ?? null,
    createdAt: user.created ?? null,
  };
}

export async function GET(request: NextRequest) {
  // A sign-in the browser did not start (e.g. a crafted link to someone else's account) is refused
  const pending = readPending(request);
  const identity = pending && (await getIdentity(request));

  if (!pending || !identity) {
    const response = NextResponse.redirect(
      frontendUrl(pending?.link ? '/dashboard/account?error=failed' : '/login', request),
    );
    response.cookies.delete({ name: LOGIN_PENDING_COOKIE, path: '/api/login' });

    return response;
  }

  const currentUserId = await getCurrentUserId(request, pending);

  return finishSignIn(
    request,
    await resolveSignIn(identity, currentUserId, pending.keepPrevious),
    currentUserId,
  );
}
