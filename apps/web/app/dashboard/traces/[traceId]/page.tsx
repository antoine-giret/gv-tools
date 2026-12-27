'use client';

import {
  ArrowLeftIcon,
  DownloadSimpleIcon,
  PencilSimpleIcon,
  TrashIcon,
} from '@phosphor-icons/react/ssr';
import { useParams, useRouter } from 'next/navigation';
import { useContext, useState } from 'react';

import { IconButton, Menu, Skeleton, StatCard } from '../../../components';
import { UserContext } from '../../../context';
import PrivatePage from '../../../guards/private';
import { useBikes } from '../../../hooks/queries/use-bikes';
import { useTrace } from '../../../hooks/queries/use-commutes-to-work';
import { useDownloadGpx } from '../../../hooks/queries/use-download-gpx';
import { TTraceItem } from '../../../hooks/queries/use-traces-list';
import { usePageTitle } from '../../../hooks/use-page-title';
import { getKeptPeriodQuery } from '../../../hooks/use-period';
import { ApiError } from '../../../utils/fetch-api';
import { formatNumber } from '../../../utils/stats';
import { TraceMap } from '../../fmd/calendar/trace-map';
import { statsMap } from '../../stats/types';
import { formatDateTime, formatDuration } from '../format';
import { openedFromList } from '../trace-card';
import { DeleteTraceDialog, EditTraceDialog } from '../trace-dialogs';
import { TraceTags } from '../trace-tags';

import { TracePhotos } from './trace-photos';

export default function TracePage() {
  const { signedInUser } = useContext(UserContext);
  const router = useRouter();
  const { traceId: traceIdParam } = useParams<{ traceId: string }>();
  const traceId = /^\d{1,9}$/.test(traceIdParam) ? Number(traceIdParam) : null;
  const { data, isError, error } = useTrace({ user: signedInUser, traceId });
  // Loaded along with the trace, whose tags show it
  useBikes(signedInUser);
  const download = useDownloadGpx(signedInUser);
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  // Kept once deleted, while going back to the list
  const trace: TTraceItem | null = data
    ? {
        id: traceId!,
        title: data.title,
        type: data.type,
        source: data.source,
        startedAt: data.start_datetime,
        endedAt: data.end_datetime,
        distance: data.distance,
        duration: data.duration,
        geometry: data.geometry,
        bikeId: data.bike_id,
        photoIds: data.photo_ids,
      }
    : null;
  usePageTitle(trace && (trace.title || 'Trace'));
  const notFound = traceId === null || (error instanceof ApiError && error.status === 404);

  function goBack() {
    if (openedFromList.current) {
      openedFromList.current = false;
      router.back();
    } else router.push(`/dashboard/traces${getKeptPeriodQuery()}`);
  }

  return (
    <PrivatePage>
      <header className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-100 flex items-center gap-3 border-b border-line bg-background px-3 py-2 md:px-6">
        <IconButton Icon={ArrowLeftIcon} label="Retour" onClick={goBack} />
        <div className="flex min-w-0 grow flex-col">
          {trace ? (
            <>
              <h1
                className={`truncate font-display text-lg font-semibold ${trace.title ? '' : 'text-muted'}`}
              >
                {trace.title || 'Sans titre'}
              </h1>
              {trace.startedAt && (
                <p className="truncate text-sm text-muted">
                  {formatDateTime(new Date(trace.startedAt))}
                </p>
              )}
            </>
          ) : notFound || isError ? (
            <h1 className="font-display text-lg font-semibold">Trace</h1>
          ) : (
            <Skeleton size="lg" variant="text" width="w-48" />
          )}
        </div>
        {trace && (
          <Menu
            items={[
              { Icon: PencilSimpleIcon, label: 'Modifier', onClick: () => setDialog('edit') },
              // Geovelo only gives a line, without the times
              ...(trace.source === 'geovelo'
                ? []
                : [
                    {
                      Icon: DownloadSimpleIcon,
                      label: 'Télécharger en GPX',
                      onClick: () => download.mutate(trace),
                    },
                  ]),
              {
                danger: true,
                Icon: TrashIcon,
                label: 'Supprimer',
                onClick: () => setDialog('delete'),
              },
            ]}
            label="Actions de la trace"
          />
        )}
      </header>
      <div className="flex flex-col gap-6 p-6">
        {trace ? (
          <>
            {download.isError && (
              <p className="text-sm text-red-700 dark:text-red-300" role="alert">
                Le téléchargement a échoué.
              </p>
            )}
            <TraceTags trace={trace} />
            <TraceStats trace={trace} />
            {trace.geometry && (
              <TraceMap fullscreen className="h-80 md:h-[28rem]" geometry={trace.geometry} />
            )}
            <TracePhotos trace={trace} />
          </>
        ) : notFound ? (
          <p className="py-12 text-center text-muted">Trace introuvable.</p>
        ) : isError ? (
          <p className="py-12 text-center" role="alert">
            Impossible de charger la trace. Vérifiez votre connexion et réessayez.
          </p>
        ) : (
          <Skeleton height="h-80" variant="rounded" width="w-full" />
        )}
      </div>
      {trace && dialog === 'edit' && (
        <EditTraceDialog onClose={() => setDialog(null)} trace={trace} />
      )}
      {trace && dialog === 'delete' && (
        <DeleteTraceDialog onClose={() => setDialog(null)} onDeleted={goBack} trace={trace} />
      )}
    </PrivatePage>
  );
}

function TraceStats({ trace: { distance, duration } }: { trace: TTraceItem }) {
  const stats = [
    distance ? { label: 'km', value: statsMap.distance.format(distance) } : null,
    duration ? { label: 'Durée', value: formatDuration(duration) } : null,
    distance && duration
      ? { label: 'km/h', value: formatNumber(Math.round((distance / duration) * 36) / 10) }
      : null,
  ].filter((stat) => stat !== null);

  if (stats.length === 0) return null;

  return (
    <div className="grid grid-cols-3 gap-x-6">
      {stats.map(({ label, value }) => (
        <StatCard key={label} label={label} value={value} />
      ))}
    </div>
  );
}
