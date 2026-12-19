import { NextRequest, NextResponse } from 'next/server';

import { deleteConnection, getGeoveloAccount, getTracesSyncedAt } from '../../../../utils/db';
import { GeoveloSyncError, getTracesSyncProgress, syncTraces } from '../../../../utils/traces-sync';
import { unauthorized } from '../../../utils';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  // Without Geovelo, the data stored so far is all there is
  const account = await getGeoveloAccount(id);
  if (!account)
    return NextResponse.json({
      traces_synced_at: ((await getTracesSyncedAt(id)) ?? new Date()).toISOString(),
    });

  try {
    const tracesSyncedAt = await syncTraces(account);

    return NextResponse.json({ traces_synced_at: tracesSyncedAt.toISOString() });
  } catch (err) {
    // Geovelo refused the token: it has to be linked again, the user stays signed in
    if (err instanceof GeoveloSyncError && err.status === 401) {
      await deleteConnection(id);
      return NextResponse.json({ detail: 'Geovelo is not linked.' }, { status: 409 });
    }

    console.error('Traces sync failed', err);
    return NextResponse.json({ detail: 'Traces sync failed.' }, { status: 502 });
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  return NextResponse.json({ progress: getTracesSyncProgress(id) });
}
