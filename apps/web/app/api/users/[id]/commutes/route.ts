import { NextRequest, NextResponse } from 'next/server';

import { parseCommute } from '../../../../utils/commutes';
import { addCommute, getCommutes } from '../../../../utils/db';
import { unauthorized } from '../../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  return NextResponse.json(await getCommutes(id));
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const commute = parseCommute(await request.json().catch(() => null));
  if (!commute?.startDate)
    return NextResponse.json({ detail: 'Invalid commute.' }, { status: 400 });

  await addCommute(id, commute);

  return new NextResponse(null, { status: 204 });
}
