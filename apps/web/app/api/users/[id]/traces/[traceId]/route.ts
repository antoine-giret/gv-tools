import { after, NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../utils/commutes';
import { deleteTrace, getTrace, type TTraceType, updateTrace } from '../../../../../utils/db';
import { purgeDeletedPhotos } from '../../../../../utils/storage';
import { syncInBackground, traceTypes } from '../../../../../utils/traces-sync';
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

export async function GET(request: NextRequest, { params }: TParams) {
  const { error, trace } = await findTrace(request, params);
  if (error) return error;

  return NextResponse.json({
    title: trace.title,
    type: trace.type,
    source: trace.source,
    start_datetime: trace.startedAt,
    end_datetime: trace.endedAt,
    distance: trace.distance,
    duration: trace.duration,
    geometry: trace.geometry,
    bike_id: trace.bikeId,
    is_public: trace.isPublic,
    public_id: trace.publicId,
    photos: trace.photos,
  });
}

// Saved here, then sent to Geovelo by the sync
export async function PATCH(request: NextRequest, { params }: TParams) {
  const { error, id, trace } = await findTrace(request, params);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as {
    bikeId?: unknown;
    isPublic?: unknown;
    title?: unknown;
    type?: unknown;
  } | null;
  // Kept when missing: sent by a page opened before they existed
  const { bikeId = trace.bikeId, isPublic = trace.isPublic } = body ?? {};
  if (
    typeof body?.title !== 'string' ||
    body.title.length > 255 ||
    typeof body.type !== 'string' ||
    !traceTypes.includes(body.type) ||
    (bikeId !== null && !isId(bikeId)) ||
    typeof isPublic !== 'boolean'
  )
    return NextResponse.json({ detail: 'Invalid trace.' }, { status: 400 });

  await updateTrace(id, trace.id, {
    title: body.title.trim() || null,
    type: body.type as TTraceType,
    bikeId,
    isPublic,
  });
  syncInBackground(id);

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { error, id, trace } = await findTrace(request, params);
  if (error) return error;

  await deleteTrace(id, trace.id);
  after(purgeDeletedPhotos);
  syncInBackground(id);

  return new NextResponse(null, { status: 204 });
}
