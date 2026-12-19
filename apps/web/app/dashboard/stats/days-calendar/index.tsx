import { TPeriod } from '@repo/models';

import { Skeleton } from '../../../components';
import { TValues } from '../types';

import { Calendar } from './calendar';
import { DaysCalendarDescription } from './description';
import { Legend } from './legend';

export function DaysCalendar({ period, values }: { period: TPeriod; values: TValues | undefined }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-semibold leading-tight">Jour par jour</h2>
        {values === undefined ? (
          <Skeleton size="sm" variant="text" width="w-[200px]" />
        ) : (
          <DaysCalendarDescription period={period} values={values} />
        )}
      </div>
      <Calendar period={period} values={values} />
      <Legend />
    </div>
  );
}
