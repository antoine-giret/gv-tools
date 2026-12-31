import { NextRequest, NextResponse } from 'next/server';

import { deleteConnection, getUser } from '../../../../utils/db';
import { unauthorized } from '../../../utils';

// Unlinks Geovelo: the data stays, the syncs stop. Without an email or Google, nobody could sign in
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const user = await getUser(id);
  if (!user?.email && !user?.googleId)
    return NextResponse.json({ detail: 'No other sign-in.' }, { status: 409 });

  await deleteConnection(id);

  return new NextResponse(null, { status: 204 });
}
