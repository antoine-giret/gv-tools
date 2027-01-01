'use client';

import { USERNAME_MAX_LENGTH } from '@repo/models';
import { useContext, useState } from 'react';

import { Button, Input } from '../../../components';
import { UserContext } from '../../../context';
import {
  getFollowError,
  useChangeFollow,
  useSearchUsers,
} from '../../../hooks/queries/use-follows';
import type { TPerson } from '../../../utils/feed';
import { ApiError } from '../../../utils/fetch-api';
import type { TFollow } from '../../../utils/follows';

import { Item, List } from './list';

export function Search({ follows }: { follows: TFollow[] }) {
  const { signedInUser } = useContext(UserContext);
  const [username, setUsername] = useState('');
  const { mutate: search, data, error, isPending } = useSearchUsers(signedInUser);
  const trimmedUsername = username.trim();

  return (
    <section aria-label="Rechercher une personne" className="flex flex-col gap-3">
      <form
        className="flex items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (trimmedUsername && !isPending) search(trimmedUsername);
        }}
        role="search"
      >
        <div className="min-w-0 flex-1">
          <Input
            id="search-username"
            label="Trouver une personne par son pseudo exact"
            maxLength={USERNAME_MAX_LENGTH}
            onChange={setUsername}
            placeholder=""
            value={username}
          />
        </div>
        <Button
          disabled={!trimmedUsername || isPending}
          label="Rechercher"
          loading={isPending}
          type="submit"
        />
      </form>
      {error && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          {error instanceof ApiError && error.status === 429
            ? 'Vous avez fait trop de recherches aujourd’hui. Réessayez demain.'
            : 'La recherche a échoué. Réessayez.'}
        </p>
      )}
      {data && (
        <>
          <p className="text-sm text-muted" role="status">
            {data.people.length === 0
              ? 'Personne ne porte exactement ce pseudo.'
              : data.hasMore
                ? 'Trop de personnes portent ce pseudo pour les afficher toutes. Demandez à la vôtre le lien de son profil.'
                : `${data.people.length} ${data.people.length > 1 ? 'personnes trouvées' : 'personne trouvée'}`}
          </p>
          {data.people.length > 0 && (
            <List>
              {data.people.map((person) => (
                <ResultItem follows={follows} key={person.publicId} person={person} />
              ))}
            </List>
          )}
          {data.people.length > 0 && signedInUser && !signedInUser.isPublic && (
            <p className="text-sm text-muted">
              Votre profil est privé, mais les personnes que vous demandez à suivre verront votre
              pseudo et votre avatar.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function ResultItem({ follows, person }: { follows: TFollow[]; person: TPerson }) {
  const { publicId } = person;
  const { signedInUser } = useContext(UserContext);
  const { mutate: change, isPending, error } = useChangeFollow(signedInUser, publicId);
  // Kept up to date by the requests, unlike the result of the search
  const links = follows.filter((follow) => follow.publicId === publicId);
  const followed = links.find(({ isFollower }) => !isFollower);
  const follower = links.find(({ isFollower }) => isFollower);

  return (
    <Item
      hasLink
      error={getFollowError(error)}
      person={person}
      text={
        followed
          ? followed.status === 'pending'
            ? 'Demande envoyée'
            : 'Vous suivez cette personne'
          : follower
            ? follower.status === 'pending'
              ? 'Souhaite vous suivre'
              : 'Vous suit'
            : undefined
      }
    >
      {!followed && (
        <Button
          disabled={isPending}
          label="Demander à suivre"
          onClick={() => change('ask')}
          size="sm"
        />
      )}
    </Item>
  );
}
