import { NextRequest, NextResponse } from 'next/server';

import { AUTHORIZATION_COOKIE, SESSION_COOKIE, USER_ID_COOKIE } from '../../utils/cookies';
import { deleteConnection, deleteSession, getSessionGeoveloId } from '../../utils/db';

// The session cookies are httpOnly: only the server can revoke and clear them
export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    // Stops the scheduled syncs until the next sign-in
    const geoveloId = await getSessionGeoveloId(token);
    if (geoveloId) await deleteConnection(geoveloId);
    await deleteSession(token);
  }

  const response = new NextResponse(null, { status: 204 });
  for (const name of [SESSION_COOKIE, AUTHORIZATION_COOKIE, USER_ID_COOKIE])
    response.cookies.delete(name);

  return response;
}
