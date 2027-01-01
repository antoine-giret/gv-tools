'use client';

import { PencilSimpleIcon } from '@phosphor-icons/react/ssr';
import { CITY_MAX_LENGTH, TUser, USERNAME_MAX_LENGTH } from '@repo/models';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { Avatar, Button, Card, Checkbox, IconButton, ImagePicker, Input } from '../../components';
import { ApiError, fetchApi } from '../../utils/fetch-api';

const AVATAR_SIZE = 256;

// Center crop to a small square: keeps the upload well under the server limit
async function resizeAvatar(file: File) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  canvas
    .getContext('2d')
    ?.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE,
    );
  bitmap.close();

  // Browsers that cannot encode WebP fall back to PNG
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Image encoding failed'))),
      'image/webp',
      0.85,
    ),
  );
}

export function Profile({ user }: { user: TUser }) {
  const [editing, setEditing] = useState(false);

  return (
    <Card>
      {editing ? (
        <ProfileForm onClose={() => setEditing(false)} user={user} />
      ) : (
        <div className="relative flex items-center gap-4 p-6 xl:flex-col xl:text-center">
          <Avatar src={user.profilePicture} />
          <div className="flex min-w-0 flex-1 flex-col xl:w-full xl:flex-none">
            <span className="truncate font-semibold">{user.username}</span>
            {user.city && <span className="truncate text-muted">{user.city}</span>}
            {user.email && <span className="truncate text-muted">{user.email}</span>}
            <Link
              className="rounded-sm text-sm font-semibold text-accent underline outline-offset-2 outline-accent focus-visible:outline-2 pointer-coarse:py-3"
              href={`/u/${user.publicId}`}
            >
              {user.isPublic ? 'Voir mon profil public' : 'Voir et partager mon profil'}
            </Link>
          </div>
          <div className="shrink-0 xl:absolute xl:top-3 xl:right-3">
            <IconButton
              Icon={PencilSimpleIcon}
              label="Modifier le profil"
              onClick={() => setEditing(true)}
            />
          </div>
        </div>
      )}
    </Card>
  );
}

function ProfileForm({ user, onClose }: { onClose: () => void; user: TUser }) {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState(user.username ?? '');
  const [city, setCity] = useState(user.city ?? '');
  const [isPublic, setIsPublic] = useState(user.isPublic);
  const [communityEmails, setCommunityEmails] = useState(user.communityEmails);
  // undefined: unchanged, null: removed
  const [avatar, setAvatar] = useState<Blob | null>();
  const [readError, setReadError] = useState(false);
  const previewUrl = useMemo(() => (avatar ? URL.createObjectURL(avatar) : null), [avatar]);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const trimmedUsername = username.trim();
  const shownAvatar = avatar === undefined ? user.profilePicture : previewUrl;

  const {
    mutate: save,
    isPending,
    error,
  } = useMutation({
    mutationFn: async () => {
      const requests: Promise<Response>[] = [];

      if (
        trimmedUsername !== user.username ||
        city.trim() !== (user.city ?? '') ||
        isPublic !== user.isPublic ||
        communityEmails !== user.communityEmails
      )
        requests.push(
          fetchApi(`/api/users/${user.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: trimmedUsername, city, communityEmails, isPublic }),
          }),
        );
      if (avatar === null)
        requests.push(fetchApi(`/api/users/${user.id}/avatar`, { method: 'DELETE' }));
      else if (avatar)
        requests.push(
          fetchApi(`/api/users/${user.id}/avatar`, {
            method: 'PUT',
            headers: { 'Content-Type': avatar.type },
            body: avatar,
          }),
        );

      await Promise.all(requests);
    },
    onSuccess: onClose,
    // One change may have been saved even if the other failed
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['user', user.id] }),
  });

  async function pickAvatar(file: File | undefined) {
    if (!file) return;

    try {
      setAvatar(await resizeAvatar(file));
      setReadError(false);
    } catch {
      setReadError(true);
    }
  }

  return (
    <form
      className="flex flex-col gap-4 p-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (trimmedUsername && !isPending) save();
      }}
    >
      <div className="flex flex-wrap items-center gap-4">
        <Avatar src={shownAvatar} />
        <ImagePicker label="Choisir une image" onPick={([file]) => void pickAvatar(file)} />
        {shownAvatar && (
          <Button label="Supprimer l'avatar" onClick={() => setAvatar(null)} variant="text" />
        )}
      </div>
      {readError && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          Cette image n&apos;a pas pu être lue.
        </p>
      )}
      <Input
        required
        id="profile-username"
        label="Pseudo"
        maxLength={USERNAME_MAX_LENGTH}
        onChange={setUsername}
        placeholder=""
        value={username}
      />
      <Input
        id="profile-city"
        label="Ville (facultative)"
        maxLength={CITY_MAX_LENGTH}
        onChange={setCity}
        placeholder=""
        value={city}
      />
      <Checkbox
        checked={isPublic}
        help="Toute personne ayant le lien voit votre avatar, votre pseudo, votre ville, votre date d'inscription, la distance et le nombre de toutes vos traces, ainsi que les traces et voyages que vous avez rendus publics. Si le profil est privé, seuls vos abonnés les voient ; les autres personnes connectées qui ont le lien ou cherchent votre pseudo exact ne voient que votre avatar et votre pseudo."
        id="profile-public"
        label="Profil public"
        onChange={setIsPublic}
      />
      {user.email && (
        <Checkbox
          checked={communityEmails}
          help="Quand une personne demande à vous suivre, accepte votre demande ou commente une de vos activités."
          id="profile-community-emails"
          label="Recevoir les emails de la communauté"
          onChange={setCommunityEmails}
        />
      )}
      {error && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          {error instanceof ApiError && error.status === 413
            ? "L'image est trop lourde."
            : "Le profil n'a pas pu être enregistré."}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <Button label="Annuler" onClick={onClose} variant="text" />
        <Button disabled={!trimmedUsername || isPending} label="Enregistrer" type="submit" />
      </div>
    </form>
  );
}
