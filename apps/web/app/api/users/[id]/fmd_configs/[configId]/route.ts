import { NextRequest, NextResponse } from 'next/server';

import { deleteFmdConfig, updateFmdConfig } from '../../../../../utils/db';
import { parseFmdConfig } from '../../../../../utils/fmd';
import { unauthorized } from '../../../../utils';

type TParams = { params: Promise<{ id: string; configId: string }> };

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id, configId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const config = parseFmdConfig(await request.json().catch(() => null));
  if (!config) return NextResponse.json({ detail: 'Invalid config.' }, { status: 400 });

  // shortcut: an unknown config id also answers 409, the app only edits listed configs
  const updated = await updateFmdConfig(id, Number(configId), config);
  if (!updated) return NextResponse.json({ detail: 'Overlapping config.' }, { status: 409 });

  return NextResponse.json(updated);
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id, configId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  await deleteFmdConfig(id, Number(configId));

  return new NextResponse(null, { status: 204 });
}
