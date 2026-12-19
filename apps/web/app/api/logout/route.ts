import { NextRequest, NextResponse } from 'next/server';

import { SESSION_COOKIE } from '../../utils/cookies';
import { deleteConnection, deleteSession, getSessionUserId } from '../../utils/db';

// The session cookies are httpOnly: only the server can revoke and clear them
export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    // Stops the scheduled syncs until the next sign-in
    const userId = await getSessionUserId(token);
    if (userId) await deleteConnection(userId);
    await deleteSession(token);
  }

  const response = new NextResponse(null, { status: 204 });
  // The other two were set by the versions that kept the user id and Geovelo token in cookies
  for (const name of [SESSION_COOKIE, 'authorization_token', 'user_id'])
    response.cookies.delete(name);

  return response;
}
