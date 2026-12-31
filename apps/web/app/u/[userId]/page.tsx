import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Avatar } from '../../components/avatar';
import { ShareButton } from '../../components/share-button';
import { StatCard } from '../../components/stat-card';
import { statsMap } from '../../dashboard/stats/types';
import { getPublicTraces, getPublicTrips } from '../../utils/db';
import {
  findFollowProfile,
  findPublicUser,
  getAvatarUrl,
  getPublicName,
  TIME_ZONE,
} from '../../utils/public-profile';
import { getSignedInUserId } from '../../utils/session';
import { getSummary, sortTrips } from '../../utils/trips';
import { TraceLink, TripLink } from '../cards';
import { PublicContent } from '../public-content';

import { FollowButton } from './follow-button';

const PAGE_SIZE = 20;

const signedUpFormat = new Intl.DateTimeFormat('fr', {
  month: 'long',
  year: 'numeric',
  timeZone: TIME_ZONE,
});

const formatCount = (count: number, name: string) => `${name}${count > 1 ? 's' : ''}`;

type TProps = {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};

export async function generateMetadata({ params }: TProps): Promise<Metadata> {
  const [{ userId }, viewerId] = await Promise.all([params, getSignedInUserId()]);
  const [user, profile] = await Promise.all([
    findPublicUser(userId, viewerId),
    findFollowProfile(userId, viewerId),
  ]);
  if (!user) return profile ? { title: getPublicName(profile.username) } : {};

  const title = getPublicName(user.username);

  return {
    title,
    description: `${statsMap.distance.format(user.distance)} km à vélo, ${user.tracesCount} ${formatCount(user.tracesCount, 'trace')}.`,
  };
}

export default async function PublicProfilePage({ params, searchParams }: TProps) {
  const [{ userId }, { page: pageParam }, viewerId] = await Promise.all([
    params,
    searchParams,
    getSignedInUserId(),
  ]);
  const [user, profile] = await Promise.all([
    findPublicUser(userId, viewerId),
    findFollowProfile(userId, viewerId),
  ]);
  const followButton = profile && !profile.isOwn && (
    <FollowButton
      name={getPublicName(profile.username)}
      publicId={userId}
      status={profile.status}
    />
  );

  if (!user) {
    if (!profile) notFound();

    return (
      <PublicContent>
        <div className="flex items-center gap-4">
          <Avatar src={getAvatarUrl(userId, profile)} />
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="font-display text-2xl font-semibold break-words">
              {getPublicName(profile.username)}
            </h1>
            <p className="text-muted">
              Ce profil est privé : seuls ses abonnés voient ses traces et ses voyages.
            </p>
          </div>
        </div>
        {followButton}
      </PublicContent>
    );
  }

  const page = /^[1-9]\d{0,5}$/.test(`${pageParam}`) ? Number(pageParam) : 1;
  const [trips, rows] = await Promise.all([
    getPublicTrips(userId, viewerId),
    // One more tells whether there is a next page
    getPublicTraces(userId, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE, viewerId),
  ]);
  const traces = rows.slice(0, PAGE_SIZE);
  const { city, distance, signedUpAt, tracesCount, username } = user;

  return (
    <PublicContent>
      <div className="flex items-center gap-4">
        <Avatar src={getAvatarUrl(userId, user)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="font-display text-2xl font-semibold break-words">
            {getPublicName(username)}
          </h1>
          {city && <p className="break-words text-muted">{city}</p>}
          <p className="text-sm text-muted">Inscrit depuis {signedUpFormat.format(signedUpAt)}</p>
        </div>
        <ShareButton
          kind="profile"
          name={getPublicName(username)}
          path={`/u/${userId}`}
          userId={userId}
        />
      </div>
      {profile?.isOwn && !profile.isPublic && (
        <p className="text-muted">
          Votre profil est privé : seuls vos abonnés voient cette page. Les autres personnes
          connectées qui ont le lien voient votre pseudo et votre avatar, et peuvent demander à vous
          suivre.
        </p>
      )}
      {followButton}
      <div className="grid grid-cols-2 gap-x-6">
        <StatCard label="km" value={statsMap.distance.format(distance)} />
        <StatCard
          label={formatCount(tracesCount, 'trace')}
          value={statsMap.journeys.format(tracesCount)}
        />
      </div>
      {trips.length > 0 && page === 1 && (
        <section aria-labelledby="trips-title" className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-semibold text-muted" id="trips-title">
            Voyages
          </h2>
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {sortTrips(trips).map(({ color, publicId, stages, title }) => (
              <li key={publicId}>
                <TripLink
                  color={color}
                  href={`/u/${userId}/trips/${publicId}`}
                  stagesCount={stages.length}
                  summary={getSummary(stages, TIME_ZONE)}
                  title={title}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="traces-title" className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-semibold text-muted" id="traces-title">
          Traces publiques
        </h2>
        {traces.length > 0 ? (
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {traces.map((trace) => (
              <li key={trace.publicId}>
                <TraceLink href={`/u/${userId}/traces/${trace.publicId}`} trace={trace} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Aucune trace publique{page > 1 ? ' sur cette page' : ''}.</p>
        )}
        {(page > 1 || rows.length > PAGE_SIZE) && (
          <nav aria-label="Pages des traces" className="flex justify-between gap-3">
            {page > 1 ? (
              <PageLink href={`/u/${userId}?page=${page - 1}`} label="Plus récentes" />
            ) : (
              <span />
            )}
            {rows.length > PAGE_SIZE && (
              <PageLink href={`/u/${userId}?page=${page + 1}`} label="Plus anciennes" />
            )}
          </nav>
        )}
      </section>
    </PublicContent>
  );
}

function PageLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      className="flex items-center rounded-md font-semibold text-accent outline-offset-2 outline-accent hover:underline focus-visible:outline-2 pointer-coarse:min-h-11"
      href={href}
    >
      {label}
    </Link>
  );
}
