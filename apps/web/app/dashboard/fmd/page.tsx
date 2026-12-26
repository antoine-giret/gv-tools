'use client';

import { GearSixIcon } from '@phosphor-icons/react/ssr';
import { TPeriodType } from '@repo/models';
import { useContext, useMemo } from 'react';

import { IconButton, PeriodSelector } from '../../components';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import {
  toOccurrencesMap,
  useCommutesToWork,
  useCommutesToWorkOccurrences,
} from '../../hooks/queries/use-commutes-to-work';
import { useFmdConfigs } from '../../hooks/queries/use-fmd-configs';
import { usePeriod } from '../../hooks/use-period';

import { Calendar } from './calendar';
import { CompensationCard } from './compensation-card';
import { ConfigCard } from './config-card';
import { FMDHero } from './hero';
import { useCyclesOccurrences } from './use-cycles-occurrences';

// Its own month, not shared with the other pages
const periodTypes: TPeriodType[] = ['month'];

export default function FMDPage() {
  const [period, setPeriod] = usePeriod(periodTypes);
  const { signedInUser } = useContext(UserContext);
  const { data: fmdConfigs } = useFmdConfigs(signedInUser);

  const { data: commutesToWork } = useCommutesToWork({ user: signedInUser });

  // Waits for the commutes: the calendar needs both
  const commuteToWorkIds = useMemo(() => commutesToWork?.map(({ id }) => id), [commutesToWork]);
  const { data: commutesToWorkOccurrencesData } = useCommutesToWorkOccurrences({
    user: signedInUser,
    period,
    commuteToWorkIds,
  });

  const cyclesOccurrencesMap = useCyclesOccurrences({
    user: signedInUser,
    configs: fmdConfigs,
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
                label="Aller à mes trajets et à ma règle"
                onClick={() => {
                  const element = document.getElementById('config-card');
                  if (element) element.scrollIntoView();
                }}
              />
            </div>
          </div>
          <PeriodSelector period={period} periodTypes={periodTypes} setPeriod={setPeriod} />
        </div>
        <FMDHero
          commutesToWork={commutesToWork}
          configs={fmdConfigs}
          cyclesOccurrencesMap={cyclesOccurrencesMap}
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
              configs={fmdConfigs}
              cyclesOccurrencesMap={cyclesOccurrencesMap}
              period={period}
            />
          </div>
        </div>
      </div>
    </PrivatePage>
  );
}
