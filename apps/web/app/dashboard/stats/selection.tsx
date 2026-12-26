import { TPeriod } from '@repo/models';
import Link from 'next/link';
import { useState } from 'react';

import { getTracesHref } from '../../utils/period';

import { statsMap } from './types';

const { format: formatDistance } = statsMap.distance;

export type TUnit = 'day' | 'month' | 'year';

const hints = {
  day: 'Choisissez un jour pour voir ses traces.',
  month: 'Choisissez un mois pour voir ses traces.',
  year: 'Choisissez une année pour voir ses traces.',
};

// The index chosen in a chart or a calendar, dropped with its period
export function useSelection(period: TPeriod) {
  const [selection, setSelection] = useState<{ index: number; period: TPeriod } | null>(null);

  return [
    selection?.period === period ? selection.index : null,
    (index: number) => setSelection({ index, period }),
  ] as const;
}

// Under a chart or a calendar: a tap shows the value, then the link leaves the page
export function Selection({
  period,
  selected,
  unit,
}: {
  period: TPeriod;
  selected: { date: Date; distance: number; label: string } | null;
  unit: TUnit;
}) {
  return (
    <p className="text-sm text-muted" role="status">
      {selected ? (
        <>
          <span className="inline-block font-semibold text-foreground first-letter:uppercase">
            {selected.label}
          </span>
          {' · '}
          {selected.distance > 0 ? (
            <>
              {formatDistance(selected.distance)}&nbsp;km{' · '}
              <Link
                className="font-semibold whitespace-nowrap text-accent underline outline-offset-2 outline-accent focus-visible:outline-2"
                href={getTracesHref(period, unit, selected.date)}
              >
                Voir les traces
              </Link>
            </>
          ) : (
            'Pas de trajet'
          )}
        </>
      ) : (
        hints[unit]
      )}
    </p>
  );
}
