import { NextRequest, NextResponse } from 'next/server';

import { AVATAR_MAX_BYTES } from '../../../../utils/avatar';
import { getAvatar, setAvatar } from '../../../../utils/db';
import { imageResponse, readImage, unauthorized } from '../../../utils';

type TParams = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const avatar = await getAvatar(id);
  if (!avatar) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return imageResponse({ data: avatar.avatar, type: avatar.avatarType });
}

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const image = await readImage(request, AVATAR_MAX_BYTES);
  if (image instanceof NextResponse) return image;

  await setAvatar(id, image);

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  await setAvatar(id, null);

  return new NextResponse(null, { status: 204 });
}
