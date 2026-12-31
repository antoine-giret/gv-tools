import type { getFeed } from '../../../../utils/db';
import type { TFeedEntry, TPerson } from '../../../../utils/feed';
import { simplifyLineString } from '../../../../utils/geometry';
import { getAvatarUrl, getPublicName, TIME_ZONE } from '../../../../utils/public-profile';
import { sortPhotos } from '../../../../utils/trace-photos';
import { getSummary } from '../../../../utils/trips';

// The others are on the page of the trip
const TRIP_PHOTOS_MAX = 10;
// In meters: about a pixel on the small map of a card, a trip being longer
const TRACE_TOLERANCE_M = 10;
const TRIP_TOLERANCE_M = 50;

type TRows = Awaited<ReturnType<typeof getFeed>>;

export const getPerson = ({ publicId, username, ...avatar }: TRows[number]['author']): TPerson => ({
  name: getPublicName(username),
  profilePicture: getAvatarUrl(publicId, avatar),
  publicId,
});

// Only what is shown is sent: neither the ids of the traces nor any time
export function getFeedEntries(rows: TRows) {
  return rows.flatMap(({ author, interactions, trace, trip }): TFeedEntry[] => {
    const shownAuthor = getPerson(author);

    if (trace) {
      const { geometry, photos, ...shownTrace } = trace;

      return [
        {
          author: shownAuthor,
          geometry: geometry && simplifyLineString(geometry, TRACE_TOLERANCE_M),
          interactions,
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
        interactions,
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
}
