'use client';

import Link from 'next/link';
import { useContext } from 'react';

import { Avatar, Button, Card, Skeleton } from '../../components';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import { useChangeFollow, useFollows } from '../../hooks/queries/use-follows';
import type { TFollow } from '../../utils/follows';

export default function CommunityPage() {
  const { signedInUser } = useContext(UserContext);
  const { data: follows, isError } = useFollows(signedInUser);
  const followers = follows?.filter(({ isFollower }) => isFollower) ?? [];

  return (
    <PrivatePage>
      <div className="flex max-w-2xl flex-col gap-6">
        <h1 className="font-display text-xl font-semibold text-muted">Ma communauté</h1>
        {follows ? (
          <>
            <FollowSection
              empty="Aucune demande en attente."
              follows={followers.filter(({ status }) => status === 'pending')}
              id="requests"
              title="Demandes reçues"
            />
            <FollowSection
              empty="Vous ne suivez personne. Pour suivre quelqu'un, ouvrez le lien de son profil et envoyez-lui une demande."
              follows={follows.filter(({ isFollower }) => !isFollower)}
              id="following"
              title="Abonnements"
            />
            <FollowSection
              empty="Personne ne vous suit. Partagez votre profil depuis « Mon compte » pour recevoir des demandes."
              follows={followers.filter(({ status }) => status === 'accepted')}
              id="followers"
              title="Abonnés"
            />
          </>
        ) : isError ? (
          <p className="text-center" role="alert">
            Impossible de charger la communauté. Vérifiez votre connexion et réessayez.
          </p>
        ) : (
          <Skeleton height="h-80" variant="rounded" width="w-full" />
        )}
      </div>
    </PrivatePage>
  );
}

function FollowSection({
  empty,
  follows,
  id,
  title,
}: {
  empty: string;
  follows: TFollow[];
  id: string;
  title: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3">
      <h2 className="font-display text-2xl font-semibold" id={`${id}-title`}>
        {title}
      </h2>
      {follows.length > 0 ? (
        <Card>
          <ul className="flex flex-col divide-y divide-line">
            {follows.map((follow) => (
              <FollowItem follow={follow} key={follow.publicId} />
            ))}
          </ul>
        </Card>
      ) : (
        <p className="text-muted">{empty}</p>
      )}
    </section>
  );
}

function FollowItem({
  follow: { canView, isFollower, name, profilePicture, publicId, status },
}: {
  follow: TFollow;
}) {
  const { signedInUser } = useContext(UserContext);
  const { mutate: change, isPending, isError } = useChangeFollow(signedInUser, publicId);

  return (
    <li className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={profilePicture} />
          <div className="flex min-w-0 flex-col">
            {/* The profile of a follower may be private. The user already opened the ones they follow */}
            {canView || !isFollower ? (
              <Link
                className="truncate rounded-sm font-semibold outline-offset-2 outline-accent hover:underline focus-visible:outline-2 pointer-coarse:py-3"
                href={`/u/${publicId}`}
              >
                {name}
              </Link>
            ) : (
              <span className="truncate font-semibold">{name}</span>
            )}
            {!isFollower && status === 'pending' && (
              <span className="text-sm text-muted">Demande envoyée</span>
            )}
          </div>
        </div>
        <div aria-label={name} className="flex flex-wrap gap-2" role="group">
          {status === 'accepted' ? (
            <Button
              disabled={isPending}
              label={isFollower ? 'Retirer' : 'Se désabonner'}
              onClick={() => {
                if (
                  window.confirm(
                    isFollower
                      ? `Retirer ${name} de vos abonnés ?`
                      : `Ne plus suivre ${name} ? Il faudra une nouvelle demande pour revenir.`,
                  )
                )
                  change(isFollower ? 'remove' : 'unfollow');
              }}
              size="sm"
              variant="text"
            />
          ) : isFollower ? (
            <>
              <Button
                disabled={isPending}
                label="Refuser"
                onClick={() => {
                  if (window.confirm(`Refuser la demande de ${name} ? Ce choix est définitif.`))
                    change('remove');
                }}
                size="sm"
                variant="text"
              />
              <Button
                disabled={isPending}
                label="Accepter"
                onClick={() => change('accept')}
                size="sm"
              />
            </>
          ) : (
            <Button
              disabled={isPending}
              label="Annuler la demande"
              onClick={() => change('unfollow')}
              size="sm"
              variant="text"
            />
          )}
        </div>
      </div>
      {isError && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          La modification a échoué. Réessayez.
        </p>
      )}
    </li>
  );
}
