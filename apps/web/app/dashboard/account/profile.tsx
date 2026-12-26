'use client';

import { PencilSimpleIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { TUser, USERNAME_MAX_LENGTH } from '@repo/models';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';

import { Button, Card, Input } from '../../components';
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

function Avatar({ src }: { src: string | null }) {
  if (!src)
    return (
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent xl:size-20">
        <UserIcon aria-hidden="true" className="size-6 xl:size-10" />
      </div>
    );

  // Served by the API to the signed-in user only, or a local preview: not optimized
  return (
    <Image
      unoptimized
      alt=""
      className="size-12 shrink-0 rounded-full object-cover xl:size-20"
      height={80}
      src={src}
      width={80}
    />
  );
}

export function Profile({ user }: { user: TUser }) {
  const [editing, setEditing] = useState(false);

  return (
    <Card>
      {editing ? (
        <ProfileForm onClose={() => setEditing(false)} user={user} />
      ) : (
        <div className="flex flex-wrap items-center gap-4 p-6 xl:flex-col xl:text-center">
          <Avatar src={user.profilePicture} />
          <div className="flex min-w-0 flex-1 flex-col xl:w-full xl:flex-none">
            <span className="truncate font-semibold">{user.username}</span>
            {user.email && <span className="truncate text-muted">{user.email}</span>}
          </div>
          <Button
            Icon={PencilSimpleIcon}
            label="Modifier"
            onClick={() => setEditing(true)}
            variant="outlined"
          />
        </div>
      )}
    </Card>
  );
}

function ProfileForm({ user, onClose }: { onClose: () => void; user: TUser }) {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState(user.username ?? '');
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

      if (trimmedUsername !== user.username)
        requests.push(
          fetchApi(`/api/users/${user.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: trimmedUsername }),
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
        <label className="cursor-pointer rounded-md px-6 h-control flex items-center font-semibold text-accent border-1 border-accent hover:bg-subtle focus-within:outline-2 outline-offset-2 outline-accent">
          Choisir une image
          <input
            accept="image/*"
            className="sr-only"
            onChange={({ currentTarget }) => {
              void pickAvatar(currentTarget.files?.[0]);
              // Picking the same file again still triggers a change
              currentTarget.value = '';
            }}
            type="file"
          />
        </label>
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
      {error && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          {error instanceof ApiError && error.status === 413
            ? "L'image est trop lourde."
            : "Le profil n'a pas pu être enregistré."}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button disabled={!trimmedUsername || isPending} label="Enregistrer" type="submit" />
        <Button label="Annuler" onClick={onClose} variant="text" />
      </div>
    </form>
  );
}
