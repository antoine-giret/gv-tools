import { NextRequest } from 'next/server';

import { isChallenge } from '../../../../utils/app-sign-in';
import { APP_STATE_PREFIX, googleRedirectUri } from '../../../../utils/google';
import { completeSignIn, readPending, returnToApp, type TIdentity } from '../../sign-in';

// Exchanges the code for the account: read from Google itself, so no token to verify
async function getIdentity(code: string): Promise<TIdentity | null> {
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      redirect_uri: googleRedirectUri(),
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!tokenResponse.ok) return null;

  const { access_token } = (await tokenResponse.json()) as { access_token: string };
  const userResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${access_token}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!userResponse.ok) return null;

  const user = (await userResponse.json()) as {
    sub: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  return {
    provider: 'google',
    id: user.sub,
    email: user.email_verified && user.email ? user.email : null,
    username: user.name ?? null,
    profilePicture: user.picture ?? null,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code');
  const state = searchParams.get('state') ?? '';
  const readIdentity = async () =>
    code
      ? getIdentity(code).catch((err) => {
          console.error('Google sign-in failed', err);
          return null;
        })
      : null;

  const challenge = state.startsWith(APP_STATE_PREFIX) && state.slice(APP_STATE_PREFIX.length);
  if (challenge && isChallenge(challenge)) return returnToApp(await readIdentity(), challenge);

  const pending = readPending(request);

  // The state proves the browser started this sign-in itself
  return completeSignIn(
    request,
    pending,
    pending && state === pending.nonce ? await readIdentity() : null,
  );
}
