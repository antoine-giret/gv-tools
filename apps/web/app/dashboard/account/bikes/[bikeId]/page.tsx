'use client';

import {
  ArrowLeftIcon,
  BicycleIcon,
  PencilSimpleIcon,
  StarIcon,
  TrashIcon,
} from '@phosphor-icons/react/ssr';
import { TUser } from '@repo/models';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { useContext, useState } from 'react';

import { IconButton, Menu, Skeleton, StatCard } from '../../../../components';
import { UserContext } from '../../../../context';
import PrivatePage from '../../../../guards/private';
import { useBikes } from '../../../../hooks/queries/use-bikes';
import { usePageTitle } from '../../../../hooks/use-page-title';
import { getBikeDetails, getBikeLabel, getBikePhotoUrl, type TBike } from '../../../../utils/bikes';
import { formatNumber } from '../../../../utils/stats';
import { BikeDialog, DeleteBikeDialog, toKm } from '../../bike-dialogs';

import { Maintenances } from './maintenances';

export default function BikePage() {
  const { signedInUser } = useContext(UserContext);
  const router = useRouter();
  const { bikeId } = useParams<{ bikeId: string }>();
  const { data: bikes, isError } = useBikes(signedInUser);
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const bike = bikes?.find(({ id }) => `${id}` === bikeId);
  const label = bike && getBikeLabel(bike);
  usePageTitle(label);
  const details = bike && getBikeDetails(bike);
  const goBack = () => router.push('/dashboard/account');

  return (
    <PrivatePage>
      <header className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-100 flex items-center gap-3 border-b border-line bg-background px-3 py-2 md:px-6">
        <IconButton Icon={ArrowLeftIcon} label="Retour à mon compte" onClick={goBack} />
        <div className="flex min-w-0 grow flex-col">
          {bikes || isError ? (
            <h1 className="truncate font-display text-lg font-semibold">{label ?? 'Vélo'}</h1>
          ) : (
            <Skeleton size="lg" variant="text" width="w-48" />
          )}
          {details && <p className="truncate text-sm text-muted">{details}</p>}
        </div>
        {bike && (
          <Menu
            items={[
              { Icon: PencilSimpleIcon, label: 'Modifier', onClick: () => setDialog('edit') },
              {
                danger: true,
                Icon: TrashIcon,
                label: 'Supprimer',
                onClick: () => setDialog('delete'),
              },
            ]}
            label="Actions du vélo"
          />
        )}
      </header>
      <div className="p-6">
        {signedInUser && bike ? (
          <BikeContent bike={bike} user={signedInUser} />
        ) : bikes ? (
          <p className="py-12 text-center text-muted">Vélo introuvable.</p>
        ) : isError ? (
          <p className="py-12 text-center" role="alert">
            Impossible de charger le vélo. Vérifiez votre connexion et réessayez.
          </p>
        ) : (
          <Skeleton height="h-80" variant="rounded" width="w-full" />
        )}
      </div>
      {signedInUser && bike && dialog === 'edit' && (
        <BikeDialog
          bike={bike}
          defaultChecked={bike.isDefault}
          onClose={() => setDialog(null)}
          user={signedInUser}
        />
      )}
      {signedInUser && bike && dialog === 'delete' && (
        <DeleteBikeDialog
          bike={bike}
          onClose={() => setDialog(null)}
          onDeleted={goBack}
          user={signedInUser}
        />
      )}
    </PrivatePage>
  );
}

function BikeContent({ bike, user }: { bike: TBike; user: TUser }) {
  const photoUrl = getBikePhotoUrl(user.id, bike);

  return (
    <div className="grid max-w-6xl gap-6 lg:grid-cols-2 lg:items-start">
      <div className="flex min-w-0 flex-col gap-6">
        {photoUrl ? (
          // Served by the API to the signed-in user only: not optimized. Its size is not known
          <div className="relative h-72 overflow-hidden rounded-md bg-subtle lg:h-96">
            <Image
              fill
              unoptimized
              alt={`Photo du vélo ${getBikeLabel(bike)}`}
              className="object-contain"
              src={photoUrl}
            />
          </div>
        ) : (
          <div className="flex h-40 items-center justify-center rounded-md bg-subtle text-muted">
            <BicycleIcon aria-hidden="true" className="size-16" />
          </div>
        )}
        <div className="flex items-start justify-between gap-6">
          <StatCard label="km" value={formatNumber(toKm(bike.distance))} />
          {bike.isDefault && (
            <span className="flex items-center gap-1 text-sm text-accent">
              <StarIcon aria-hidden="true" className="size-4" />
              Par défaut
            </span>
          )}
        </div>
      </div>
      <Maintenances bike={bike} user={user} />
    </div>
  );
}
