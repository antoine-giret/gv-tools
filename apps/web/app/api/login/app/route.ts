import { NextRequest } from 'next/server';

import { readAppCode } from '../../../utils/app-sign-in';
import { completeSignIn, readPending, type TIdentity } from '../sign-in';

// Opened in the Android app once the browser is done with the provider
export async function GET(request: NextRequest) {
  const pending = readPending(request);
  const code = request.nextUrl.searchParams.get('code');

  return completeSignIn(
    request,
    pending,
    pending && code ? readAppCode<TIdentity>(code, pending.nonce) : null,
  );
}
