'use client';

import { PathIcon, UsersThreeIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useContext } from 'react';

import { Avatar, Button, Skeleton } from '../../components';
import { ShareButton } from '../../components/share-button';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import { useFeed } from '../../hooks/queries/use-feed';
import { useFollows } from '../../hooks/queries/use-follows';
import { TraceLink, TripLink } from '../../u/cards';
import type { TFeedEntry } from '../../utils/feed';
import { PublicPhotoGallery } from '../traces/photo-gallery';

export default function FeedPage() {
  const { signedInUser } = useContext(UserContext);
  const { data: follows, isError: followsFailed } = useFollows(signedInUser);
  const { data, fetchNextPage, hasNextPage, isError, isFetchingNextPage, isFetchNextPageError } =
    useFeed(signedInUser);
  const entries = data?.pages.flatMap((page) => page.entries) ?? [];
  const followsNobody = follows?.every(
    ({ isFollower, status }) => isFollower || status === 'pending',
  );

  return (
    <PrivatePage>
      <div className="flex max-w-2xl flex-col gap-6">
        {/* The tab already says it on a phone */}
        <h1 className="font-display text-xl font-semibold text-muted max-md:sr-only">
          Fil d&apos;actualité
        </h1>
        {/* Both at once: the invitation would push the entries down */}
        {data && (follows || followsFailed) ? (
          <>
            {followsNobody ? (
              <FollowPrompt />
            ) : (
              entries.length === 0 && (
                <div className="flex flex-col items-center gap-3 py-12">
                  <PathIcon aria-hidden="true" className="size-12 text-muted" />
                  <p className="text-center font-display text-2xl font-semibold">
                    Aucune sortie partagée pour l&apos;instant
                  </p>
                </div>
              )
            )}
            {entries.length > 0 && (
              <ul className="flex flex-col gap-8">
                {entries.map((entry) => (
                  <FeedItem
                    entry={entry}
                    key={entry.kind === 'trace' ? entry.trace.publicId : entry.trip.publicId}
                  />
                ))}
              </ul>
            )}
            {isFetchNextPageError && (
              <p className="text-center" role="alert">
                Impossible de charger la suite. Vérifiez votre connexion et réessayez.
              </p>
            )}
            {hasNextPage && (
              <div className="self-center">
                <Button
                  disabled={isFetchingNextPage}
                  label="Voir plus"
                  loading={isFetchingNextPage}
                  onClick={() => void fetchNextPage()}
                  variant="outlined"
                />
              </div>
            )}
          </>
        ) : isError ? (
          <p className="text-center" role="alert">
            Impossible de charger le fil d&apos;actualité. Vérifiez votre connexion et réessayez.
          </p>
        ) : (
          <Skeleton height="h-80" variant="rounded" width="w-full" />
        )}
      </div>
    </PrivatePage>
  );
}

function FollowPrompt() {
  const { signedInUser } = useContext(UserContext);

  return (
    <section className="flex flex-col items-center gap-6 py-12">
      <div className="flex flex-col items-center gap-3">
        <UsersThreeIcon aria-hidden="true" className="size-12 text-muted" />
        <div className="flex flex-col items-center gap-1">
          <h2 className="text-center font-display text-2xl font-semibold">
            Suivez des cyclistes pour voir leurs sorties ici
          </h2>
          <p className="text-center text-muted">
            Ouvrez le lien de leur profil et envoyez-leur une demande. Partagez aussi le vôtre pour
            qu&apos;ils puissent vous suivre.
          </p>
        </div>
      </div>
      {signedInUser && (
        <ShareButton
          kind="profile"
          label="Partager mon profil"
          name={signedInUser.username}
          path={`/u/${signedInUser.publicId}`}
          userId={signedInUser.publicId}
        />
      )}
    </section>
  );
}

function FeedItem({ entry }: { entry: TFeedEntry }) {
  const { author, photoIds } = entry;
  const profilePath = `/u/${author.publicId}`;

  return (
    <li className="flex flex-col gap-3">
      <Link
        className="flex min-w-0 items-center gap-3 self-start rounded-sm font-semibold outline-offset-2 outline-accent hover:underline focus-visible:outline-2"
        href={profilePath}
      >
        <Avatar src={author.profilePicture} />
        <span className="min-w-0 break-words">{author.name}</span>
      </Link>
      {/* The cards fill the height of their parent: not the one of the whole item */}
      <div>
        {entry.kind === 'trace' ? (
          <TraceLink href={`${profilePath}/traces/${entry.trace.publicId}`} trace={entry.trace} />
        ) : (
          <TripLink
            color={entry.trip.color}
            href={`${profilePath}/trips/${entry.trip.publicId}`}
            stagesCount={entry.trip.stagesCount}
            summary={entry.trip.summary}
            title={entry.trip.title}
          />
        )}
      </div>
      {photoIds.length > 0 && (
        <PublicPhotoGallery
          className="shrink-0 overflow-x-auto"
          label={entry.kind === 'trace' ? 'Photos de la trace' : 'Photos du voyage'}
          photoIds={photoIds}
          userId={author.publicId}
        />
      )}
    </li>
  );
}
