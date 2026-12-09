import { ShareNetworkIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { useEffect, useState } from 'react';

import { Button, Skeleton } from '../../../components';
import { useExport } from '../hooks/export';
import { SharePrompt } from '../hooks/share-prompt';
import { statsMap, TValues } from '../types';

import { DistanceChart } from './chart';
import { getComparison } from './comparison';
import { DistanceExport } from './export';
import { DistanceHeader } from './header';

const { format: formatDistance } = statsMap.distance;

export function Distance({
  fullPrevValues,
  period,
  prevValues,
  values,
}: {
  fullPrevValues: TValues | null | undefined;
  period: TPeriod;
  prevValues: TValues | null | undefined;
  values: TValues | undefined;
}) {
  const [downloading, setDownloading] = useState(false);
  const [chartReady, setChartReady] = useState(false);
  const {
    subtitle: exportPeriod,
    setExportRef,
    pendingShare,
  } = useExport({ ready: chartReady, title: 'distance', period, setDownloading });

  useEffect(() => {
    return () => setChartReady(false);
  }, [downloading]);

  return (
    <>
      <section aria-label="Distance parcourue" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex min-w-0 flex-col gap-3">
            {values ? (
              <p className="font-display text-[clamp(4.5rem,15cqw,11.5rem)] font-extrabold leading-[0.85] tracking-tight">
                {formatDistance(values.distance)}&nbsp;km
              </p>
            ) : (
              <div className="h-[clamp(4rem,13cqw,10rem)] w-[min(28rem,70cqw)] animate-pulse rounded-md bg-line" />
            )}
            {values ? (
              <p className="max-w-[34em] text-xl">
                {getComparison(period, values.distance, prevValues?.distance)}
              </p>
            ) : (
              <Skeleton size="lg" variant="text" width="w-[300px]" />
            )}
          </div>
          <Button
            disabled={!values || fullPrevValues === undefined || downloading}
            Icon={ShareNetworkIcon}
            label="Exporter la distance"
            onClick={() => setDownloading(true)}
            variant="outlined"
          />
        </div>
        <DistanceHeader period={period} values={values} />
        <DistanceChart period={period} values={values} />
      </section>
      {values && downloading && (
        <DistanceExport
          period={period}
          periodLabel={exportPeriod}
          prevValues={fullPrevValues}
          ref={setExportRef}
          setReady={setChartReady}
          values={values}
        />
      )}
      {pendingShare && <SharePrompt {...pendingShare} />}
    </>
  );
}
