import { NextRequest, NextResponse } from 'next/server';

import { parseBike } from '../../../../utils/bikes';
import { addBike, getBikes } from '../../../../utils/db';
import { unauthorized } from '../../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  return NextResponse.json(await getBikes(id));
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const bike = parseBike(await request.json().catch(() => null));
  if (!bike) return NextResponse.json({ detail: 'Invalid bike.' }, { status: 400 });

  await addBike(id, bike);

  return new NextResponse(null, { status: 201 });
}
