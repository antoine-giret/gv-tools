import { NextRequest, NextResponse } from 'next/server';

import { isChallenge } from '../../../../utils/app-sign-in';
import { fetchGeovelo } from '../../../utils';
import { completeSignIn, readPending, returnToApp, type TIdentity } from '../../sign-in';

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

// The Android app adds its challenge to the path
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ challenge?: string[] }> },
) {
  const challenge = (await params).challenge?.[0];
  if (challenge)
    return isChallenge(challenge)
      ? returnToApp(await getIdentity(request), challenge)
      : NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  // A sign-in the browser did not start (e.g. a crafted link to someone else's account) is refused
  const pending = readPending(request);

  return completeSignIn(request, pending, pending && (await getIdentity(request)));
}
