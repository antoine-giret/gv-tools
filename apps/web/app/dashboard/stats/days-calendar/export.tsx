import { TPeriod } from '@repo/models';
import { Ref } from 'react';

import { ExportHero, ExportLayout } from '../layouts/export';
import { statsMap, TValues } from '../types';

import { Calendar } from './calendar';
import { DaysCalendarDescription } from './description';
import { Legend } from './legend';

const { activeDays } = statsMap;

export function CalendarExport({
  ref,
  period,
  periodLabel,
  values,
}: {
  period: TPeriod;
  periodLabel: string;
  ref: Ref<HTMLDivElement>;
  values: TValues;
}) {
  return (
    <ExportLayout period={periodLabel} ref={ref}>
      <ExportHero unit={activeDays.unit} value={activeDays.format(values.activeDays)} />
      <p className="mt-[40px] text-[44px] leading-tight">{activeDays.label} à vélo.</p>
      <div className="my-auto flex flex-col gap-[40px]">
        <div className="text-[36px] leading-tight">
          <DaysCalendarDescription exported period={period} values={values} />
        </div>
        <Calendar exported period={period} values={values} />
        <Legend exported />
      </div>
    </ExportLayout>
  );
}
