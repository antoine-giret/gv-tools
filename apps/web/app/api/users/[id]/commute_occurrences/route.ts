import { NextRequest, NextResponse } from 'next/server';

import { createOccurrence } from '../../../../utils/commutes';
import { AUTHORIZATION_COOKIE } from '../../../../utils/cookies';
import { getCommuteOccurrences } from '../../../../utils/db';
import { dayRegex } from '../../../../utils/fmd';
import { GeoveloSyncError } from '../../../../utils/traces-sync';
import { parseBounds, unauthorized } from '../../../utils';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const bounds = parseBounds(request.nextUrl.searchParams);
  if (!bounds) return NextResponse.json({ detail: 'Invalid start or end.' }, { status: 400 });

  return NextResponse.json(await getCommuteOccurrences(id, bounds.startDate, bounds.endDate));
}

// Adds a commute on a day without any detected trip
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { commuteToWorkId, date, direction } = body ?? {};
  if (
    !Number.isInteger(commuteToWorkId) ||
    (commuteToWorkId as number) >= 2 ** 31 ||
    typeof date !== 'string' ||
    !dayRegex.test(date) ||
    (direction !== 'homeToWork' && direction !== 'workToHome')
  )
    return NextResponse.json({ detail: 'Invalid occurrence.' }, { status: 400 });

  try {
    const created = await createOccurrence(
      id,
      request.cookies.get(AUTHORIZATION_COOKIE)?.value || '',
      { commuteId: commuteToWorkId as number, date, direction },
    );
    if (!created) return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    console.error('Commute occurrence creation failed', err);

    const status = err instanceof GeoveloSyncError && err.status === 401 ? 401 : 502;
    return NextResponse.json({ detail: 'Commute occurrence creation failed.' }, { status });
  }
}
