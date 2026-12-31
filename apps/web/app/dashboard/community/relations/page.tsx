'use client';

import Link from 'next/link';
import { useContext } from 'react';

import { Avatar, Button, Card, Skeleton } from '../../../components';
import { ShareButton } from '../../../components/share-button';
import { UserContext } from '../../../context';
import PrivatePage from '../../../guards/private';
import { useChangeFollow, useFollows } from '../../../hooks/queries/use-follows';
import type { TFollow } from '../../../utils/follows';

type TPerson = Pick<TFollow, 'canView' | 'name' | 'profilePicture' | 'publicId'> & {
  isFollowed: boolean;
  isFollower: boolean;
};

// One row for each person, even when both follow each other
function getPeople(follows: TFollow[]) {
  const people = new Map<string, TPerson>();
  for (const { isFollower, status, ...profile } of follows) {
    if (status !== 'accepted') continue;
    const person = people.get(profile.publicId);
    people.set(profile.publicId, {
      ...profile,
      isFollowed: !isFollower || !!person?.isFollowed,
      isFollower: isFollower || !!person?.isFollower,
    });
  }

  return [...people.values()];
}

export default function RelationsPage() {
  const { signedInUser } = useContext(UserContext);
  const { data: follows, isError } = useFollows(signedInUser);
  const pending = follows?.filter(({ status }) => status === 'pending') ?? [];
  // Those to answer first
  const requests = [
    ...pending.filter(({ isFollower }) => isFollower),
    ...pending.filter(({ isFollower }) => !isFollower),
  ];
  const people = getPeople(follows ?? []);

  return (
    <PrivatePage>
      <div className="flex max-w-2xl flex-col gap-6">
        {/* The tab already says it on a phone */}
        <h1 className="font-display text-xl font-semibold text-muted max-md:sr-only">
          Mes relations
        </h1>
        {follows ? (
          <>
            {requests.length > 0 && (
              <Section id="requests" title="Demandes en attente">
                <List>
                  {requests.map((follow) => (
                    <RequestItem
                      follow={follow}
                      key={`${follow.publicId}-${follow.isFollower ? 'received' : 'sent'}`}
                    />
                  ))}
                </List>
              </Section>
            )}
            <Section id="people" title="Abonnés et abonnements">
              {people.length > 0 ? (
                <List>
                  {people.map((person) => (
                    <PersonItem key={person.publicId} person={person} />
                  ))}
                </List>
              ) : (
                <div className="flex flex-col items-start gap-3">
                  <p className="text-muted">
                    Vous ne suivez personne et personne ne vous suit. Partagez votre profil pour
                    recevoir des demandes, ou ouvrez celui d&apos;une autre personne pour lui en
                    envoyer une.
                  </p>
                  {signedInUser && (
                    <ShareButton
                      kind="profile"
                      label="Partager mon profil"
                      name={signedInUser.username}
                      path={`/u/${signedInUser.publicId}`}
                      userId={signedInUser.publicId}
                    />
                  )}
                </div>
              )}
            </Section>
          </>
        ) : isError ? (
          <p className="text-center" role="alert">
            Impossible de charger vos relations. Vérifiez votre connexion et réessayez.
          </p>
        ) : (
          <Skeleton height="h-80" variant="rounded" width="w-full" />
        )}
      </div>
    </PrivatePage>
  );
}

function Section({
  children,
  id,
  title,
}: {
  children: React.ReactNode;
  id: string;
  title: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3">
      <h2 className="font-display text-2xl font-semibold" id={`${id}-title`}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function List({ children }: { children: React.ReactNode }) {
  return (
    <Card>
      <ul className="flex flex-col divide-y divide-line">{children}</ul>
    </Card>
  );
}

function RequestItem({ follow }: { follow: TFollow }) {
  const { isFollower, name, publicId } = follow;
  const { signedInUser } = useContext(UserContext);
  const { mutate: change, isPending, isError } = useChangeFollow(signedInUser, publicId);

  return (
    <Item
      // The user already opened the profile of those they ask to follow
      hasLink={follow.canView || !isFollower}
      isError={isError}
      person={follow}
      text={isFollower ? 'Souhaite vous suivre' : 'Demande envoyée'}
    >
      {isFollower ? (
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
        // Its text, without a border, lines up with the button above
        <div className="-mr-3">
          <Button
            disabled={isPending}
            label="Annuler la demande"
            onClick={() => change('unfollow')}
            size="sm"
            variant="text"
          />
        </div>
      )}
    </Item>
  );
}

function PersonItem({ person }: { person: TPerson }) {
  const { canView, isFollowed, isFollower, name, publicId } = person;
  const { signedInUser } = useContext(UserContext);
  const { mutate: change, isPending, isError } = useChangeFollow(signedInUser, publicId);

  return (
    <Item
      hasLink={canView}
      isError={isError}
      person={person}
      text={
        isFollowed && isFollower
          ? 'Vous vous suivez mutuellement'
          : isFollower
            ? 'Vous suit'
            : 'Vous suivez cette personne'
      }
    >
      <div className="-mr-3 flex flex-wrap justify-end gap-2">
        {isFollower && (
          <Button
            disabled={isPending}
            label="Retirer"
            onClick={() => {
              if (window.confirm(`Retirer ${name} de vos abonnés ?`)) change('remove');
            }}
            size="sm"
            variant="text"
          />
        )}
        {isFollowed && (
          <Button
            disabled={isPending}
            label="Se désabonner"
            onClick={() => {
              if (
                window.confirm(
                  `Ne plus suivre ${name} ? Il faudra une nouvelle demande pour revenir.`,
                )
              )
                change('unfollow');
            }}
            size="sm"
            variant="text"
          />
        )}
      </div>
    </Item>
  );
}

function Item({
  children,
  hasLink,
  isError,
  person: { name, profilePicture, publicId },
  text,
}: {
  // The buttons
  children: React.ReactNode;
  // The profile of a follower may be private
  hasLink: boolean;
  isError: boolean;
  person: Pick<TFollow, 'name' | 'profilePicture' | 'publicId'>;
  text: string;
}) {
  return (
    <li className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar size="sm" src={profilePicture} />
          <div className="flex min-w-0 flex-col">
            {hasLink ? (
              <Link
                className="truncate rounded-sm font-semibold outline-offset-2 outline-accent hover:underline focus-visible:outline-2 pointer-coarse:py-3"
                href={`/u/${publicId}`}
              >
                {name}
              </Link>
            ) : (
              <span className="truncate font-semibold">{name}</span>
            )}
            <span className="text-sm text-muted">{text}</span>
          </div>
        </div>
        <div aria-label={name} className="ml-auto flex flex-wrap justify-end gap-2" role="group">
          {children}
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
