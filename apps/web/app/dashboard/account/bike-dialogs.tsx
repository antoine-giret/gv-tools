import { TUser } from '@repo/models';
import { useEffect, useMemo, useState } from 'react';

import { Button, FormDialog, ImagePicker, Input } from '../../components';
import { useDeleteBike, useSaveBike } from '../../hooks/queries/use-bikes';
import {
  BIKE_MAX_KM,
  BIKE_PHOTO_MAX_BYTES,
  BIKE_TEXT_MAX_LENGTH,
  getBikeLabel,
  getBikePhotoUrl,
  isNameRequired,
  type TBike,
} from '../../utils/bikes';
import { resizePhoto } from '../../utils/resize-photo';

import { BikePhoto } from './bike-photo';

export const toKm = (distance: number) => Math.round(distance / 1000);

// Adds a bike, or edits the given one
export function BikeDialog({
  bike,
  defaultChecked,
  onClose,
  user,
}: {
  bike: TBike | undefined;
  defaultChecked: boolean;
  onClose: () => void;
  user: TUser;
}) {
  const [name, setName] = useState(bike?.name ?? '');
  const [brand, setBrand] = useState(bike?.brand ?? '');
  const [model, setModel] = useState(bike?.model ?? '');
  const initialKm = bike ? `${toKm(bike.distance)}` : '';
  const [km, setKm] = useState(initialKm);
  const [isDefault, setIsDefault] = useState(defaultChecked);
  // undefined: unchanged, null: removed
  const [photo, setPhoto] = useState<Blob | null>();
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState(false);
  const previewUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  const save = useSaveBike(user);
  const nameRequired = isNameRequired({ brand, model });
  const shownPhoto = photo === undefined && bike ? getBikePhotoUrl(user.id, bike) : previewUrl;

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  async function pickPhoto(file: File | undefined) {
    if (!file) return;

    setReading(true);
    setReadError(false);
    try {
      setPhoto(await resizePhoto(file, BIKE_PHOTO_MAX_BYTES));
    } catch {
      setReadError(true);
    } finally {
      setReading(false);
    }
  }

  return (
    <FormDialog
      error={save.isError ? "L'enregistrement a échoué." : null}
      onClose={onClose}
      onSubmit={(close) =>
        save.mutate(
          {
            id: bike?.id,
            name,
            brand,
            model,
            isDefault,
            photo,
            // Left as is, the traces keep adding up to the previous one
            distance: km === initialKm ? undefined : km ? Math.round(Number(km)) * 1000 : null,
          },
          { onSuccess: close },
        )
      }
      pending={save.isPending}
      saveDisabled={reading}
      submit="save"
      title={bike ? 'Modifier le vélo' : 'Ajouter un vélo'}
    >
      {bike && (
        <div className="flex flex-wrap items-center gap-4">
          <BikePhoto className="size-20" src={shownPhoto} />
          <ImagePicker
            label={shownPhoto ? 'Changer la photo' : 'Ajouter une photo'}
            onPick={([file]) => void pickPhoto(file)}
          />
          {shownPhoto && (
            <Button label="Supprimer la photo" onClick={() => setPhoto(null)} variant="text" />
          )}
          {readError && (
            <p className="text-sm text-red-700 dark:text-red-300" role="alert">
              Cette image n&apos;a pas pu être lue.
            </p>
          )}
        </div>
      )}
      <Input
        id="bike-name"
        label={nameRequired ? 'Nom' : 'Nom (facultatif)'}
        maxLength={BIKE_TEXT_MAX_LENGTH}
        onChange={setName}
        placeholder="Vélo de ville"
        required={nameRequired}
        value={name}
      />
      <Input
        id="bike-brand"
        label="Marque (facultative)"
        maxLength={BIKE_TEXT_MAX_LENGTH}
        onChange={setBrand}
        placeholder="Peugeot"
        value={brand}
      />
      <Input
        id="bike-model"
        label="Modèle (facultatif)"
        maxLength={BIKE_TEXT_MAX_LENGTH}
        onChange={setModel}
        placeholder="LC01"
        value={model}
      />
      <p className="text-sm text-muted">
        Le nom n&apos;est facultatif que si la marque et le modèle sont remplis.
      </p>
      <Input
        id="bike-distance"
        label="Distance roulée (km, facultatif)"
        max={`${BIKE_MAX_KM}`}
        min="0"
        onChange={setKm}
        placeholder="3000"
        type="number"
        value={km}
      />
      <p className="text-sm text-muted">
        Vos prochaines sorties s&apos;ajoutent à la distance saisie. Laissez vide pour utiliser la
        somme des traces du vélo.
      </p>
      <label className="flex items-center gap-2 text-sm font-medium pointer-coarse:min-h-11">
        <input
          checked={isDefault}
          className="size-4 accent-accent"
          onChange={({ currentTarget: { checked } }) => setIsDefault(checked)}
          type="checkbox"
        />
        Vélo par défaut
      </label>
    </FormDialog>
  );
}

export function DeleteBikeDialog({
  bike,
  onClose,
  onDeleted,
  user,
}: {
  bike: TBike;
  onClose: () => void;
  onDeleted: () => void;
  user: TUser;
}) {
  const remove = useDeleteBike(user);

  return (
    <FormDialog
      error={remove.isError ? 'La suppression a échoué.' : null}
      onClose={onClose}
      onSubmit={() => remove.mutate(bike.id, { onSuccess: onDeleted })}
      pending={remove.isPending}
      submit="delete"
      title="Supprimer le vélo"
    >
      <p>
        Supprimer définitivement « {getBikeLabel(bike)} », sa photo et son carnet d&apos;entretien ?
        Ses traces sont conservées, mais n&apos;auront plus de vélo.
      </p>
    </FormDialog>
  );
}
