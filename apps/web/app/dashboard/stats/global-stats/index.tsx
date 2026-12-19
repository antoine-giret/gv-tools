import { TrendUpIcon, TrendDownIcon } from '@phosphor-icons/react/ssr';

import { Skeleton, StatCard } from '../../../components';
import { TValues } from '../types';

import { rowStats } from './export';

export function GlobalStats({
  values,
  prevValues,
}: {
  prevValues: TValues | null | undefined;
  values: TValues | undefined;
}) {
  return (
    <section aria-label="Résumé de la période">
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
    </section>
  );
}
