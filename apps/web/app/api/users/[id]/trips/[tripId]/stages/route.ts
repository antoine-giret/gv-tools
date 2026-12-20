import { NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../../utils/commutes';
import { sortStages } from '../../../../../../utils/db';
import { parseIds } from '../../../../../../utils/trips';
import { unauthorized } from '../../../../../utils';

import { saveStageRequest } from './save-stage';

type TParams = { params: Promise<{ id: string; tripId: string }> };

export async function POST(request: NextRequest, { params }: TParams) {
  const { id, tripId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  return saveStageRequest(request, id, Number(tripId), null);
}

// Sets the order of the stages
export async function PATCH(request: NextRequest, { params }: TParams) {
  const { id, tripId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as { stageIds?: unknown } | null;
  const stageIds = parseIds(body?.stageIds, 1000);
  if (!stageIds || !isId(Number(tripId)))
    return NextResponse.json({ detail: 'Invalid stages.' }, { status: 400 });

  await sortStages(id, Number(tripId), stageIds);

  return new NextResponse(null, { status: 204 });
}
