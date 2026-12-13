import { NextRequest, NextResponse } from 'next/server';

import { getCommutes } from '../../../../utils/db';
import { unauthorized } from '../../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  return NextResponse.json(await getCommutes(id));
}
