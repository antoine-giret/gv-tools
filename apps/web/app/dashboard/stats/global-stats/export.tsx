import { Ref } from 'react';

import { ExportLayout } from '../layouts/export';
import { stats, statsMap, TValues } from '../types';

export function GlobalStatsExport({
  ref,
  title,
  subtitle,
  values,
}: {
  ref: Ref<HTMLDivElement>;
  subtitle: string;
  title: string;
  values: TValues;
}) {
  return (
    <ExportLayout ref={ref} subtitle={subtitle} title={title}>
      <div className="w-full grid grid-cols-2 gap-[100px]">
        {stats.map((key) => {
          const { Icon, label, unit, format } = statsMap[key];
          const value = values[key];

          return (
            <div className="flex flex-col items-center gap-[40px]" key={key}>
              <Icon className="text-accent" height={150} width={150} />
              <div className="flex flex-col items-center gap-[15px]">
                <span className="text-7xl font-extrabold ">
                  {format(value)}
                  <span className="text-5xl ml-[15px]">{unit}</span>
                </span>
                <span className="text-4xl text-muted">{label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </ExportLayout>
  );
}
