import { randomBytes } from 'node:crypto';

import { after, NextRequest, NextResponse } from 'next/server';

import { createAppCode, getChallenge } from '../../utils/app-sign-in';
import { copyAvatar } from '../../utils/avatar';
import { LOGIN_PENDING_COOKIE, SESSION_COOKIE } from '../../utils/cookies';
import {
  createSession,
  createUser,
  findUserByEmail,
  findUserByProvider,
  getSessionUserId,
  getTracesSyncedAt,
  getUser,
  linkGeovelo,
  linkGoogle,
  mergeUserInto,
  releaseGeoveloData,
  saveConnection,
  SESSION_MAX_AGE_SECONDS,
} from '../../utils/db';
import { getHomePath, isNativeApp } from '../../utils/native-app';
import { deleteImage, purgeDeletedPhotos } from '../../utils/storage';
import { syncTraces } from '../../utils/traces-sync';

const LOGIN_PENDING_MAX_AGE_SECONDS = 10 * 60;

// request.url carries the server's bind address (e.g. 0.0.0.0), not the host the cookies are set on
export function frontendUrl(path: string, request: NextRequest) {
  return new URL(path, process.env.NEXT_PUBLIC_FRONTEND_URL || request.url);
}

type TPending = { nonce: string; link: boolean; keepPrevious: boolean | null };

// Redirects to the provider. ?mode=link links it to the signed-in user, ?previous=keep|delete
// says what to do with the data of another Geovelo account linked before.
// The Android app opens the provider in the browser, which then gets the challenge
export function startSignIn(
  request: NextRequest,
  providerUrl: (nonce: string, challenge: string | null) => URL,
) {
  const { searchParams } = request.nextUrl;
  const previous = searchParams.get('previous');
  const pending: TPending = {
    nonce: randomBytes(16).toString('hex'),
    link: searchParams.get('mode') === 'link',
    keepPrevious: previous === 'keep' ? true : previous === 'delete' ? false : null,
  };

  const response = NextResponse.redirect(
    providerUrl(
      pending.nonce,
      isNativeApp(request.headers.get('user-agent') ?? '') ? getChallenge(pending.nonce) : null,
    ),
  );
  // Sent back on the top-level redirect from the provider thanks to sameSite lax
  response.cookies.set(LOGIN_PENDING_COOKIE, JSON.stringify(pending), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: LOGIN_PENDING_MAX_AGE_SECONDS,
    path: '/api/login',
  });

  return response;
}

// The sign-in started by this browser, if any: proves a callback is not a crafted link
export function readPending(request: NextRequest): TPending | null {
  try {
    const pending = JSON.parse(request.cookies.get(LOGIN_PENDING_COOKIE)?.value ?? '') as TPending;

    return typeof pending?.nonce === 'string' ? pending : null;
  } catch {
    return null;
  }
}

export type TIdentity =
  | {
      provider: 'geovelo';
      id: string;
      token: string;
      createdAt: string | null;
    }
  | {
      provider: 'google';
      id: string;
      // Only when Google verified it: it links accounts
      email: string | null;
      username: string | null;
      profilePicture: string | null;
    };

export type TSignInError = 'already_linked' | 'failed';

async function attach(userId: string, identity: TIdentity) {
  if (identity.provider === 'google') {
    await linkGoogle(userId, { ...identity, googleId: identity.id });
    return;
  }

  await linkGeovelo(userId, { ...identity, geoveloId: identity.id });
  await saveConnection(userId, identity.token);

  // First sync of this account: fetch the whole history without delaying the redirect
  if (!(await getTracesSyncedAt(userId)))
    after(() =>
      syncTraces({ userId, geoveloId: identity.id, token: identity.token }).catch((err) =>
        console.error('Traces sync failed', err),
      ),
    );
}

