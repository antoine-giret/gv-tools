import { NextRequest, NextResponse } from 'next/server';

import { setCommuteOccurrenceEnabled } from '../../../../../utils/db';
import { syncInBackground } from '../../../../../utils/traces-sync';
import { unauthorized } from '../../../../utils';

// Validates ({ enabled: true }) or invalidates ({ enabled: false }) a commute, sent to Geovelo
// by the sync
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; occurrenceId: string }> },
) {
  const { id, occurrenceId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as { enabled?: unknown } | null;
  if (typeof body?.enabled !== 'boolean' || !/^\d{1,9}$/.test(occurrenceId))
    return NextResponse.json({ detail: 'Invalid occurrence.' }, { status: 400 });

  const updated = await setCommuteOccurrenceEnabled(id, Number(occurrenceId), body.enabled);
  if (!updated) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });
  syncInBackground(id);

  return new NextResponse(null, { status: 204 });
}
