import { NextRequest, NextResponse } from 'next/server';

import { writeGeovelo } from '../../../../../utils/commutes';
import { AUTHORIZATION_COOKIE } from '../../../../../utils/cookies';
import { deleteTrace, getTrace, type TTraceType, updateTrace } from '../../../../../utils/db';
import { GeoveloSyncError, TRACE_TYPES } from '../../../../../utils/traces-sync';
import { unauthorized } from '../../../../utils';

type TParams = { params: Promise<{ id: string; traceId: string }> };

async function findTrace(request: NextRequest, params: TParams['params']) {
  const { id, traceId } = await params;
  const error = await unauthorized(request, id);
  if (error) return { error };

  const trace = /^\d{1,9}$/.test(traceId) ? await getTrace(id, Number(traceId)) : undefined;
  if (!trace) return { error: NextResponse.json({ detail: 'Not found.' }, { status: 404 }) };

  return { id, trace };
}

const geoveloError = (err: unknown, detail: string) => {
  console.error(detail, err);

  const status = err instanceof GeoveloSyncError && err.status === 401 ? 401 : 502;
  return NextResponse.json({ detail }, { status });
};

export async function GET(request: NextRequest, { params }: TParams) {
  const { error, trace } = await findTrace(request, params);
  if (error) return error;

  return NextResponse.json({
    title: trace.title,
    type: trace.type,
    start_datetime: trace.startedAt,
    end_datetime: trace.endedAt,
    distance: trace.distance,
    duration: trace.duration,
    geometry: trace.geometry,
  });
}

const geoveloLabels = Object.fromEntries(
  Object.entries(TRACE_TYPES).map(([label, type]) => [type, label]),
) as Record<TTraceType, string>;

// Written on Geovelo first: the sync would otherwise bring the old values back
export async function PATCH(request: NextRequest, { params }: TParams) {
  const { error, id, trace } = await findTrace(request, params);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as { title?: unknown; type?: unknown };
  if (
    typeof body?.title !== 'string' ||
    body.title.length > 255 ||
    typeof body.type !== 'string' ||
    !(body.type in geoveloLabels)
  )
    return NextResponse.json({ detail: 'Invalid trace.' }, { status: 400 });

  const title = body.title.trim();
  const type = body.type as TTraceType;

  try {
    await writeGeovelo(
      `/v6/users/${encodeURIComponent(id)}/traces/${trace.externalId}`,
      request.cookies.get(AUTHORIZATION_COOKIE)?.value || '',
      'PATCH',
      { title, label: geoveloLabels[type] },
    );
  } catch (err) {
    return geoveloError(err, 'Trace update failed.');
  }

  await updateTrace(id, trace.id, { title: title || null, type });

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { error, id, trace } = await findTrace(request, params);
  if (error) return error;

  try {
    await writeGeovelo(
      `/v6/users/${encodeURIComponent(id)}/traces/${trace.externalId}`,
      request.cookies.get(AUTHORIZATION_COOKIE)?.value || '',
      'DELETE',
    );
  } catch (err) {
    // Already deleted on Geovelo: only the stored copy is left
    if (!(err instanceof GeoveloSyncError && err.status === 404))
      return geoveloError(err, 'Trace deletion failed.');
  }

  await deleteTrace(id, trace.id);

  return new NextResponse(null, { status: 204 });
}
