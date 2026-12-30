import { useContext, useState } from 'react';

import { FormDialog, Input, Textarea } from '../../components';
import { UserContext } from '../../context';
import { useAddTrip, useDeleteTrip, useUpdateTrip } from '../../hooks/queries/use-trips';
import {
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  TRIP_COLORS,
  type TTrip,
} from '../../utils/trips';
import { VisibilityField } from '../visibility';

// Adds a trip, or edits the given one
export function TripDialog({
  onAdded,
  onClose,
  trip,
  trips,
}: {
  onAdded?: (id: number) => void;
  onClose: () => void;
  trip?: TTrip;
  trips: TTrip[];
}) {
  const { signedInUser } = useContext(UserContext);
  const [title, setTitle] = useState(trip?.title ?? '');
  const [description, setDescription] = useState(trip?.description ?? '');
  const [isPublic, setIsPublic] = useState(trip?.isPublic ?? false);
  const [color, setColor] = useState(() => {
    const free = TRIP_COLORS.find(({ value }) => !trips.some(({ color }) => color === value));

    return trip?.color ?? (free ?? TRIP_COLORS[0]!).value;
  });
  const add = useAddTrip(signedInUser);
  const update = useUpdateTrip(signedInUser);

  return (
    <FormDialog
      error={add.isError || update.isError ? "L'enregistrement a échoué." : null}
      onClose={onClose}
      onSubmit={(close) => {
        const values = { title, color, description };
        if (trip) update.mutate({ id: trip.id, isPublic, ...values }, { onSuccess: close });
        else
          add.mutate(values, {
            onSuccess: (added) => {
              close();
              if (added) onAdded?.(added.id);
            },
          });
      }}
      pending={add.isPending || update.isPending}
      submit="save"
      title={trip ? 'Modifier le voyage' : 'Ajouter un voyage'}
    >
      <Input
        required
        id="trip-title"
        label="Titre"
        maxLength={NAME_MAX_LENGTH}
        onChange={setTitle}
        placeholder="La Loire à vélo"
        value={title}
      />
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">Couleur sur la carte</legend>
        <div className="flex flex-wrap gap-3">
          {TRIP_COLORS.map(({ value, label }) => (
            <input
              aria-label={label}
              checked={color === value}
              className="size-8 cursor-pointer appearance-none pointer-coarse:size-11 rounded-full outline-offset-2 outline-accent checked:ring-2 checked:ring-foreground checked:ring-offset-2 checked:ring-offset-surface focus-visible:outline-2"
              key={value}
              name="trip-color"
              onChange={() => setColor(value)}
              style={{ backgroundColor: value }}
              title={label}
              type="radio"
              value={value}
            />
          ))}
        </div>
      </fieldset>
      <Textarea
        id="trip-description"
        label="Description (facultative)"
        maxLength={DESCRIPTION_MAX_LENGTH}
        onChange={setDescription}
        value={description}
      />
      {trip && <VisibilityField checked={isPublic} kind="trip" onChange={setIsPublic} />}
    </FormDialog>
  );
}

export function DeleteTripDialog({
  onClose,
  onDeleted,
  trip,
}: {
  onClose: () => void;
  onDeleted: () => void;
  trip: TTrip;
}) {
  const { signedInUser } = useContext(UserContext);
  const remove = useDeleteTrip(signedInUser);

  return (
    <FormDialog
      error={remove.isError ? 'La suppression a échoué.' : null}
      onClose={onClose}
      onSubmit={() => remove.mutate(trip.id, { onSuccess: onDeleted })}
      pending={remove.isPending}
      submit="delete"
      title="Supprimer le voyage"
    >
      <p>
        Supprimer définitivement « {trip.title} » et ses étapes ? Vos traces, elles, sont
        conservées.
      </p>
    </FormDialog>
  );
}
