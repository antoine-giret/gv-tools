import { TCommuteToWork } from '@repo/models';
import { useContext, useEffect, useRef, useState } from 'react';

import { Button, Input } from '../../../components';
import { UserContext } from '../../../context';
import { useSaveCommute, useSetCommuteEndDate } from '../../../hooks/queries/use-commutes-to-work';
import { getToday } from '../../../utils/commutes';

import { AddressFields, TAddressValue, toAddressValue } from './address-fields';

const toKm = (distance: number | null | undefined) => (distance ? String(distance / 1000) : '');
const toMeters = (km: string) => Math.round(Number(km) * 1000);

const dialogClassName =
  'm-auto w-[min(32rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50';

export function CommuteDialog({
  commute,
  commutesToWork,
  onClose,
}: {
  commute: TCommuteToWork | undefined;
  commutesToWork: TCommuteToWork[];
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { signedInUser } = useContext(UserContext);
  const [home, setHome] = useState(() => toAddressValue(commute?.home));
  const [work, setWork] = useState(() => toAddressValue(commute?.work));
  const [outward, setOutward] = useState(toKm(commute?.homeToWorkDistance));
  const [back, setBack] = useState(toKm(commute?.workToHomeDistance));
  const [startDate, setStartDate] = useState(() => {
    const today = getToday();

    return commute?.endDate && commute.endDate < today ? commute.endDate : today;
  });
  const { mutate, isPending, error } = useSaveCommute(signedInUser);

  // Mounted only while open
  useEffect(() => dialogRef.current?.showModal(), []);

  const isMoved = (value: TAddressValue, saved: TAddressValue) =>
    value.id !== saved.id || `${value.point}` !== `${saved.point}`;
  const moved =
    !commute ||
    isMoved(home, toAddressValue(commute.home)) ||
    isMoved(work, toAddressValue(commute.work));
  const distanceChanged =
    !!commute &&
    (outward !== toKm(commute.homeToWorkDistance) || back !== toKm(commute.workToHomeDistance));

  return (
    <dialog
      aria-labelledby="commute-dialog-title"
      className={dialogClassName}
      onClose={onClose}
      ref={dialogRef}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!home.point || !work.point) return;
          mutate(
            {
              id: commute?.id,
              home: { ...home, point: home.point },
              work: { ...work, point: work.point },
              homeToWorkDistance: toMeters(outward),
              workToHomeDistance: toMeters(back),
              startDate: moved ? startDate : null,
            },
            { onSuccess: () => dialogRef.current?.close() },
          );
        }}
      >
        <h2 className="font-display text-xl font-semibold" id="commute-dialog-title">
          {commute ? 'Modifier le trajet' : 'Ajouter un trajet'}
        </h2>
        <AddressFields
          commutesToWork={commutesToWork}
          editedId={commute?.id}
          legend="Domicile"
          onChange={setHome}
          type="home"
          value={home}
        />
        <AddressFields
          commutesToWork={commutesToWork}
          editedId={commute?.id}
          legend="Travail"
          onChange={setWork}
          type="work"
          value={work}
        />
        <div className="grid grid-cols-2 gap-4 border-t border-line pt-3">
          <Input
            required
            id="commute-outward"
            label="Aller (km)"
            onChange={setOutward}
            placeholder="5,2"
            type="number"
            value={outward}
          />
          <Input
            required
            id="commute-return"
            label="Retour (km)"
            onChange={setBack}
            placeholder="5,4"
            type="number"
            value={back}
          />
        </div>
        {!moved && distanceChanged && (
          <p className="text-sm text-muted">
            Les indemnités au kilomètre déjà calculées pour ce trajet changent aussi.
          </p>
        )}
        {moved && (
          <div className="flex flex-col gap-1.5">
            <Input
              required
              id="commute-start"
              label="À partir du"
              max={commute?.endDate ?? undefined}
              onChange={setStartDate}
              placeholder=""
              type="date"
              value={startDate}
            />
            <p className="text-sm text-muted">
              {commute &&
                "L'ancien trajet est archivé la veille et garde ses jours passés. Ce qui est validé ou ajouté depuis cette date passe au nouveau. "}
              Les traces enregistrées depuis cette date sont analysées.
            </p>
          </div>
        )}
        {error && (
          <p className="text-sm text-red-700 dark:text-red-300" role="alert">
            Le trajet n'a pas pu être enregistré.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button label="Annuler" onClick={() => dialogRef.current?.close()} variant="text" />
          <Button
            disabled={
              isPending ||
              !home.point ||
              !work.point ||
              !(toMeters(outward) > 0) ||
              !(toMeters(back) > 0)
            }
            label={isPending ? 'Enregistrement…' : 'Enregistrer'}
            type="submit"
          />
        </div>
      </form>
    </dialog>
  );
}

export function ArchiveDialog({
  commute,
  onClose,
}: {
  commute: TCommuteToWork;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { signedInUser } = useContext(UserContext);
  const [endDate, setEndDate] = useState(getToday);
  const { mutate, isPending, isError } = useSetCommuteEndDate(signedInUser);

  // Mounted only while open
  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby="archive-dialog-title"
      className={dialogClassName}
      onClose={onClose}
      ref={dialogRef}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutate({ id: commute.id, endDate }, { onSuccess: () => dialogRef.current?.close() });
        }}
      >
        <h2 className="font-display text-xl font-semibold" id="archive-dialog-title">
          Archiver le trajet
        </h2>
        <p className="text-sm text-muted">
          Il ne sera plus détecté après son dernier jour. Les jours déjà validés comptent toujours.
        </p>
        <Input
          required
          id="archive-end"
          label="Dernier jour"
          min={commute.startDate ?? undefined}
          onChange={setEndDate}
          placeholder=""
          type="date"
          value={endDate}
        />
        {isError && (
          <p className="text-sm text-red-700 dark:text-red-300" role="alert">
            Le trajet n'a pas pu être archivé.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button label="Annuler" onClick={() => dialogRef.current?.close()} variant="text" />
          <Button disabled={isPending} label="Archiver" type="submit" />
        </div>
      </form>
    </dialog>
  );
}
