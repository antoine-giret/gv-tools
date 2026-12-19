import { NextRequest, NextResponse } from 'next/server';

import { googleRedirectUri, isGoogleEnabled } from '../../../utils/google';
import { startSignIn } from '../sign-in';

export function GET(request: NextRequest) {
  if (!isGoogleEnabled()) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return startSignIn(request, (nonce) => {
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = `${new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? '',
      redirect_uri: googleRedirectUri(),
      response_type: 'code',
      scope: 'openid email profile',
      state: nonce,
      prompt: 'select_account',
    })}`;

    return url;
  });
}
