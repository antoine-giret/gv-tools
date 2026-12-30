'use client';

import {
  CaretLeftIcon,
  CaretRightIcon,
  EyeIcon,
  EyeSlashIcon,
  TrashIcon,
  XIcon,
} from '@phosphor-icons/react/ssr';
import Image from 'next/image';
import { type KeyboardEvent, useContext, useEffect, useRef, useState } from 'react';

import { FormDialog } from '../../components/form-dialog';
import { IconButton } from '../../components/icon-button';
import { UserContext } from '../../context';
import { useDeletePhoto, useHidePhoto } from '../../hooks/queries/use-trace-photos';
import { getTracePhotoUrl, type TTracePhoto } from '../../utils/trace-photos';

import { formatDateTime } from './format';
import { PhotoMap } from './photo-map';

type TOwnPhoto = TTracePhoto & { traceId: number };

type TGalleryPhoto = {
  id: number | string;
  url: string;
  // Only for its owner, who can change it
  own?: TOwnPhoto;
};

type TGalleryProps = {
  className: string;
  deletable?: boolean;
  label: string;
};

// The photos of the signed-in user
export function PhotoGallery({ photos, ...props }: TGalleryProps & { photos: TOwnPhoto[] }) {
  const { signedInUser } = useContext(UserContext);

  if (!signedInUser) return null;

  return (
    <Gallery
      {...props}
      photos={photos.map((own) => ({
        id: own.id,
        url: getTracePhotoUrl(signedInUser.id, own.traceId, own.id),
        own,
      }))}
    />
  );
}

// Those anyone can see, by their public ids
export function PublicPhotoGallery({
  photoIds,
  userId,
  ...props
}: Omit<TGalleryProps, 'deletable'> & { photoIds: string[]; userId: string }) {
  return (
    <Gallery
      {...props}
      photos={photoIds.map((id) => ({ id, url: `/api/public/users/${userId}/photos/${id}` }))}
    />
  );
}

// Thumbnails, opened one at a time over the page
function Gallery({
  className,
  deletable = false,
  label,
  photos,
}: TGalleryProps & { photos: TGalleryPhoto[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <>
      <ul aria-label={label} className={`flex gap-2 ${className}`}>
        {photos.map((photo, index) => (
          <li className="shrink-0" key={photo.id}>
            <button
              aria-label={`Agrandir la photo ${index + 1} sur ${photos.length}${photo.own?.isHidden ? ', masquée sur les pages publiques' : ''}`}
              className="relative block cursor-pointer rounded-md -outline-offset-2 outline-accent focus-visible:outline-2"
              onClick={() => setOpenIndex(index)}
              type="button"
            >
              {/* Served by the API, which checks who can see it: not optimized */}
              <Image
                unoptimized
                alt=""
                className="size-24 rounded-md bg-subtle object-cover sm:size-28"
                height={112}
                src={`${photo.url}?size=thumbnail`}
                width={112}
              />
              {photo.own?.isHidden && (
                <span className="absolute right-1 bottom-1 rounded-full bg-background p-1 text-foreground">
                  <EyeSlashIcon aria-hidden="true" size={16} />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {openIndex !== null && (
        <PhotoViewer
          deletable={deletable}
          // The last one may have just been deleted
          index={Math.min(openIndex, photos.length - 1)}
          onChange={setOpenIndex}
          onClose={() => setOpenIndex(null)}
          photos={photos}
        />
      )}
    </>
  );
}

function PhotoViewer({
  deletable,
  index,
  onChange,
  onClose,
  photos,
}: {
  deletable: boolean;
  index: number;
  onChange: (index: number) => void;
  onClose: () => void;
  photos: TGalleryPhoto[];
}) {
  const { signedInUser } = useContext(UserContext);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);
  const remove = useDeletePhoto(signedInUser);
  const hide = useHidePhoto(signedInUser);
  const photo = photos[index];

  useEffect(() => dialogRef.current?.showModal(), []);

  if (!photo) return null;

  const { own } = photo;

  function handleKeyDown({ key }: KeyboardEvent) {
    if (key === 'ArrowLeft' && index > 0) onChange(index - 1);
    if (key === 'ArrowRight' && index < photos.length - 1) onChange(index + 1);
  }

  return (
    <>
      <dialog
        aria-label="Photo en plein écran"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-background text-foreground"
        onClose={onClose}
        onKeyDown={handleKeyDown}
        ref={dialogRef}
      >
        <div className="flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="flex items-center gap-3 px-3 py-2">
            <p className="grow pl-3 text-sm text-muted" role="status">
              Photo {index + 1} sur {photos.length}
              {own?.takenAt && (
                <time className="block font-semibold text-foreground" dateTime={own.takenAt}>
                  {formatDateTime(new Date(own.takenAt))}
                </time>
              )}
              {own?.isHidden && <span className="block">Masquée sur les pages publiques</span>}
            </p>
            {own && (
              <IconButton
                Icon={own.isHidden ? EyeIcon : EyeSlashIcon}
                label={
                  own.isHidden
                    ? 'Afficher sur les pages publiques'
                    : 'Masquer sur les pages publiques'
                }
                // Not disabled meanwhile: it would lose the focus, and the arrows with it
                onClick={() => {
                  if (!hide.isPending) hide.mutate({ ...own, isHidden: !own.isHidden });
                }}
              />
            )}
            {own && deletable && (
              <IconButton
                Icon={TrashIcon}
                label="Supprimer la photo"
                onClick={() => setDeleting(true)}
              />
            )}
            <IconButton Icon={XIcon} label="Fermer" onClick={() => dialogRef.current?.close()} />
          </div>
          {own && hide.isError && hide.variables.id === own.id && (
            <p className="px-6 pb-2 text-sm text-red-700 dark:text-red-300" role="alert">
              La visibilité de la photo n&apos;a pas pu être changée.
            </p>
          )}
          <div className="relative flex min-h-0 grow flex-col">
            <div className="relative min-h-0 grow">
              {/* Another element for each photo: the previous one is not shown while it loads */}
              <Image
                fill
                unoptimized
                alt={`Photo ${index + 1}`}
                className="object-contain"
                key={photo.id}
                loading="eager"
                src={photo.url}
              />
            </div>
            {own?.position && (
              <div className="h-36 shrink-0 md:absolute md:right-4 md:bottom-4 md:h-44 md:w-72">
                <PhotoMap position={own.position} />
              </div>
            )}
          </div>
          {photos.length > 1 && (
            <div className="flex items-center justify-center gap-6 py-2">
              <IconButton
                disabled={index === 0}
                Icon={CaretLeftIcon}
                label="Photo précédente"
                onClick={() => onChange(index - 1)}
              />
              <IconButton
                disabled={index === photos.length - 1}
                Icon={CaretRightIcon}
                label="Photo suivante"
                onClick={() => onChange(index + 1)}
              />
            </div>
          )}
        </div>
      </dialog>
      {own && deleting && (
        <FormDialog
          error={remove.isError ? 'La suppression a échoué.' : null}
          onClose={() => setDeleting(false)}
          onSubmit={(close) => remove.mutate(own, { onSuccess: close })}
          pending={remove.isPending}
          submit="delete"
          title="Supprimer la photo"
        >
          <p>Supprimer définitivement cette photo ?</p>
        </FormDialog>
      )}
    </>
  );
}
