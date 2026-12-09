import { NextRequest } from 'next/server';

import { proxyToGeovelo } from '../../../utils';

// v4, the v3 create endpoint answers permission_denied
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return proxyToGeovelo(
    request,
    id,
    `/v4/users/${encodeURIComponent(id)}/user_reference_trip_occurrences`,
  );
}
