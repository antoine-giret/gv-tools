import { NextRequest } from 'next/server';

import { proxyToGeovelo } from '../../../../../../utils';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; occurrenceId: string; tripId: string }> },
) {
  const { id, tripId, occurrenceId } = await params;

  return proxyToGeovelo(
    request,
    id,
    `/v3/users/${encodeURIComponent(id)}/reference_trips/${encodeURIComponent(tripId)}/occurrences/${encodeURIComponent(occurrenceId)}`,
  );
}

// Same proxy, without a body
export const DELETE = PUT;
