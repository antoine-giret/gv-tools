import { NextRequest, NextResponse } from 'next/server';

import { getFeed } from '../../../../utils/db';
import type { TFeedEntry, TFeedPage } from '../../../../utils/feed';
import { simplifyLineString } from '../../../../utils/geometry';
import { getAvatarUrl, getPublicName, TIME_ZONE } from '../../../../utils/public-profile';
import { sortPhotos } from '../../../../utils/trace-photos';
import { getSummary } from '../../../../utils/trips';
import { unauthorized } from '../../../utils';

const PAGE_SIZE = 20;
// The others are on the page of the trip
const TRIP_PHOTOS_MAX = 10;
// In meters: about a pixel on the small map of a card, a trip being longer
const TRACE_TOLERANCE_M = 10;
const TRIP_TOLERANCE_M = 50;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const page = request.nextUrl.searchParams.get('page') ?? '1';
  if (!/^[1-9]\d{0,5}$/.test(page))
    return NextResponse.json({ detail: 'Invalid parameters.' }, { status: 400 });

  // One more tells whether there is a next page
  const rows = await getFeed(id, PAGE_SIZE + 1, (Number(page) - 1) * PAGE_SIZE);

  // Only what is shown is sent: neither the ids of the traces nor any time
  const entries = rows.slice(0, PAGE_SIZE).flatMap(({ author, trace, trip }): TFeedEntry[] => {
    const { publicId, username, ...avatar } = author;
    const shownAuthor = {
      name: getPublicName(username),
      profilePicture: getAvatarUrl(publicId, avatar),
      publicId,
    };

    if (trace) {
      const { geometry, photos, ...shownTrace } = trace;

      return [
        {
          author: shownAuthor,
          geometry: geometry && simplifyLineString(geometry, TRACE_TOLERANCE_M),
          kind: 'trace',
          photoIds: photos.map((photo) => photo.id),
          trace: shownTrace,
        },
      ];
    }

    if (!trip) return [];

    const lines = trip.stages.flatMap(({ traces }) =>
      traces.flatMap(({ geometry }) =>
        geometry ? [simplifyLineString(geometry, TRIP_TOLERANCE_M).coordinates] : [],
      ),
    );

    return [
      {
        author: shownAuthor,
        geometry: lines.length > 0 ? { type: 'MultiLineString', coordinates: lines } : null,
        kind: 'trip',
        photoIds: trip.stages
          .flatMap(({ traces }) => sortPhotos(traces.flatMap(({ photos }) => photos)))
          .slice(0, TRIP_PHOTOS_MAX)
          .map((photo) => photo.id),
        trip: {
          color: trip.color,
          publicId: trip.publicId,
          stagesCount: trip.stages.length,
          summary: getSummary(trip.stages, TIME_ZONE),
          title: trip.title,
        },
      },
    ];
  });

  return NextResponse.json({ entries, hasMore: rows.length > PAGE_SIZE } satisfies TFeedPage);
}
