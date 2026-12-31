'use client';

import { BicycleIcon, PlusIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useContext, useMemo, useState } from 'react';

import { Button, Skeleton } from '../../components';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import { useTrips } from '../../hooks/queries/use-trips';
import { isMapFullscreen } from '../../utils/map-gestures';
import { getSummary, type TTrip } from '../../utils/trips';

import { formatSummary } from './format';
import { TripDialog } from './trip-dialogs';
import { TripsMap, TTripLines } from './trips-map';

export default function TripsPage() {
  const { signedInUser } = useContext(UserContext);
  const router = useRouter();
  const { data: trips, isError } = useTrips(signedInUser);
  const [adding, setAdding] = useState(false);
  const lines = useMemo<TTripLines>(
    () => ({
      type: 'FeatureCollection',
      features: (trips ?? []).flatMap(({ id, color, stages }) =>
        stages
          .flatMap(({ traces }) => traces)
          .flatMap(({ geometry }) =>
            geometry ? [{ type: 'Feature', geometry, properties: { id, color } }] : [],
          ),
      ),
    }),
    [trips],
  );
  // The trip takes the place of the history entry of the fullscreen
  const openTrip = (id: number) =>
    router[isMapFullscreen() ? 'replace' : 'push'](`/dashboard/trips/${id}`);

  return (
    <PrivatePage>
      <div className="flex flex-col items-stretch gap-6 grow">
        <div className="flex flex-wrap items-center justify-end gap-3 md:justify-between">
          {/* The tab already says it on a phone */}
          <h1 className="font-display text-xl font-semibold text-muted max-md:sr-only">
            Mes voyages
          </h1>
          {trips && (
            <Button
              Icon={PlusIcon}
              label="Ajouter un voyage"
              onClick={() => setAdding(true)}
              variant="outlined"
            />
          )}
        </div>
        {trips ? (
          trips.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <BicycleIcon aria-hidden="true" className="size-12 text-muted" />
              <div className="flex flex-col items-center">
                <span className="text-center font-display text-2xl font-semibold">
                  Aucun voyage pour l'instant
                </span>
                <span className="text-center text-muted">
                  Ajoutez un voyage, puis ses étapes et leurs traces, pour le voir sur la carte.
                </span>
              </div>
            </div>
          ) : (
            <>
              <TripsMap
                className="h-80 shrink-0 md:h-[28rem]"
                label="Carte des voyages"
                lines={lines}
                onSelect={openTrip}
              />
              <ul className="grid gap-3 lg:grid-cols-2">
                {trips.map((trip) => (
                  <li key={trip.id}>
                    <TripCard trip={trip} />
                  </li>
                ))}
              </ul>
            </>
          )
        ) : isError ? (
          <p className="text-center" role="alert">
            Impossible de charger les voyages. Vérifiez votre connexion et réessayez.
          </p>
        ) : (
          <Skeleton height="h-80" variant="rounded" width="w-full" />
        )}
      </div>
      {adding && trips && (
        <TripDialog onAdded={openTrip} onClose={() => setAdding(false)} trips={trips} />
      )}
    </PrivatePage>
  );
}

function TripCard({ trip: { id, title, color, stages } }: { trip: TTrip }) {
  return (
    <Link
      className="flex h-full items-stretch gap-4 rounded-md border border-line bg-surface p-3 outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2"
      href={`/dashboard/trips/${id}`}
    >
      <span
        aria-hidden="true"
        className="w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate font-semibold">{title}</span>
        <span className="text-sm text-muted">{formatSummary(getSummary(stages))}</span>
        <span className="text-sm text-muted">
          {stages.length === 0
            ? 'Aucune étape'
            : `${stages.length} étape${stages.length > 1 ? 's' : ''}`}
        </span>
      </span>
    </Link>
  );
}
