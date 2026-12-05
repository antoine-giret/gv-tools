import { ArrowUpTrayIcon } from '@heroicons/react/24/solid';
import { TPeriod } from '@repo/models';
import { useEffect, useState } from 'react';
import { match } from 'ts-pattern';

import { Button, Skeleton } from '../../../components';
import { useExport } from '../hooks/export';
import { SharePrompt } from '../hooks/share-prompt';
import { statsMap, TValues } from '../types';

import { DistanceChart } from './chart';
import { DistanceExport } from './export';
import { DistanceHeader } from './header';

const { format: formatDistance } = statsMap.distance;

// Mirrors how the page builds the previous period: same month or year one year earlier, cut at today's date for the current one.
function getComparison(period: TPeriod, distance: number, prevDistance: number | undefined) {
  if (period.type === 'allTime') return 'parcourus depuis le début.';
  if (prevDistance === undefined) return 'parcourus.';

  const year = period.startDate.getFullYear();
  const isCurrent = period.endDate.getTime() > Date.now();
  const reference = match(period.type)
    .with('week', () => 'que la semaine précédente')
    .with(
      'month',
      () =>
        `qu'en ${new Intl.DateTimeFormat('fr', { month: 'long' }).format(period.startDate)} ${year - 1}`,
    )
    .with('year', () => `qu'en ${year - 1}`)
    .exhaustive();
  const suffix = isCurrent && period.type !== 'week' ? ' à la même date' : '';
  const diff = distance - prevDistance;
  const formattedDiff = formatDistance(Math.abs(diff));

  if (formattedDiff === '0') return `parcourus, autant ${reference}${suffix}.`;

  return `parcourus, soit ${formattedDiff} km de ${diff > 0 ? 'plus' : 'moins'} ${reference}${suffix}.`;
}

export function Distance({
  period,
  prevValues,
  values,
}: {
  period: TPeriod;
  prevValues: TValues | null | undefined;
  values: TValues | undefined;
}) {
  const [downloading, setDownloading] = useState(false);
  const [chartReady, setChartReady] = useState(false);
  const {
    title: exportTitle,
    subtitle: exportSubtitle,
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
            disabled={!values || downloading}
            Icon={ArrowUpTrayIcon}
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
          ref={setExportRef}
          setReady={setChartReady}
          subtitle={exportSubtitle}
          title={exportTitle}
          values={values}
        />
      )}
      {pendingShare && <SharePrompt {...pendingShare} />}
    </>
  );
}
