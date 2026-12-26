import { PencilSimpleIcon, PlusIcon, StarIcon, TrashIcon } from '@phosphor-icons/react/ssr';
import { TUser } from '@repo/models';
import { useState } from 'react';

import { Button, Card, FormDialog, Input, Menu, Skeleton } from '../../components';
import { useBikes, useDeleteBike, useSaveBike } from '../../hooks/queries/use-bikes';
import {
  BIKE_MAX_KM,
  BIKE_TEXT_MAX_LENGTH,
  getBikeLabel,
  isNameRequired,
  type TBike,
} from '../../utils/bikes';
import { formatNumber } from '../../utils/stats';

const toKm = (distance: number) => Math.round(distance / 1000);

export function Bikes({ user }: { user: TUser }) {
  const { data: bikes, isError } = useBikes(user);
  const [dialog, setDialog] = useState<{ bike?: TBike; type: 'save' | 'delete' } | null>(null);
  const close = () => setDialog(null);

  return (
    <section aria-labelledby="bikes-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold" id="bikes-title">
          Mes vélos
        </h2>
        <Button
          aria-label="Ajouter un vélo"
          disabled={!bikes}
          Icon={PlusIcon}
          label="Ajouter"
          onClick={() => setDialog({ type: 'save' })}
          variant="outlined"
        />
      </div>
      {bikes ? (
        <Card>
          {bikes.length > 0 ? (
            <ul className="flex flex-col divide-y divide-line">
              {bikes.map((bike) => (
                <BikeItem
                  bike={bike}
                  key={bike.id}
                  onDelete={() => setDialog({ type: 'delete', bike })}
                  onEdit={() => setDialog({ type: 'save', bike })}
                />
              ))}
            </ul>
          ) : (
            <p className="p-6 text-sm text-muted">
              Ajoutez vos vélos pour indiquer lequel vous avez utilisé sur chaque trace.
            </p>
          )}
        </Card>
      ) : isError ? (
        <p role="alert">Impossible de charger vos vélos. Vérifiez votre connexion et réessayez.</p>
      ) : (
        <Skeleton height="h-20" variant="rounded" width="w-full" />
      )}
      {bikes && dialog?.type === 'save' && (
        // The first bike is the default one, unless unchecked
        <BikeDialog
          bike={dialog.bike}
          defaultChecked={dialog.bike?.isDefault ?? bikes.length === 0}
          onClose={close}
          user={user}
        />
      )}
      {dialog?.type === 'delete' && dialog.bike && (
        <DeleteBikeDialog bike={dialog.bike} onClose={close} user={user} />
      )}
    </section>
  );
}

function BikeItem({
  bike,
  onDelete,
  onEdit,
}: {
  bike: TBike;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const label = getBikeLabel(bike);
  // Already the label without a name
  const details = bike.name ? [bike.brand, bike.model].filter(Boolean).join(' ') : '';

  return (
    <li className="flex items-center justify-between gap-3 p-6">
      <div className="flex min-w-0 flex-col">
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="min-w-0 font-semibold wrap-anywhere">{label}</span>
          {bike.isDefault && (
            <span className="flex items-center gap-1 text-sm text-accent">
              <StarIcon aria-hidden="true" className="size-4" />
              Par défaut
            </span>
          )}
        </span>
        {details && <span className="text-sm wrap-anywhere text-muted">{details}</span>}
        <span className="text-sm text-muted">{formatNumber(toKm(bike.distance))}&nbsp;km</span>
      </div>
      <Menu
        items={[
          { Icon: PencilSimpleIcon, label: 'Modifier', onClick: onEdit },
          { danger: true, Icon: TrashIcon, label: 'Supprimer', onClick: onDelete },
        ]}
        label={`Actions du vélo ${label}`}
      />
    </li>
  );
}

// Adds a bike, or edits the given one
function BikeDialog({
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
  const save = useSaveBike(user);
  const nameRequired = isNameRequired({ brand, model });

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
            // Left as is, the traces keep adding up to the previous one
            distance: km === initialKm ? undefined : km ? Math.round(Number(km)) * 1000 : null,
          },
          { onSuccess: close },
        )
      }
      pending={save.isPending}
      submit="save"
      title={bike ? 'Modifier le vélo' : 'Ajouter un vélo'}
    >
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

function DeleteBikeDialog({
  bike,
  onClose,
  user,
}: {
  bike: TBike;
  onClose: () => void;
  user: TUser;
}) {
  const remove = useDeleteBike(user);

  return (
    <FormDialog
      error={remove.isError ? 'La suppression a échoué.' : null}
      onClose={onClose}
      onSubmit={(close) => remove.mutate(bike.id, { onSuccess: close })}
      pending={remove.isPending}
      submit="delete"
      title="Supprimer le vélo"
    >
      <p>
        Supprimer définitivement « {getBikeLabel(bike)} » ? Ses traces sont conservées, mais
        n&apos;auront plus de vélo.
      </p>
    </FormDialog>
  );
}
