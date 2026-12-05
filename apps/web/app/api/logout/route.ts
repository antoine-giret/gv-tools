import { NextRequest, NextResponse } from 'next/server';

import { AUTHORIZATION_COOKIE, SESSION_COOKIE, USER_ID_COOKIE } from '../../utils/cookies';
import { deleteSession } from '../../utils/db';

// The session cookies are httpOnly: only the server can revoke and clear them
export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);

  const response = new NextResponse(null, { status: 204 });
  for (const name of [SESSION_COOKIE, AUTHORIZATION_COOKIE, USER_ID_COOKIE])
    response.cookies.delete(name);

  return response;
}
