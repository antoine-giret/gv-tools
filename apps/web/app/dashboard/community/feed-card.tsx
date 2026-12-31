import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { Avatar, Card } from '../../components';
import { getActivity } from '../../hooks/queries/use-interactions';
import type { TFeedEntry } from '../../utils/feed';
import { formatNumber } from '../../utils/stats';
import { statsMap } from '../stats/types';
import { formatDuration, traceTypesLabels } from '../traces/format';
import { PublicPhotoGallery } from '../traces/photo-gallery';
import { formatDays } from '../trips/format';

import { Interactions } from './interactions';

// Heavy, and not needed to read the feed
const TraceMap = dynamic(
  () => import('../fmd/calendar/trace-map').then((module) => module.TraceMap),
  { ssr: false },
);

const DAY_MS = 24 * 60 * 60 * 1000;

type TStat = { label: string; value: string };

// What differs between a trace and a trip
function getContent(entry: TFeedEntry) {
  if (entry.kind === 'trace') {
    const { day, distance, duration, publicId, title, type } = entry.trace;

    return {
      color: undefined,
      details: [formatDays(day, day), traceTypesLabels[type ?? 'other']],
      path: `traces/${publicId}`,
      photosLabel: 'Photos de la trace',
      stats: [
        distance ? { label: 'Distance', value: `${statsMap.distance.format(distance)} km` } : null,
        duration ? { label: 'Durée', value: formatDuration(duration) } : null,
        distance && duration
          ? {
              label: 'Vitesse',
              value: `${formatNumber(Math.round((distance / duration) * 36) / 10)} km/h`,
            }
          : null,
      ],
      title,
    };
  }

  const {
    color,
    publicId,
    stagesCount,
    summary: { distance, endDate, startDate },
    title,
  } = entry.trip;
  const days =
    startDate && endDate
      ? Math.round((Date.parse(endDate) - Date.parse(startDate)) / DAY_MS) + 1
      : null;

  return {
    color,
    details: [formatDays(startDate, endDate), 'Voyage'],
    path: `trips/${publicId}`,
    photosLabel: 'Photos du voyage',
    stats: [
      distance ? { label: 'Distance', value: `${statsMap.distance.format(distance)} km` } : null,
      days ? { label: 'Durée', value: `${days} ${days > 1 ? 'jours' : 'jour'}` } : null,
      { label: stagesCount > 1 ? 'Étapes' : 'Étape', value: `${stagesCount}` },
    ],
    title,
  };
}

export function FeedCard({ commentsOpen, entry }: { commentsOpen?: boolean; entry: TFeedEntry }) {
  const { author, geometry, photoIds } = entry;
  const { color, details, path, photosLabel, stats, title } = getContent(entry);
  const profilePath = `/u/${author.publicId}`;
  const href = `${profilePath}/${path}`;
  const { kind, publicId } = getActivity(entry);

  return (
    <Card>
      <article className="flex flex-col gap-4 p-4">
        <div className="flex items-center gap-3">
          <Avatar size="sm" src={author.profilePicture} />
          <div className="flex min-w-0 flex-col">
            <Link
              className="truncate rounded-sm font-semibold outline-offset-2 outline-accent hover:underline focus-visible:outline-2"
              href={profilePath}
            >
              {author.name}
            </Link>
            {/* To find the comments again, or send them to another follower */}
            <Link
              className="rounded-sm text-sm text-muted outline-offset-2 outline-accent hover:underline focus-visible:outline-2"
              href={`/dashboard/community/${kind}/${publicId}`}
            >
              {details.filter(Boolean).join(' · ')}
            </Link>
          </div>
        </div>
        <h2 className="font-display text-2xl font-semibold break-words">
          <Link
            className={`rounded-sm outline-offset-2 outline-accent hover:underline focus-visible:outline-2 ${title ? '' : 'text-muted'}`}
            href={href}
          >
            {title || 'Sans titre'}
          </Link>
        </h2>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {stats
            .filter((stat): stat is TStat => stat !== null)
            .map(({ label, value }) => (
              <div className="flex flex-col" key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-display text-xl font-semibold">{value}</dd>
              </div>
            ))}
        </dl>
        {geometry && <CardMap color={color} geometry={geometry} href={href} />}
        {photoIds.length > 0 && (
          <PublicPhotoGallery
            className="shrink-0 overflow-x-auto"
            label={photosLabel}
            photoIds={photoIds}
            userId={author.publicId}
          />
        )}
        <Interactions defaultOpen={commentsOpen} entry={entry} />
      </article>
    </Card>
  );
}

// Only drawn around the screen: a browser keeps about 16 maps at once, and drops the oldest ones
function CardMap({
  color,
  geometry,
  href,
}: {
  color: string | undefined;
  geometry: NonNullable<TFeedEntry['geometry']>;
  href: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    if (!ref.current) return;

    const observer = new IntersectionObserver(
      (entries) => setIsNear(entries.at(-1)?.isIntersecting ?? false),
      { rootMargin: '300px' },
    );
    observer.observe(ref.current);

    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative isolate h-56 rounded-md bg-subtle sm:h-72" ref={ref}>
      {isNear && (
        <TraceMap className="h-full" color={color} geometry={geometry} interactive={false} />
      )}
      {/* Under the credits of the map, which hold links. The title already is the link to read */}
      <Link aria-hidden="true" className="absolute inset-0 z-1" href={href} tabIndex={-1} />
    </div>
  );
}
