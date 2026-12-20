import { NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../../../utils/commutes';
import { deleteStage } from '../../../../../../../utils/db';
import { unauthorized } from '../../../../../../utils';
import { saveStageRequest } from '../save-stage';

type TParams = { params: Promise<{ id: string; stageId: string; tripId: string }> };

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id, tripId, stageId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  return saveStageRequest(request, id, Number(tripId), Number(stageId));
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id, tripId, stageId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  if (isId(Number(tripId)) && isId(Number(stageId)))
    await deleteStage(id, Number(tripId), Number(stageId));

  return new NextResponse(null, { status: 204 });
}
