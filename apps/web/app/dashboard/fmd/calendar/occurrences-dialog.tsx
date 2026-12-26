import { CheckIcon, PlusIcon, TrashIcon, XIcon } from '@phosphor-icons/react/ssr';
import { TCommuteToWork, TCommuteToWorkOccurence } from '@repo/models';
import { useContext, useEffect, useRef, useState } from 'react';

import { Button, Select, Skeleton } from '../../../components';
import { UserContext } from '../../../context';
import {
  useAddOccurrence,
  useCreateOccurrence,
  useDisableOccurrence,
  useTrace,
} from '../../../hooks/queries/use-commutes-to-work';
import { statsMap } from '../../stats/types';

import { TDirection } from './day';
import { TraceMap } from './trace-map';

const dayFormat = new Intl.DateTimeFormat('fr', { weekday: 'long', day: 'numeric', month: 'long' });
const timeFormat = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' });
const { format: formatDistance } = statsMap.distance;

export function OccurrencesDialog({
  commutesToWork,
  date,
  direction,
  occurrences,
  onClose,
  remaining,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
  date: Date;
  direction: TDirection;
  occurrences: TCommuteToWorkOccurence[];
  onClose: () => void;
  // Set when going through the suggestions one after another
  remaining?: number;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Mounted only while open
  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby="occurrences-dialog-title"
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="flex flex-col gap-6">
        <h2 className="font-display text-xl font-semibold" id="occurrences-dialog-title">
          {direction === 'homeToWork' ? 'Aller' : 'Retour'} du {dayFormat.format(date)}
        </h2>
        {remaining !== undefined && (
          <p className="text-sm text-muted" role="status">
            {remaining > 1 ? `${remaining} trajets restent` : '1 trajet reste'} à valider.
          </p>
        )}
        {occurrences.map((occurrence) => {
          const index = commutesToWork?.findIndex(({ id }) => id === occurrence.commuteToWorkId);

          return (
            <Occurrence
              key={occurrence.id}
              occurrence={occurrence}
              title={
                commutesToWork && commutesToWork.length > 1 && index !== undefined && index > -1
                  ? `Trajet vélotaf ${index + 1}`
                  : undefined
              }
              // With several trips, the action bar cannot tell which one to act on
              withActionButton={occurrences.length > 1}
            />
          );
        })}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {occurrences.length === 1 && (
            <Actions key={occurrences[0]!.id} occurrence={occurrences[0]!} />
          )}
          <div className="ml-auto">
            <Button
              label="Fermer"
              onClick={() => dialogRef.current?.close()}
              size="sm"
              variant="text"
            />
          </div>
        </div>
      </div>
    </dialog>
  );
}

