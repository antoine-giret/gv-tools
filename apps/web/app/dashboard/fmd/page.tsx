'use client';

import { GearSixIcon } from '@phosphor-icons/react/ssr';
import { TCommuteToWork } from '@repo/models';
import { useContext, useMemo, useState } from 'react';

import { IconButton, PeriodSelector } from '../../components';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import {
  toOccurrencesMap,
  useCommutesToWork,
  useCommutesToWorkOccurrences,
} from '../../hooks/queries/use-commutes-to-work';
import { useFmdConfigs } from '../../hooks/queries/use-fmd-configs';
import { getInitialPeriod } from '../../utils/period';

import { Calendar } from './calendar';
import { CompensationCard } from './compensation-card';
import { ConfigCard } from './config-card';
import { FMDHero } from './hero';

export default function FMDPage() {
  const [period, setPeriod] = useState(getInitialPeriod('month'));
  const { signedInUser } = useContext(UserContext);
  const { data: fmdConfigs } = useFmdConfigs(signedInUser);

  const { data: commutesToWorkData } = useCommutesToWork({ user: signedInUser });
  const commutesToWork = useMemo<TCommuteToWork[] | undefined>(() => {
    return commutesToWorkData?.results
      .filter(({ enabled }) => enabled)
      .map(
        ({
          id,
          distance_in_meters_start_end: homeToWorkDistance,
          distance_in_meters_end_start: workToHomeDistance,
          geo_start,
          geo_start_title,
          geo_end,
          geo_end_title,
        }) => ({
          id,
          home: {
            type: 'Feature',
            geometry: geo_start,
            properties: { title: geo_start_title },
          },
          work: {
            type: 'Feature',
            geometry: geo_end,
            properties: { title: geo_end_title },
          },
          homeToWorkDistance,
          workToHomeDistance,
        }),
      );
  }, [commutesToWorkData]);

  // Disabled trips are ignored: their occurrences are never fetched
  const commuteToWorkIds = useMemo(() => commutesToWork?.map(({ id }) => id), [commutesToWork]);
  const { data: commutesToWorkOccurrencesData } = useCommutesToWorkOccurrences({
    user: signedInUser,
    period,
    commuteToWorkIds,
  });

  const commuteToWorkOccurrencesMap = useMemo(
    () => toOccurrencesMap(commutesToWorkOccurrencesData),
    [commutesToWorkOccurrencesData],
  );

  return (
    <PrivatePage>
      <div className="flex flex-col items-stretch gap-12 grow @container">
        <div className="flex flex-col gap-6">
          <div className="flex gap-3 items-center justify-between">
            <h1 className="font-display text-xl font-semibold text-muted">
              Forfait mobilités durables
            </h1>
            <div className="lg:hidden">
              <IconButton
                Icon={GearSixIcon}
                label="Mes trajets"
                onClick={() => {
                  const element = document.getElementById('config-card');
                  if (element) element.scrollIntoView();
                }}
              />
            </div>
          </div>
          <PeriodSelector period={period} periodTypes={['month']} setPeriod={setPeriod} />
        </div>
        <FMDHero
          configs={fmdConfigs}
          occurrencesMap={commuteToWorkOccurrencesMap}
          period={period}
        />
        <div className="flex flex-col lg:flex-row gap-12 items-stretch">
          <section aria-label="Calendrier des trajets" className="min-w-0 lg:grow">
            <Calendar
              commutesToWork={commutesToWork}
              commuteToWorkOccurrencesMap={commuteToWorkOccurrencesMap}
              configs={fmdConfigs}
              period={period}
            />
          </section>
          <div className="flex flex-col-reverse lg:flex-col gap-12 w-full lg:w-80 shrink-0">
            <ConfigCard commutesToWork={commutesToWork} />
            <CompensationCard
              commutesToWork={commutesToWork}
              commuteToWorkIds={commuteToWorkIds}
              configs={fmdConfigs}
              period={period}
            />
          </div>
        </div>
      </div>
    </PrivatePage>
  );
}
