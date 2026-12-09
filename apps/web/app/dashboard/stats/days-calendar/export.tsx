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
      <div className="mt-[40px] flex flex-col gap-[12px] text-[40px] leading-tight">
        <p className="text-[44px]">{activeDays.label} à vélo.</p>
        <DaysCalendarDescription exported period={period} values={values} />
      </div>
      <div className="mt-auto flex flex-col gap-[40px]">
        <Calendar exported period={period} values={values} />
        <Legend exported />
      </div>
    </ExportLayout>
  );
}
