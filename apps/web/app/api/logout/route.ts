import { NextRequest, NextResponse } from 'next/server';

import { SESSION_COOKIE } from '../../utils/cookies';
import { deleteSession } from '../../utils/db';

// The session cookies are httpOnly: only the server can revoke and clear them
export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  // Geovelo stays linked: the scheduled syncs go on as long as a session is recent
  if (token) await deleteSession(token);

  const response = new NextResponse(null, { status: 204 });
  // The other two were set by the versions that kept the user id and Geovelo token in cookies
  for (const name of [SESSION_COOKIE, 'authorization_token', 'user_id'])
    response.cookies.delete(name);

  return response;
}
