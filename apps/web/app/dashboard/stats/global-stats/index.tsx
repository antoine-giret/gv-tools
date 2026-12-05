import {
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  ArrowUpTrayIcon,
} from '@heroicons/react/24/solid';
import { TPeriod } from '@repo/models';

import { Button, Skeleton, StatCard } from '../../../components';
import { useExport } from '../hooks/export';
import { SharePrompt } from '../hooks/share-prompt';
import { statsMap, TValues } from '../types';

import { GlobalStatsExport } from './export';

// Distance is the page hero, so the summary row shows the other figures plus the best streak.
const rowStats = [
  { key: 'activeDays', ...statsMap.activeDays },
  { key: 'journeys', ...statsMap.journeys },
  { key: 'duration', ...statsMap.duration },
  {
    key: 'maxActiveDaysInARow',
    label: 'de suite au plus',
    unit: 'jours',
    format: statsMap.activeDays.format,
  },
] as const;

export function GlobalStats({
  period,
  values,
  prevValues,
  downloading,
  setDownloading,
}: {
  downloading: boolean;
  period: TPeriod;
  prevValues: TValues | null | undefined;
  setDownloading: (downloading: boolean) => void;
  values: TValues | undefined;
}) {
  const {
    title: exportTitle,
    subtitle: exportSubtitle,
    setExportRef,
    pendingShare,
  } = useExport({ ready: true, period, setDownloading });

  return (
    <section aria-label="Résumé de la période" className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button
          disabled={!values || downloading}
          Icon={ArrowUpTrayIcon}
          label="Exporter le résumé"
          onClick={() => setDownloading(true)}
          variant="outlined"
        />
      </div>
      <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-x-8 gap-y-6 border-t-2 border-foreground pt-6">
        {rowStats.map(({ key, label, unit, format }) => {
          const value = values?.[key];
          const prevValue = prevValues !== null ? prevValues?.[key] : null;
          const diff =
            prevValue === null
              ? null
              : value === undefined || prevValue === undefined
                ? undefined
                : value - prevValue;

          return (
            <StatCard
              truncateLabel
              key={key}
              label={
                <>
                  {unit}&nbsp;{label}
                </>
              }
              value={value !== undefined ? format(value) : undefined}
            >
              {diff !== null &&
                (diff !== undefined ? (
                  format(Math.abs(diff)) !== '0' && (
                    <div
                      className={`h-6 flex items-center gap-2 text-sm ${diff < 0 ? 'text-red-700 dark:text-red-300' : 'text-accent'}`}
                    >
                      {diff < 0 ? (
                        <ArrowTrendingDownIcon className="size-4 shrink-0" />
                      ) : (
                        <ArrowTrendingUpIcon className="size-4 shrink-0" />
                      )}
                      <span className="truncate">
                        {diff < 0 ? '-' : '+'}
                        {format(Math.abs(diff))} {unit}
                      </span>
                    </div>
                  )
                ) : (
                  <div className="flex items-center">
                    <Skeleton height="h-6" variant="rounded" width="w-[50%]" />
                  </div>
                ))}
            </StatCard>
          );
        })}
      </div>
      {values && downloading && (
        <GlobalStatsExport
          ref={setExportRef}
          subtitle={exportSubtitle}
          title={exportTitle}
          values={values}
        />
      )}
      {pendingShare && <SharePrompt {...pendingShare} />}
    </section>
  );
}
