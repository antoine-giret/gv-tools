import { ShareNetworkIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { useState } from 'react';

import { Button, Skeleton } from '../../../components';
import { useExport } from '../hooks/export';
import { SharePrompt } from '../hooks/share-prompt';
import { TValues } from '../types';

import { Calendar } from './calendar';
import { DaysCalendarDescription } from './description';
import { CalendarExport } from './export';
import { Legend } from './legend';

export function DaysCalendar({ period, values }: { period: TPeriod; values: TValues | undefined }) {
  const [downloading, setDownloading] = useState(false);
  const {
    subtitle: exportPeriod,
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
            Icon={ShareNetworkIcon}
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
          periodLabel={exportPeriod}
          ref={setExportRef}
          values={values}
        />
      )}
      {pendingShare && <SharePrompt {...pendingShare} />}
    </>
  );
}
