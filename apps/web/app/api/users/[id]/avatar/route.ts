import { NextRequest, NextResponse } from 'next/server';

import { AVATAR_MAX_BYTES, AVATAR_TYPES } from '../../../../utils/avatar';
import { getAvatar, setAvatar } from '../../../../utils/db';
import { unauthorized } from '../../../utils';

type TParams = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const avatar = await getAvatar(id);
  if (!avatar) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return new NextResponse(new Uint8Array(avatar.avatar), {
    headers: {
      'Content-Type': avatar.avatarType,
      // The URL holds the avatar version
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

// The image is resized by the browser before it is sent
export async function PUT(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const type = request.headers.get('content-type') ?? '';
  if (!AVATAR_TYPES.includes(type))
    return NextResponse.json({ detail: 'Unsupported image type.' }, { status: 415 });
  if (Number(request.headers.get('content-length')) > AVATAR_MAX_BYTES)
    return NextResponse.json({ detail: 'Image too large.' }, { status: 413 });

  const data = Buffer.from(await request.arrayBuffer());
  if (data.length === 0 || data.length > AVATAR_MAX_BYTES)
    return NextResponse.json({ detail: 'Image too large.' }, { status: 413 });

  await setAvatar(id, { data, type });

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  await setAvatar(id, null);

  return new NextResponse(null, { status: 204 });
}
