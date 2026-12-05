import { ArrowUpTrayIcon } from '@heroicons/react/24/solid';
import { TPeriod } from '@repo/models';
import { useState } from 'react';

import { Button, Skeleton } from '../../../components';
import { useExport } from '../hooks/export';
import { SharePrompt } from '../hooks/share-prompt';
import { TValues } from '../types';

import { Calendar } from './calendar';
import { CalendarExport } from './export';
import { Legend } from './legend';

function DaysCalendarDescription({
  period,
  values: { maxActiveDaysInARow, currentActiveDaysInARow },
}: {
  period: TPeriod;
  values: TValues;
}) {
  if (!maxActiveDaysInARow) return null;

  // The current streak is only computed for the current year.
  const isYear = period.type === 'year';
  const periodLabel = isYear ? 'cette année' : 'ce mois-ci';
  const isBest = currentActiveDaysInARow === maxActiveDaysInARow;
  const daysForBest = maxActiveDaysInARow - currentActiveDaysInARow + 1;

  return (
    <>
      <p className="text-muted">
        {currentActiveDaysInARow > 0 ? (
          <>
            <span className={isBest ? 'font-semibold text-foreground' : ''}>
              {currentActiveDaysInARow} {currentActiveDaysInARow > 1 ? 'jours' : 'jour'}
            </span>{' '}
            {currentActiveDaysInARow > 1 ? 'consécutifs' : 'consécutif'} en cours
            {isBest ? " (meilleure série de l'année 🔥)" : ''}
          </>
        ) : (
          <>
            Meilleure série de{' '}
            <span className="font-semibold text-foreground">
              {maxActiveDaysInARow} {maxActiveDaysInARow > 1 ? 'jours' : 'jour'}
            </span>{' '}
            {maxActiveDaysInARow > 1 ? 'consécutifs' : 'consécutif'} {periodLabel} 🔥
          </>
        )}
      </p>
      {isYear && !isBest && (
        <p className="text-muted">
          Plus que {daysForBest} {daysForBest > 1 ? 'jours' : 'jour'} pour dépasser le record de{' '}
          <span className="font-semibold text-foreground">
            {maxActiveDaysInARow} {maxActiveDaysInARow > 1 ? 'jours' : 'jour'}
          </span>{' '}
          réalisé cette année 🔥
        </p>
      )}
    </>
  );
}

export function DaysCalendar({ period, values }: { period: TPeriod; values: TValues | undefined }) {
  const [downloading, setDownloading] = useState(false);
  const {
    title: exportTitle,
    subtitle: exportSubtitle,
    setExportRef,
    pendingShare,
  } = useExport({ ready: true, title: 'calendrier', period, setDownloading });

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap gap-6 items-start justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-2xl font-semibold leading-tight">Jour par jour</h2>
            {values === undefined ? (
              <Skeleton size="sm" variant="text" width="w-[200px]" />
            ) : (
              <DaysCalendarDescription period={period} values={values} />
            )}
          </div>
          <Button
            disabled={!values || downloading}
            Icon={ArrowUpTrayIcon}
            label="Exporter le calendrier"
            onClick={() => setDownloading(true)}
            variant="outlined"
          />
        </div>
        <Calendar period={period} values={values} />
        <Legend />
      </div>
      {values && downloading && (
        <CalendarExport
          period={period}
          ref={setExportRef}
          subtitle={exportSubtitle}
          title={exportTitle}
          values={values}
        />
      )}
      {pendingShare && <SharePrompt {...pendingShare} />}
    </>
  );
}
