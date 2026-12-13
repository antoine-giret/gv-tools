import { NextRequest, NextResponse } from 'next/server';

import { setOccurrenceEnabled } from '../../../../../utils/commutes';
import { AUTHORIZATION_COOKIE } from '../../../../../utils/cookies';
import { GeoveloSyncError } from '../../../../../utils/traces-sync';
import { unauthorized } from '../../../../utils';

// Validates ({ enabled: true }) or invalidates ({ enabled: false }) a commute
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

  try {
    const updated = await setOccurrenceEnabled(
      id,
      request.cookies.get(AUTHORIZATION_COOKIE)?.value || '',
      Number(occurrenceId),
      body.enabled,
    );
    if (!updated) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    console.error('Commute occurrence update failed', err);

    const status = err instanceof GeoveloSyncError && err.status === 401 ? 401 : 502;
    return NextResponse.json({ detail: 'Commute occurrence update failed.' }, { status });
  }
}
