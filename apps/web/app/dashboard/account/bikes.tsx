import { PencilSimpleIcon, PlusIcon, StarIcon, TrashIcon } from '@phosphor-icons/react/ssr';
import { TUser } from '@repo/models';
import Link from 'next/link';
import { useState } from 'react';

import { Button, Card, Menu, Skeleton } from '../../components';
import { useBikes } from '../../hooks/queries/use-bikes';
import { getBikeDetails, getBikeLabel, getBikePhotoUrl, type TBike } from '../../utils/bikes';
import { formatNumber } from '../../utils/stats';

import { BikeDialog, DeleteBikeDialog, toKm } from './bike-dialogs';
import { BikePhoto } from './bike-photo';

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
                  user={user}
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
        <DeleteBikeDialog bike={dialog.bike} onClose={close} onDeleted={close} user={user} />
      )}
    </section>
  );
}

function BikeItem({
  bike,
  onDelete,
  onEdit,
  user,
}: {
  bike: TBike;
  onDelete: () => void;
  onEdit: () => void;
  user: TUser;
}) {
  const label = getBikeLabel(bike);
  const details = getBikeDetails(bike);

  return (
    <li className="flex items-center justify-between gap-3 p-6">
      <Link
        className="group flex min-w-0 grow items-center gap-4 rounded-md outline-offset-2 outline-accent focus-visible:outline-2"
        href={`/dashboard/account/bikes/${bike.id}`}
      >
        <BikePhoto className="size-16" src={getBikePhotoUrl(user.id, bike)} />
        <span className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-center gap-x-2">
            <span className="min-w-0 font-semibold wrap-anywhere group-hover:underline">
              {label}
            </span>
            {bike.isDefault && (
              <span className="flex items-center gap-1 text-sm text-accent">
                <StarIcon aria-hidden="true" className="size-4" />
                Par défaut
              </span>
            )}
          </span>
          {details && <span className="text-sm wrap-anywhere text-muted">{details}</span>}
          <span className="text-sm text-muted">{formatNumber(toKm(bike.distance))}&nbsp;km</span>
        </span>
      </Link>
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
