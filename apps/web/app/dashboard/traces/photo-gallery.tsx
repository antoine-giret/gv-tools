import { CaretLeftIcon, CaretRightIcon, TrashIcon, XIcon } from '@phosphor-icons/react/ssr';
import Image from 'next/image';
import { type KeyboardEvent, useContext, useEffect, useRef, useState } from 'react';

import { FormDialog, IconButton } from '../../components';
import { UserContext } from '../../context';
import { useDeletePhoto } from '../../hooks/queries/use-trace-photos';
import { getTracePhotoUrl, type TTracePhoto } from '../../utils/trace-photos';

import { formatDateTime } from './format';
import { PhotoMap } from './photo-map';

type TGalleryPhoto = TTracePhoto & { traceId: number };

// Thumbnails, opened one at a time over the page
export function PhotoGallery({
  className,
  deletable = false,
  label,
  photos,
}: {
  className: string;
  deletable?: boolean;
  label: string;
  photos: TGalleryPhoto[];
}) {
  const { signedInUser } = useContext(UserContext);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (!signedInUser) return null;

  return (
    <>
      <ul aria-label={label} className={`flex gap-2 ${className}`}>
        {photos.map((photo, index) => (
          <li className="shrink-0" key={photo.id}>
            <button
              aria-label={`Agrandir la photo ${index + 1} sur ${photos.length}`}
              className="block cursor-pointer rounded-md -outline-offset-2 outline-accent focus-visible:outline-2"
              onClick={() => setOpenIndex(index)}
              type="button"
            >
              {/* Served by the API to the signed-in user only: not optimized */}
              <Image
                unoptimized
                alt=""
                className="size-24 rounded-md bg-subtle object-cover sm:size-28"
                height={112}
                src={getTracePhotoUrl(signedInUser.id, photo.traceId, photo.id, 'thumbnail')}
                width={112}
              />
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
  const photo = photos[index];

  useEffect(() => dialogRef.current?.showModal(), []);

  if (!signedInUser || !photo) return null;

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
              {photo.takenAt && (
                <time className="block font-semibold text-foreground" dateTime={photo.takenAt}>
                  {formatDateTime(new Date(photo.takenAt))}
                </time>
              )}
            </p>
            {deletable && (
              <IconButton
                Icon={TrashIcon}
                label="Supprimer la photo"
                onClick={() => setDeleting(true)}
              />
            )}
            <IconButton Icon={XIcon} label="Fermer" onClick={() => dialogRef.current?.close()} />
          </div>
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
                src={getTracePhotoUrl(signedInUser.id, photo.traceId, photo.id)}
              />
            </div>
            {photo.position && (
              <div className="h-36 shrink-0 md:absolute md:right-4 md:bottom-4 md:h-44 md:w-72">
                <PhotoMap position={photo.position} />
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
      {deleting && (
        <FormDialog
          error={remove.isError ? 'La suppression a échoué.' : null}
          onClose={() => setDeleting(false)}
          onSubmit={(close) => remove.mutate(photo, { onSuccess: close })}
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
