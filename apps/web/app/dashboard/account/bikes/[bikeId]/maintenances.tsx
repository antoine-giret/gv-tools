import { PencilSimpleIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react/ssr';
import { TUser } from '@repo/models';
import { useState } from 'react';

import {
  Button,
  Card,
  FormDialog,
  Input,
  Menu,
  Select,
  Skeleton,
  Textarea,
} from '../../../../components';
import {
  useBikeDistance,
  useDeleteMaintenance,
  useMaintenances,
  useSaveMaintenance,
} from '../../../../hooks/queries/use-maintenances';
import { BIKE_MAX_KM, type TBike } from '../../../../utils/bikes';
import { getToday } from '../../../../utils/commutes';
import {
  MAINTENANCE_TYPES,
  NOTE_MAX_LENGTH,
  type TMaintenance,
  type TMaintenanceType,
} from '../../../../utils/maintenances';
import { formatNumber } from '../../../../utils/stats';
import { formatDays } from '../../../trips/format';
import { toKm } from '../../bike-dialogs';

const getTypeLabel = (type: TMaintenanceType) =>
  MAINTENANCE_TYPES.find(({ value }) => value === type)?.label;

export function Maintenances({ bike, user }: { bike: TBike; user: TUser }) {
  const { data: maintenances, isError } = useMaintenances(user, bike.id);
  const [dialog, setDialog] = useState<{
    maintenance?: TMaintenance;
    type: 'save' | 'delete';
  } | null>(null);
  const close = () => setDialog(null);

  return (
    <section aria-labelledby="maintenances-title" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-muted" id="maintenances-title">
          Carnet d&apos;entretien
        </h2>
        <Button
          Icon={PlusIcon}
          label="Ajouter un entretien"
          onClick={() => setDialog({ type: 'save' })}
          variant="outlined"
        />
      </div>
      {maintenances ? (
        maintenances.length > 0 ? (
          <Card>
            <ul className="flex flex-col divide-y divide-line">
              {maintenances.map((maintenance) => (
                <MaintenanceItem
                  bikeDistance={bike.distance}
                  key={maintenance.id}
                  maintenance={maintenance}
                  onDelete={() => setDialog({ type: 'delete', maintenance })}
                  onEdit={() => setDialog({ type: 'save', maintenance })}
                />
              ))}
            </ul>
          </Card>
        ) : (
          <p className="text-muted">
            Notez les entretiens de ce vélo pour savoir combien de kilomètres il a roulé depuis.
          </p>
        )
      ) : isError ? (
        <p role="alert">Impossible de charger le carnet. Vérifiez votre connexion et réessayez.</p>
      ) : (
        <Skeleton height="h-20" variant="rounded" width="w-full" />
      )}
      {dialog?.type === 'save' && (
        <MaintenanceDialog
          bikeId={bike.id}
          maintenance={dialog.maintenance}
          onClose={close}
          user={user}
        />
      )}
      {dialog?.type === 'delete' && dialog.maintenance && (
        <DeleteMaintenanceDialog
          bikeId={bike.id}
          maintenance={dialog.maintenance}
          onClose={close}
          user={user}
        />
      )}
    </section>
  );
}

function MaintenanceItem({
  bikeDistance,
  maintenance: { date, distance, note, type },
  onDelete,
  onEdit,
}: {
  bikeDistance: number;
  maintenance: TMaintenance;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const label = getTypeLabel(type);
  const day = formatDays(date, date);

  return (
    <li className="flex items-start justify-between gap-3 p-4">
      <div className="flex min-w-0 flex-col">
        <h3 className="font-semibold">{label}</h3>
        <span className="text-sm text-muted">
          {day}
          {distance !== null && <> · à {formatNumber(toKm(distance))}&nbsp;km</>}
        </span>
        {distance !== null && (
          <span className="text-sm">
            {/* The distance of the bike may have been lowered since */}
            {formatNumber(Math.max(toKm(bikeDistance) - toKm(distance), 0))}&nbsp;km depuis
          </span>
        )}
        {note && <p className="mt-2 text-sm whitespace-pre-line wrap-anywhere">{note}</p>}
      </div>
      <Menu
        items={[
          { Icon: PencilSimpleIcon, label: 'Modifier', onClick: onEdit },
          { danger: true, Icon: TrashIcon, label: 'Supprimer', onClick: onDelete },
        ]}
        label={`Actions de l'entretien ${label} du ${day}`}
      />
    </li>
  );
}

// Adds a maintenance, or edits the given one
function MaintenanceDialog({
  bikeId,
  maintenance,
  onClose,
  user,
}: {
  bikeId: number;
  maintenance: TMaintenance | undefined;
  onClose: () => void;
  user: TUser;
}) {
  const [type, setType] = useState<TMaintenanceType>(maintenance?.type ?? 'service');
  const [date, setDate] = useState(maintenance?.date ?? getToday);
  const initialKm = maintenance?.distance != null ? `${toKm(maintenance.distance)}` : '';
  // Undefined follows the date, until the user types a distance
  const [typedKm, setTypedKm] = useState(maintenance ? initialKm : undefined);
  const [note, setNote] = useState(maintenance?.note ?? '');
  const { data: distance, isFetching } = useBikeDistance(user, bikeId, date, typedKm === undefined);
  const km = typedKm ?? (distance === undefined ? '' : `${toKm(distance)}`);
  const save = useSaveMaintenance(user, bikeId);

  return (
    <FormDialog
      error={save.isError ? "L'enregistrement a échoué." : null}
      onClose={onClose}
      onSubmit={(close) =>
        save.mutate(
          {
            id: maintenance?.id,
            type,
            date,
            distance: km ? Math.round(Number(km)) * 1000 : null,
            note,
          },
          { onSuccess: close },
        )
      }
      pending={save.isPending}
      saveDisabled={typedKm === undefined && isFetching}
      submit="save"
      title={maintenance ? "Modifier l'entretien" : 'Ajouter un entretien'}
    >
      <Select
        id="maintenance-type"
        label="Type"
        onChange={setType}
        options={[...MAINTENANCE_TYPES]}
        value={type}
      />
      <Input
        required
        id="maintenance-date"
        label="Date"
        max={getToday()}
        onChange={setDate}
        placeholder=""
        type="date"
        value={date}
      />
      <Input
        id="maintenance-distance"
        label="Kilométrage du vélo (facultatif)"
        max={`${BIKE_MAX_KM}`}
        min="0"
        onChange={setTypedKm}
        placeholder="3000"
        type="number"
        value={km}
      />
      {!maintenance && (
        <p className="text-sm text-muted">
          Calculé d&apos;après les traces du vélo à cette date. Corrigez-le si besoin.
        </p>
      )}
      <Textarea
        id="maintenance-note"
        label="Note (facultative)"
        maxLength={NOTE_MAX_LENGTH}
        onChange={setNote}
        value={note}
      />
    </FormDialog>
  );
}

function DeleteMaintenanceDialog({
  bikeId,
  maintenance: { date, id, type },
  onClose,
  user,
}: {
  bikeId: number;
  maintenance: TMaintenance;
  onClose: () => void;
  user: TUser;
}) {
  const remove = useDeleteMaintenance(user, bikeId);

  return (
    <FormDialog
      error={remove.isError ? 'La suppression a échoué.' : null}
      onClose={onClose}
      onSubmit={(close) => remove.mutate(id, { onSuccess: close })}
      pending={remove.isPending}
      submit="delete"
      title="Supprimer l'entretien"
    >
      <p>
        Supprimer définitivement l&apos;entretien « {getTypeLabel(type)} » du{' '}
        {formatDays(date, date)} ?
      </p>
    </FormDialog>
  );
}
