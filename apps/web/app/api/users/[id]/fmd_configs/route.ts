import { NextRequest, NextResponse } from 'next/server';

import { addFmdConfig, getFmdConfigs } from '../../../../utils/db';
import { parseFmdConfig } from '../../../../utils/fmd';
import { unauthorized } from '../../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  return NextResponse.json(await getFmdConfigs(id));
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const config = parseFmdConfig(await request.json().catch(() => null));
  if (!config) return NextResponse.json({ detail: 'Invalid config.' }, { status: 400 });

  const created = await addFmdConfig(id, config);
  if (!created) return NextResponse.json({ detail: 'Overlapping config.' }, { status: 409 });

  return NextResponse.json(created, { status: 201 });
}