// For a day where nothing was detected nor suggested
export function AddOccurrenceDialog({
  commutesToWork,
  date,
  dateKey,
  direction,
  onClose,
}: {
  commutesToWork: TCommuteToWork[];
  date: Date;
  dateKey: string;
  direction: TDirection;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { signedInUser } = useContext(UserContext);
  // The commute in use that day, if any
  const [commuteToWorkId, setCommuteToWorkId] = useState(
    (
      commutesToWork.find(
        ({ startDate, endDate }) =>
          (!startDate || startDate <= dateKey) && (!endDate || dateKey <= endDate),
      ) ?? commutesToWork[0]
    )?.id,
  );
  const { mutate: create, isPending, isError } = useCreateOccurrence(signedInUser);

  // Mounted only while open
  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby="add-occurrence-dialog-title"
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="flex flex-col gap-6">
        <h2 className="font-display text-xl font-semibold" id="add-occurrence-dialog-title">
          {direction === 'homeToWork' ? 'Aller' : 'Retour'} du {dayFormat.format(date)}
        </h2>
        <p className="text-sm text-muted">
          Aucun trajet n'a été détecté ce jour-là. Vous pouvez l'ajouter manuellement.
        </p>
        {commutesToWork.length > 1 && commuteToWorkId !== undefined && (
          <Select
            id="add-occurrence-commute-to-work"
            label="Trajet vélotaf"
            // The select hands back strings whatever the option type
            onChange={(id) => setCommuteToWorkId(Number(id))}
            options={commutesToWork.map(({ id }, index) => ({
              value: id,
              label: `Trajet vélotaf ${index + 1}`,
            }))}
            value={commuteToWorkId}
          />
        )}
        {isError && (
          <p className="text-sm text-red-700 dark:text-red-300" role="alert">
            L'ajout a échoué.
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <button
            className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-3 font-semibold text-accent outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2 disabled:pointer-events-none disabled:text-muted"
            disabled={isPending || commuteToWorkId === undefined}
            onClick={() =>
              commuteToWorkId !== undefined &&
              create(
                { commuteToWorkId, date: dateKey, direction },
                { onSuccess: () => dialogRef.current?.close() },
              )
            }
            type="button"
          >
            <PlusIcon aria-hidden="true" className="size-4" />
            Ajouter le trajet
          </button>
          <Button label="Annuler" onClick={() => dialogRef.current?.close()} variant="text" />
        </div>
      </div>
    </dialog>
  );
}

function Occurrence({
  occurrence,
  title,
  withActionButton,
}: {
  occurrence: TCommuteToWorkOccurence;
  title: string | undefined;
  withActionButton: boolean;
}) {
  const { signedInUser } = useContext(UserContext);
  const { data: trace, isLoading } = useTrace({
    user: signedInUser,
    traceId: occurrence.userTraceId,
  });

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      {title && <span className="text-sm font-semibold text-muted">{title}</span>}
      {!occurrence.userTraceId ? (
        <p className="text-sm text-muted">Trajet ajouté manuellement</p>
      ) : isLoading || !trace ? (
        <>
          <Skeleton size="sm" variant="text" width="w-1/2" />
          <Skeleton height="h-48" variant="rounded" width="w-full" />
        </>
      ) : (
        <>
          <p className="text-sm">
            {[
              formatTimes(trace.start_datetime, trace.end_datetime),
              trace.distance ? `${formatDistance(trace.distance)} km` : null,
              `${Math.round(trace.duration / 60)} min`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <TraceMap geometry={trace.geometry} />
        </>
      )}
      {withActionButton && <Actions occurrence={occurrence} />}
    </div>
  );
}

function formatTimes(start: string | null, end: string | null) {
  if (start && end)
    return `De ${timeFormat.format(new Date(start))} à ${timeFormat.format(new Date(end))}`;
  if (start) return `À ${timeFormat.format(new Date(start))}`;

  return null;
}

// Validated trips can be removed, suggestions validated or refused, refused ones validated
function Actions({ occurrence }: { occurrence: TCommuteToWorkOccurence }) {
  return occurrence.status === 'validated' ? (
    <RemoveButton occurrence={occurrence} />
  ) : (
    <SuggestionButtons occurrence={occurrence} />
  );
}

function SuggestionButtons({ occurrence }: { occurrence: TCommuteToWorkOccurence }) {
  const { signedInUser } = useContext(UserContext);
  const add = useAddOccurrence(signedInUser);
  const refuse = useDisableOccurrence(signedInUser);
  const pending = add.isPending || refuse.isPending;

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex flex-wrap gap-1">
        <button
          className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-3 font-semibold text-accent outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2 disabled:pointer-events-none disabled:text-muted"
          disabled={pending}
          onClick={() => add.mutate(occurrence)}
          type="button"
        >
          <CheckIcon aria-hidden="true" className="size-4" />
          Valider le trajet
        </button>
        {occurrence.status === 'potential' && (
          <button
            className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-3 font-semibold outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2 disabled:pointer-events-none disabled:text-muted"
            disabled={pending}
            onClick={() => refuse.mutate(occurrence)}
            type="button"
          >
            <XIcon aria-hidden="true" className="size-4" />
            Refuser
          </button>
        )}
      </div>
      {(add.isError || refuse.isError) && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          Le trajet n'a pas pu être modifié.
        </p>
      )}
    </div>
  );
}

function RemoveButton({ occurrence }: { occurrence: TCommuteToWorkOccurence }) {
  const { signedInUser } = useContext(UserContext);
  const { mutate: disable, isPending, isError } = useDisableOccurrence(signedInUser);
  // One added manually is deleted, a detected one is refused and its trace kept
  const manual = !occurrence.userTraceId;

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-3 font-semibold text-red-700 outline-offset-2 outline-red-700 hover:bg-subtle focus-visible:outline-2 disabled:pointer-events-none disabled:text-muted dark:text-red-300 dark:outline-red-300"
        disabled={isPending}
        onClick={() => {
          if (
            window.confirm(
              manual
                ? 'Supprimer ce trajet du forfait mobilités durables ?'
                : 'Retirer ce trajet du forfait mobilités durables ? La trace est conservée.',
            )
          )
            disable(occurrence);
        }}
        type="button"
      >
        {manual ? (
          <TrashIcon aria-hidden="true" className="size-4" />
        ) : (
          <XIcon aria-hidden="true" className="size-4" />
        )}
        {manual ? 'Supprimer le trajet' : 'Retirer du forfait'}
      </button>
      {isError && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          {manual ? 'La suppression a échoué.' : "Le trajet n'a pas pu être retiré."}
        </p>
      )}
    </div>
  );
}
