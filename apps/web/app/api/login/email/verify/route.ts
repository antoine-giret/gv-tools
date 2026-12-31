import { NextRequest, NextResponse } from 'next/server';

import { EMAIL_CODE_COOKIE } from '../../../../utils/cookies';
import { createUser, findUserByEmail, takeSignInCode } from '../../../../utils/db';
import { startSession } from '../../sign-in';

// Signs in with the code received, after creating the account of a sign-up
export async function POST(request: NextRequest) {
  const token = request.cookies.get(EMAIL_CODE_COOKIE)?.value;
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  if (typeof body?.code !== 'string' || !/^\d{6}$/.test(body.code))
    return NextResponse.json({ detail: 'Wrong code.' }, { status: 400 });

  const result = token ? await takeSignInCode(token, body.code) : ({ error: 'expired' } as const);
  if ('error' in result)
    return result.error === 'wrong'
      ? NextResponse.json({ detail: 'Wrong code.' }, { status: 400 })
      : NextResponse.json({ detail: 'Code no longer valid.' }, { status: 410 });

  const { email, username } = result;
  const userId =
    (await findUserByEmail(email))?.id ?? (username && (await createUser(username, null, email)));
  // Signing in without an account: this code was never sent, but guessed
  if (!userId) return NextResponse.json({ detail: 'Wrong code.' }, { status: 400 });

  const response = new NextResponse(null, { status: 204 });
  await startSession(response, userId);
  response.cookies.delete({ name: EMAIL_CODE_COOKIE, path: '/api/login' });

  return response;
}
