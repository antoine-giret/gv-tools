'use client';

import { XIcon } from '@phosphor-icons/react/ssr';
import { USERNAME_MAX_LENGTH } from '@repo/models';
import { useContext, useEffect, useId, useRef, useState } from 'react';

import { Button, IconButton, Input } from '../../../components';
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

// Mounted only while open
export function SearchDialog({ follows, onClose }: { follows: TFollow[]; onClose: () => void }) {
  const { signedInUser } = useContext(UserContext);
  const [username, setUsername] = useState('');
  const { mutate: search, data, error, isPending, reset } = useSearchUsers(signedInUser);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const trimmedUsername = username.trim();

  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby={titleId}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="flex flex-col gap-6">
        <h2 className="font-display text-xl font-semibold" id={titleId}>
          Rechercher une personne
        </h2>
        <form
          className="flex items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (trimmedUsername && !isPending) search(trimmedUsername);
          }}
          role="search"
        >
          {/* The text stops before the button */}
          <div className="relative min-w-0 flex-1 [&_input]:pr-control">
            <Input
              id="search-username"
              label="Pseudo exact"
              maxLength={USERNAME_MAX_LENGTH}
              onChange={setUsername}
              placeholder=""
              ref={inputRef}
              value={username}
            />
            {(username || data || error) && (
              <div className="absolute right-0 bottom-0">
                <IconButton
                  Icon={XIcon}
                  label="Effacer la recherche"
                  onClick={() => {
                    setUsername('');
                    reset();
                    inputRef.current?.focus();
                  }}
                />
              </div>
            )}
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
        <div className="flex justify-end">
          <Button label="Fermer" onClick={() => dialogRef.current?.close()} variant="text" />
        </div>
      </div>
    </dialog>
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
