import { NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../../utils/commutes';
import { saveStage } from '../../../../../../utils/db';
import { parseStage } from '../../../../../../utils/trips';

// Once the user is authorized. A null stageId adds a stage
export async function saveStageRequest(
  request: NextRequest,
  userId: string,
  tripId: number,
  stageId: number | null,
) {
  const stage = parseStage(await request.json().catch(() => null));
  if (!stage) return NextResponse.json({ detail: 'Invalid stage.' }, { status: 400 });

  const result =
    isId(tripId) && (stageId === null || isId(stageId))
      ? await saveStage(userId, tripId, stageId, stage)
      : 'not_found';
  if (result === 'not_found') return NextResponse.json({ detail: 'Not found.' }, { status: 404 });
  if (result === 'unavailable_trace')
    return NextResponse.json({ detail: 'Trace deleted or already used.' }, { status: 409 });

  return new NextResponse(null, { status: 204 });
}