// The user the identity signs in, linked to the signed-in user when there is one
export async function resolveSignIn(
  identity: TIdentity,
  currentUserId: string | null,
  keepPrevious: boolean | null,
): Promise<{ userId: string } | { error: TSignInError }> {
  const owner = await findUserByProvider(identity.provider, identity.id);

  if (!currentUserId) {
    // Geovelo only gives its traces: it can be linked, but does not sign in
    if (identity.provider === 'geovelo') return { error: 'failed' };

    const sameEmail = !owner && identity.email ? await findUserByEmail(identity.email) : undefined;
    // Not the one of a user who has another Google account
    const user = owner ?? (sameEmail?.googleId ? undefined : sameEmail);
    const userId =
      user?.id ?? (await createUser(identity.username, await copyAvatar(identity.profilePicture)));
    await attach(userId, identity);

    return { userId };
  }

  const current = await getUser(currentUserId);
  if (!current) return { error: 'failed' };

  if (!owner || owner.id === current.id) {
    if (identity.provider === 'geovelo' && current.geoveloId && current.geoveloId !== identity.id) {
      // The page asks first: without an answer, nothing is linked
      if (keepPrevious === null) return { error: 'failed' };
      await releaseGeoveloData(current.id, keepPrevious);
      after(purgeDeletedPhotos);
    }
    await attach(current.id, identity);

    return { userId: current.id };
  }

  // Two users to merge: refused when both have a Geovelo or a Google account
  if ((current.geoveloId && owner.geoveloId) || (current.googleId && owner.googleId))
    return { error: 'already_linked' };

  // The user holding the Geovelo data stays, with the email of the signed-in one
  const [from, into] = current.geoveloId ? [owner, current] : [current, owner];
  await deleteImage(await mergeUserInto(from.id, into.id, current.email));
  await attach(into.id, identity);

  return { userId: into.id };
}

// A link from the account page that no longer has a session is a plain sign-in, refused to Geovelo
export async function getCurrentUserId(request: NextRequest, pending: TPending) {
  if (!pending.link) return null;

  const token = request.cookies.get(SESSION_COOKIE)?.value;

  return token ? ((await getSessionUserId(token)) ?? null) : null;
}

export async function startSession(response: NextResponse, userId: string) {
  response.cookies.set(SESSION_COOKIE, await createSession(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: '/',
  });
}

// Redirects once signed in or linked, with a new session when the user changed
export async function finishSignIn(
  request: NextRequest,
  result: { userId: string } | { error: TSignInError },
  currentUserId: string | null,
) {
  let response: NextResponse;

  if ('error' in result)
    response = NextResponse.redirect(
      frontendUrl(
        `${currentUserId ? '/dashboard/account' : '/login'}?error=${result.error}`,
        request,
      ),
    );
  else {
    const userAgent = request.headers.get('user-agent') ?? '';
    const path = currentUserId ? '/dashboard/account' : getHomePath(userAgent);
    response = NextResponse.redirect(frontendUrl(path, request));

    if (result.userId !== currentUserId) await startSession(response, result.userId);
  }

  response.cookies.delete({ name: LOGIN_PENDING_COOKIE, path: '/api/login' });

  return response;
}

export async function completeSignIn(
  request: NextRequest,
  pending: TPending | null,
  identity: TIdentity | null,
) {
  if (!pending || !identity) {
    const response = NextResponse.redirect(
      frontendUrl(
        pending?.link ? '/dashboard/account?error=failed' : '/login?error=failed',
        request,
      ),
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

// In the browser: hands the identity to the Android app, which finishes the sign-in with its own
// cookies. The link is for the browsers that only open an app from a tap
export function returnToApp(identity: TIdentity | null, challenge: string) {
  const code = identity && createAppCode(identity, challenge);
  // Without a code the app shows the error. Encoded, so safe in the page
  const url = `fr.monactivitevelo://login?code=${encodeURIComponent(code ?? '')}`;

  return new NextResponse(
    `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <meta http-equiv="refresh" content="0;url=${url}" />
    <title>Mon activité vélo</title>
  </head>
  <body style="font-family: system-ui, sans-serif; padding: 48px 24px; text-align: center">
    <p><a href="${url}">Revenir à l’application</a></p>
  </body>
</html>
`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
}
