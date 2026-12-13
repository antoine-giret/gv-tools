import { after, NextRequest, NextResponse } from 'next/server';

import {
  AUTHORIZATION_COOKIE,
  LOGIN_PENDING_COOKIE,
  SESSION_COOKIE,
  USER_ID_COOKIE,
} from '../../../utils/cookies';
import {
  addOrUpdateUser,
  createSession,
  getTracesSyncedAt,
  saveConnection,
  SESSION_MAX_AGE_SECONDS,
} from '../../../utils/db';
import { syncTraces } from '../../../utils/traces-sync';
import { fetchGeovelo } from '../../utils';

// request.url carries the server's bind address (e.g. 0.0.0.0), not the host the cookies are set on
function frontendUrl(path: string, request: NextRequest) {
  return new URL(path, process.env.NEXT_PUBLIC_FRONTEND_URL || request.url);
}

export async function GET(request: NextRequest) {
  // A sign-in the browser did not start (e.g. a crafted link to someone else's account) is refused
  const response = request.cookies.has(LOGIN_PENDING_COOKIE)
    ? await signIn(request)
    : NextResponse.redirect(frontendUrl('/login', request));
  response.cookies.delete({ name: LOGIN_PENDING_COOKIE, path: '/api/login' });

  return response;
}

async function signIn(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const userId = searchParams.get('userId');
  const authorizationToken = searchParams.get('authorizationToken')?.replace('Token ', '');

  if (userId && authorizationToken) {
    const verification = await fetchGeovelo(
      `/v1/users/${encodeURIComponent(userId)}`,
      authorizationToken,
    ).catch(() => null);

    if (verification?.ok) {
      const user = (await verification.json()) as {
        username?: string;
        profile_picture?: string | null;
        created?: string;
      };

      await addOrUpdateUser({
        geoveloId: userId,
        username: user.username ?? null,
        profilePicture: user.profile_picture ?? null,
        createdAt: user.created ?? null,
      });

      await saveConnection(userId, authorizationToken);

      // First sign-in: fetch the whole history without delaying the redirect
      if (!(await getTracesSyncedAt(userId)))
        after(() =>
          syncTraces(userId, authorizationToken).catch((err) =>
            console.error('Traces sync failed', err),
          ),
        );

      const response = NextResponse.redirect(frontendUrl('/dashboard/stats', request));

      const cookieOptions = {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure: process.env.NODE_ENV === 'production',
        maxAge: SESSION_MAX_AGE_SECONDS,
        path: '/',
      };
      response.cookies.set(SESSION_COOKIE, await createSession(userId), cookieOptions);
      // The Geovelo token is only used by the API routes: never expose it to the browser
      response.cookies.set(AUTHORIZATION_COOKIE, authorizationToken, cookieOptions);
      response.cookies.set(USER_ID_COOKIE, userId, cookieOptions);

      return response;
    }
  }

  return NextResponse.redirect(frontendUrl('/login', request));
}
