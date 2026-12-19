import { FireIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { Ref } from 'react';

import { ExportHero, ExportHighlight, ExportLayout } from '../layouts/export';
import { statsMap, TValues } from '../types';

import { Calendar } from './calendar';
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
  const { maxActiveDaysInARow: record } = values;

  return (
    <ExportLayout period={periodLabel} ref={ref}>
      <ExportHero unit={activeDays.unit} value={activeDays.format(values.activeDays)} />
      <p className="mt-[24px] text-[44px] leading-tight">{activeDays.label} à vélo.</p>
      {/* Only the record: the image is shared later on and the current streak would already be outdated. The period is on top already. */}
      {record > 0 && (
        <ExportHighlight Icon={FireIcon}>
          Meilleure série de {record} {record > 1 ? 'jours consécutifs' : 'jour consécutif'}
        </ExportHighlight>
      )}
      <div className="my-auto flex flex-col gap-[40px] pt-[32px]">
        <Calendar exported period={period} values={values} />
        <Legend exported />
      </div>
    </ExportLayout>
  );
}
