import {
  CaretDownIcon,
  ChatCircleIcon,
  HandsClappingIcon,
  TrashIcon,
  XIcon,
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { type FormEvent, useContext, useEffect, useId, useRef, useState } from 'react';

import { Avatar, Button, IconButton, Skeleton, Textarea } from '../../components';
import { UserContext } from '../../context';
import {
  getActivity,
  useActivity,
  useChangeComments,
  useComments,
  useReact,
  useReactions,
} from '../../hooks/queries/use-interactions';
import {
  COMMENT_MAX_LENGTH,
  type TActivityKind,
  type TComment,
  type TFeedEntry,
  type TPerson,
} from '../../utils/feed';
import { ApiError } from '../../utils/fetch-api';
import { formatDateTime } from '../traces/format';

const actionClassName =
  'flex h-control cursor-pointer items-center gap-2 rounded-md px-3 font-semibold outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2';
const errorClassName = 'text-sm text-red-700 dark:text-red-300';

export function Interactions({
  defaultOpen = false,
  entry,
}: {
  // Whether the comments are shown at first
  defaultOpen?: boolean;
  entry: TFeedEntry;
}) {
  const { author, interactions } = entry;
  const { signedInUser } = useContext(UserContext);
  const id = useId();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [listsReactions, setListsReactions] = useState(false);
  const activity = getActivity(entry);
  const react = useReact(signedInUser, activity);
  // Shown at once, and back as it was if it fails
  const hasReacted = react.isPending ? react.variables : interactions.hasReacted;
  const reactionsCount =
    interactions.reactionsCount + Number(hasReacted) - Number(interactions.hasReacted);
  const { commentsCount } = interactions;

  return (
    <div className="flex flex-col gap-4 border-t border-line pt-3">
      {/* Their text, without a border, lines up with the card */}
      <div className="-mx-3 flex flex-wrap items-center">
        {/* The author does not react */}
        {signedInUser && author.publicId !== signedInUser.publicId && (
          <button
            aria-pressed={hasReacted}
            className={`${actionClassName} ${hasReacted ? 'text-accent' : ''}`}
            onClick={() => {
              if (!react.isPending) react.mutate(!hasReacted);
            }}
            type="button"
          >
            <HandsClappingIcon
              aria-hidden="true"
              className="size-5"
              weight={hasReacted ? 'fill' : 'regular'}
            />
            Bravo
          </button>
        )}
        {reactionsCount > 0 && (
          <button
            aria-haspopup="dialog"
            className={`${actionClassName} text-muted`}
            onClick={() => setListsReactions(true)}
            type="button"
          >
            {reactionsCount} {reactionsCount > 1 ? 'bravos' : 'bravo'}
          </button>
        )}
        <button
          aria-controls={id}
          aria-expanded={isOpen}
          className={`ml-auto ${actionClassName}`}
          onClick={() => setIsOpen(!isOpen)}
          type="button"
        >
          <ChatCircleIcon aria-hidden="true" className="size-5" />
          {commentsCount === 0 ? (
            'Commenter'
          ) : (
            // Only the count on a phone, to stay on the same line
            <span>
              {commentsCount}
              <span className="max-sm:sr-only">
                {commentsCount > 1 ? ' commentaires' : ' commentaire'}
              </span>
            </span>
          )}
          <CaretDownIcon aria-hidden="true" className={`size-4 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {react.isError && (
        <p className={errorClassName} role="alert">
          Votre bravo n&apos;a pas pu être enregistré. Réessayez.
        </p>
      )}
      <div className={isOpen ? 'flex flex-col gap-4' : 'hidden'} id={id}>
        <Comments activity={activity} isOpen={isOpen} />
      </div>
      {listsReactions && (
        <ReactionsDialog activity={activity} onClose={() => setListsReactions(false)} />
      )}
    </div>
  );
}

// Under the page of one's own trace or trip, once it is public
export function OwnInteractions({ kind, publicId }: { kind: TActivityKind; publicId: string }) {
  const { signedInUser } = useContext(UserContext);
  const { data: entry, isError } = useActivity(signedInUser, { kind, publicId });

  return (
    <section aria-labelledby="interactions-title" className="flex max-w-2xl flex-col gap-3">
      <h2 className="font-display text-xl font-semibold text-muted" id="interactions-title">
        Bravos et commentaires
      </h2>
      {entry ? (
        <Interactions defaultOpen entry={entry} />
      ) : isError ? (
        <p className={errorClassName} role="alert">
          Impossible de charger les bravos et les commentaires.
        </p>
      ) : (
        <Skeleton height="h-20" variant="rounded" width="w-full" />
      )}
    </section>
  );
}

type TActivity = ReturnType<typeof getActivity>;

// Kept while hidden, along with what is being written
function Comments({ activity, isOpen }: { activity: TActivity; isOpen: boolean }) {
  const { signedInUser } = useContext(UserContext);
  const fieldId = useId();
  const [text, setText] = useState('');
  const { data: comments, isError } = useComments(signedInUser, activity, isOpen);
  const add = useChangeComments(signedInUser, activity);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (add.isPending || !text.trim()) return;

    add.mutate({ text: text.trim() }, { onSuccess: () => setText('') });
  }

  return (
    <>
      {comments ? (
        comments.length > 0 && (
          <ul className="flex flex-col gap-4">
            {comments.map((comment) => (
              <CommentItem activity={activity} comment={comment} key={comment.id} />
            ))}
          </ul>
        )
      ) : isError ? (
        <p className={errorClassName} role="alert">
          Impossible de charger les commentaires. Vérifiez votre connexion et réessayez.
        </p>
      ) : (
        <Skeleton height="h-10" variant="rounded" width="w-full" />
      )}
      <form className="flex flex-col gap-3" onSubmit={submit}>
        <Textarea
          id={fieldId}
          label="Votre commentaire"
          maxLength={COMMENT_MAX_LENGTH}
          onChange={setText}
          rows={2}
          value={text}
        />
        {add.isError && (
          <p className={errorClassName} role="alert">
            {add.error instanceof ApiError && add.error.status === 429
              ? 'Vous avez publié trop de commentaires en un jour. Réessayez demain.'
              : "Votre commentaire n'a pas pu être publié. Réessayez."}
          </p>
        )}
        <div className="self-end">
          <Button
            disabled={add.isPending || !text.trim()}
            label="Publier"
            loading={add.isPending}
            type="submit"
          />
        </div>
      </form>
    </>
  );
}

function CommentItem({
  activity,
  comment: { author, canDelete, createdAt, id, text },
}: {
  activity: TActivity;
  comment: TComment;
}) {
  const { signedInUser } = useContext(UserContext);
  const remove = useChangeComments(signedInUser, activity);

  return (
    <li className="flex items-start gap-3">
      <Avatar size="sm" src={author.profilePicture} />
      <div className="flex min-w-0 grow flex-col">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <PersonLink person={author} />
          <span className="text-sm text-muted">{formatDateTime(new Date(createdAt))}</span>
        </div>
        <p className="break-words whitespace-pre-line">{text}</p>
        {remove.isError && (
          <p className={errorClassName} role="alert">
            Le commentaire n&apos;a pas pu être supprimé. Réessayez.
          </p>
        )}
      </div>
      {canDelete && (
        <IconButton
          disabled={remove.isPending}
          Icon={TrashIcon}
          label={`Supprimer le commentaire de ${author.name}`}
          onClick={() => {
            if (window.confirm('Supprimer ce commentaire ? Ce choix est définitif.'))
              remove.mutate({ deletedId: id });
          }}
        />
      )}
    </li>
  );
}

// Mounted only while open
function ReactionsDialog({ activity, onClose }: { activity: TActivity; onClose: () => void }) {
  const { signedInUser } = useContext(UserContext);
  const { data: people, isError } = useReactions(signedInUser, activity);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby={titleId}
      className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold" id={titleId}>
            Bravos
          </h2>
          <IconButton Icon={XIcon} label="Fermer" onClick={() => dialogRef.current?.close()} />
        </div>
        {people ? (
          <ul className="flex flex-col gap-3">
            {people.map((person) => (
              <li className="flex items-center gap-3" key={person.publicId}>
                <Avatar size="sm" src={person.profilePicture} />
                <PersonLink person={person} />
              </li>
            ))}
          </ul>
        ) : isError ? (
          <p className={errorClassName} role="alert">
            Impossible de charger la liste. Vérifiez votre connexion et réessayez.
          </p>
        ) : (
          <Skeleton height="h-10" variant="rounded" width="w-full" />
        )}
      </div>
    </dialog>
  );
}

// A private profile only shows its name and avatar, to ask to follow it
function PersonLink({ person: { name, publicId } }: { person: TPerson }) {
  return (
    <Link
      className="min-w-0 truncate rounded-sm font-semibold outline-offset-2 outline-accent hover:underline focus-visible:outline-2"
      href={`/u/${publicId}`}
    >
      {name}
    </Link>
  );
}
