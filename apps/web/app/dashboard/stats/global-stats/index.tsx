import { TrendUpIcon, TrendDownIcon, ShareNetworkIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { useContext } from 'react';

import { Button, Skeleton, StatCard } from '../../../components';
import { UserContext } from '../../../context';
import { useNewH3Cells } from '../../../hooks/queries/use-new-h3-cells';
import { useExport } from '../hooks/export';
import { SharePrompt } from '../hooks/share-prompt';
import { TValues } from '../types';

import { GlobalStatsExport, rowStats } from './export';

export function GlobalStats({
  fullPrevValues,
  period,
  values,
  prevValues,
  downloading,
  setDownloading,
}: {
  downloading: boolean;
  fullPrevValues: TValues | null | undefined;
  period: TPeriod;
  prevValues: TValues | null | undefined;
  setDownloading: (downloading: boolean) => void;
  values: TValues | undefined;
}) {
  const {
    subtitle: exportPeriod,
    setExportRef,
    pendingShare,
  } = useExport({ ready: true, period, setDownloading });
  const { signedInUser } = useContext(UserContext);
  // Not awaited by the export: the tile is left out until the zones are known
  const { data: newH3Cells } = useNewH3Cells({ user: signedInUser, period });

  return (
    <section aria-label="Résumé de la période" className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button
          disabled={!values || fullPrevValues === undefined || downloading}
          Icon={ShareNetworkIcon}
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
                        <TrendDownIcon className="size-4 shrink-0" />
                      ) : (
                        <TrendUpIcon className="size-4 shrink-0" />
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
          newZones={newH3Cells?.size}
          period={period}
          periodLabel={exportPeriod}
          prevValues={fullPrevValues}
          ref={setExportRef}
          values={values}
        />
      )}
      {pendingShare && <SharePrompt {...pendingShare} />}
    </section>
  );
}
