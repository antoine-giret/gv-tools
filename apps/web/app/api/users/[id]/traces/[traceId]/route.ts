import { NextRequest } from 'next/server';

import { proxyToGeovelo } from '../../../../utils';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; traceId: string }> },
) {
  const { id, traceId } = await params;

  return proxyToGeovelo(
    request,
    id,
    `/v6/users/${encodeURIComponent(id)}/traces/${encodeURIComponent(traceId)}`,
  );
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; traceId: string }> },
) {
  const { id, traceId } = await params;

  return proxyToGeovelo(
    request,
    id,
    `/v6/users/${encodeURIComponent(id)}/traces/${encodeURIComponent(traceId)}`,
  );
}
