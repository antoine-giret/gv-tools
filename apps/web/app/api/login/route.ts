import { NextRequest } from 'next/server';

import { startSignIn } from './sign-in';

export function GET(request: NextRequest) {
  return startSignIn(request, (_nonce, challenge) => {
    const url = new URL(`${process.env.NEXT_PUBLIC_GV_FRONTEND_URL}/fr/sign-in/`);
    url.searchParams.set(
      'redirect-url',
      `${process.env.NEXT_PUBLIC_FRONTEND_URL}/api/login/callback${challenge ? `/${challenge}` : ''}`,
    );
    url.searchParams.set('redirect-params', 'userId,authorizationToken');

    return url;
  });
}
