import { NextRequest, NextResponse } from 'next/server';

import { AVATAR_MAX_BYTES } from '../../../../utils/avatar';
import { getAvatar, setAvatar } from '../../../../utils/db';
import { loadImage, replaceImage } from '../../../../utils/storage';
import { imageResponse, readImage, unauthorized } from '../../../utils';

type TParams = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const row = await getAvatar(id);
  const avatar = row && (await loadImage(row));
  if (!avatar) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return imageResponse(avatar);
}

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const image = await readImage(request, AVATAR_MAX_BYTES);
  if (image instanceof NextResponse) return image;

  await replaceImage('avatars', image, (stored) => setAvatar(id, stored));

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  await replaceImage('avatars', null, () => setAvatar(id, null));

  return new NextResponse(null, { status: 204 });
}
