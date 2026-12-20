import { NextRequest, NextResponse } from 'next/server';

import { unauthorized } from '../../../utils';

// Searches a French address with the public IGN geocoder. Called from here so that it only
// gets the text, and with POST so that no address ends up in the access logs
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as { query?: unknown } | null;
  const query = typeof body?.query === 'string' ? body.query.trim() : '';
  // The lengths accepted by the geocoder
  if (query.length < 3 || query.length > 200)
    return NextResponse.json({ detail: 'Invalid query.' }, { status: 400 });

  try {
    const response = await fetch(
      `https://data.geopf.fr/geocodage/search?${new URLSearchParams({ q: query, limit: '5' })}`,
      { cache: 'no-store', signal: AbortSignal.timeout(10_000) },
    );
    if (!response.ok) throw new Error(`Geocoder responded ${response.status}`);

    const { features } = (await response.json()) as GeoJSON.FeatureCollection<
      GeoJSON.Point,
      { label: string }
    >;

    return NextResponse.json(
      features.map(({ geometry, properties }) => ({
        label: properties.label,
        point: geometry.coordinates,
      })),
    );
  } catch (err) {
    console.error('Address search failed', err);
    return NextResponse.json({ detail: 'Address search failed.' }, { status: 502 });
  }
}
