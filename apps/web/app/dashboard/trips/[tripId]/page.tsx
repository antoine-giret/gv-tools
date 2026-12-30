'use client';

import {
  ArrowLeftIcon,
  GlobeIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
} from '@phosphor-icons/react/ssr';
import { useParams, useRouter } from 'next/navigation';
import { useContext, useMemo, useRef, useState } from 'react';

import { Button, IconButton, Menu, Skeleton, StatCard } from '../../../components';
import { UserContext } from '../../../context';
import PrivatePage from '../../../guards/private';
import { useSortStages, useTrips } from '../../../hooks/queries/use-trips';
import { usePageTitle } from '../../../hooks/use-page-title';
import { getSummary, moveItem, type TStage, type TTrip } from '../../../utils/trips';
import { statsMap } from '../../stats/types';
import { formatDays } from '../format';
import { DeleteTripDialog, TripDialog } from '../trip-dialogs';
import { TripsMap, TTripLines } from '../trips-map';

import { StageCard } from './stage-card';
import { DeleteStageDialog, StageDialog } from './stage-dialogs';

export default function TripPage() {
  const { signedInUser } = useContext(UserContext);
  const router = useRouter();
  const { tripId } = useParams<{ tripId: string }>();
  const { data: trips, isError } = useTrips(signedInUser);
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const trip = trips?.find(({ id }) => `${id}` === tripId);
  usePageTitle(trip?.title);
  const days = trip && formatDays(...getDays(trip));
  const goBack = () => router.push('/dashboard/trips');

  return (
    <PrivatePage>
      <header className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-100 flex items-center gap-3 border-b border-line bg-background px-3 py-2 md:px-6">
        <IconButton Icon={ArrowLeftIcon} label="Retour aux voyages" onClick={goBack} />
        <div className="flex min-w-0 grow flex-col">
          {trip || trips || isError ? (
            <h1 className="truncate font-display text-lg font-semibold">
              {trip?.title ?? 'Voyage'}
            </h1>
          ) : (
            <Skeleton size="lg" variant="text" width="w-48" />
          )}
          {days && <p className="truncate text-sm text-muted">{days}</p>}
        </div>
        {trip && (
          <Menu
            items={[
              { Icon: PencilSimpleIcon, label: 'Modifier', onClick: () => setDialog('edit') },
              // Not served while the profile is private
              ...(trip.isPublic && signedInUser?.isPublic
                ? [
                    {
                      Icon: GlobeIcon,
                      label: 'Page publique',
                      onClick: () =>
                        router.push(`/u/${signedInUser.publicId}/trips/${trip.publicId}`),
                    },
                  ]
                : []),
              {
                danger: true,
                Icon: TrashIcon,
                label: 'Supprimer',
                onClick: () => setDialog('delete'),
              },
            ]}
            label="Actions du voyage"
          />
        )}
      </header>
      <div className="flex flex-col gap-6 p-6">
        {trip && trips ? (
          <TripContent trip={trip} trips={trips} />
        ) : trips ? (
          <p className="py-12 text-center text-muted">Voyage introuvable.</p>
        ) : isError ? (
          <p className="py-12 text-center" role="alert">
            Impossible de charger le voyage. Vérifiez votre connexion et réessayez.
          </p>
        ) : (
          <Skeleton height="h-80" variant="rounded" width="w-full" />
        )}
      </div>
      {trip && trips && dialog === 'edit' && (
        <TripDialog onClose={() => setDialog(null)} trip={trip} trips={trips} />
      )}
      {trip && dialog === 'delete' && (
        <DeleteTripDialog onClose={() => setDialog(null)} onDeleted={goBack} trip={trip} />
      )}
    </PrivatePage>
  );
}

function getDays({ stages }: TTrip) {
  const { startDate, endDate } = getSummary(stages);

  return [startDate, endDate] as const;
}

function TripContent({ trip, trips }: { trip: TTrip; trips: TTrip[] }) {
  const { color, description, id, stages } = trip;
  const { signedInUser } = useContext(UserContext);
  const mapRef = useRef<HTMLDivElement>(null);
  const [focusedId, setFocusedId] = useState<number | null>(null);
  // 'new' adds a stage
  const [editing, setEditing] = useState<TStage | 'new' | null>(null);
  const [deleting, setDeleting] = useState<TStage | null>(null);
  const sort = useSortStages(signedInUser, id);
  const { distance } = getSummary(stages);
  const lines = useMemo<TTripLines>(
    () => ({
      type: 'FeatureCollection',
      features: stages.flatMap(({ id, traces }) =>
        traces.flatMap(({ geometry }) =>
          geometry ? [{ type: 'Feature', geometry, properties: { id, color } }] : [],
        ),
      ),
    }),
    [color, stages],
  );

  function toggleStage(stageId: number) {
    setFocusedId((current) => (current === stageId ? null : stageId));
    // The map is above the stages on a small screen
    mapRef.current?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <>
      {stages.length > 0 && (
        <div className="grid grid-cols-2 gap-x-6">
          <StatCard label="km" value={statsMap.distance.format(distance)} />
          <StatCard label={stages.length > 1 ? 'étapes' : 'étape'} value={`${stages.length}`} />
        </div>
      )}
      {description && <p className="max-w-prose whitespace-pre-line">{description}</p>}
      <div
        className={`grid gap-6 ${lines.features.length > 0 ? 'lg:grid-cols-2 lg:items-start' : ''}`}
      >
        {lines.features.length > 0 && (
          <div className="scroll-mt-36 lg:sticky lg:top-36" ref={mapRef}>
            <TripsMap
              showEnds
              className="h-80 lg:h-[calc(100vh-11rem)]"
              focusedId={focusedId}
              label="Carte du voyage"
              lines={lines}
              onSelect={setFocusedId}
            />
          </div>
        )}
        <section aria-labelledby="stages-title" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-muted" id="stages-title">
              Étapes
            </h2>
            <Button
              Icon={PlusIcon}
              label="Ajouter une étape"
              onClick={() => setEditing('new')}
              variant="outlined"
            />
          </div>
          {sort.isError && (
            <p className="text-sm text-red-700 dark:text-red-300" role="alert">
              L'étape n'a pas pu être déplacée.
            </p>
          )}
          {stages.length === 0 ? (
            <p className="text-muted">Ajoutez la première étape de ce voyage.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {stages.map((stage, index) => (
                <li key={stage.id}>
                  <StageCard
                    color={color}
                    focused={focusedId === stage.id}
                    number={index + 1}
                    onDelete={() => setDeleting(stage)}
                    onEdit={() => setEditing(stage)}
                    onMove={(offset) => {
                      if (!sort.isPending)
                        sort.mutate(moveItem(stages, index, offset).map(({ id }) => id));
                    }}
                    onToggle={() => toggleStage(stage.id)}
                    stage={stage}
                    stagesCount={stages.length}
                  />
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      {editing && (
        <StageDialog
          onClose={() => setEditing(null)}
          stage={editing === 'new' ? undefined : editing}
          trip={trip}
          trips={trips}
        />
      )}
      {deleting && (
        <DeleteStageDialog onClose={() => setDeleting(null)} stage={deleting} tripId={id} />
      )}
    </>
  );
}
