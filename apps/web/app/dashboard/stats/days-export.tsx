import { Ref } from 'react';

import { getBestWeekDay, WeekDaysBars } from './days';
import { ExportLayout } from './layouts/export';
import { statsMap, TValues, weekDaysMap } from './types';

export function DaysExport({
  ref,
  periodLabel,
  values,
}: {
  periodLabel: string;
  ref: Ref<HTMLDivElement>;
  values: TValues;
}) {
  const best = getBestWeekDay(values);

  return (
    <ExportLayout period={periodLabel} ref={ref}>
      {/* "mercredi" is the longest day: it has to fit the 904px width */}
      <p className="font-display text-[190px] font-extrabold capitalize leading-[0.85] tracking-tight">
        {weekDaysMap[best.index].label}
      </p>
      <p className="mt-[40px] text-[44px] leading-tight">
        Jour le plus roulé, avec{' '}
        <span className="font-semibold">{statsMap.distance.format(best.distance)} km</span>.
      </p>
      <div className="my-auto">
        <WeekDaysBars exported values={values} />
      </div>
    </ExportLayout>
  );
}
