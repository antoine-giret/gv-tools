'use client';

import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react/ssr';
import { periodTypes as defaultPeriodTypes, TPeriod, TPeriodType } from '@repo/models';
import { useContext, useMemo } from 'react';
import { match } from 'ts-pattern';

import { UserContext } from '../context';
import { formatWeek, getInitialPeriod, isCurrentPeriod } from '../utils/period';

import { Button } from './button';
import { IconButton } from './icon-button';
import { Select } from './select';
import { Tooltip } from './tooltip';

const periodTypesLabels: { [key in TPeriodType]: string } = {
  month: 'Par mois',
  week: 'Par semaine',
  year: 'Par an',
  allTime: 'Depuis le début',
};

const navigationLabels = {
  week: { prev: 'Semaine précédente', next: 'Semaine suivante' },
  month: { prev: 'Mois précédent', next: 'Mois suivant' },
  year: { prev: 'Année précédente', next: 'Année suivante' },
};

// Wide enough for the arrows not to move from one period to the next
const labelWidths = { week: 'min-w-46', month: 'min-w-24', year: 'min-w-12' };

function formatPeriod(period: TPeriod) {
  if (period.type === 'week') return formatWeek(period);

  return new Intl.DateTimeFormat('fr', {
    month: period.type === 'month' ? 'short' : undefined,
    year: 'numeric',
  }).format(period.startDate);
}

export function PeriodSelector({
  periodTypes = defaultPeriodTypes,
  period,
  setPeriod,
}: {
  period: TPeriod;
  periodTypes?: readonly TPeriodType[];
  setPeriod: (period: TPeriod) => void;
}) {
  const { signedInUser } = useContext(UserContext);
  const periodType = period.type;
  const prevPeriod = useMemo(() => {
    if (!signedInUser || periodType === 'allTime') return null;

    const { startDate: _startDate, endDate: _endDate } = period;
    const startDate = new Date(_startDate);
    const endDate = new Date(_endDate);

    match(periodType)
      .with('week', () => {
        startDate.setDate(startDate.getDate() - 7);
        endDate.setDate(endDate.getDate() - 7);
      })
      .with('month', () => {
        startDate.setMonth(startDate.getMonth() - 1);
        // Last day of the new month: shifting the end date would turn 31 into the 1st of the next month
        endDate.setFullYear(startDate.getFullYear(), startDate.getMonth() + 1, 0);
      })
      .with('year', () => {
        startDate.setFullYear(startDate.getFullYear() - 1);
        endDate.setFullYear(endDate.getFullYear() - 1);
      })
      .exhaustive();

    const firstDate = new Date(signedInUser.firstDate);
    firstDate.setMonth(0, 1);
    firstDate.setHours(0, 0, 0, 0);

    if (startDate.getTime() < firstDate.getTime()) return null;

    return { type: periodType, startDate, endDate };
  }, [signedInUser, periodType, period]);
  const nextPeriod = useMemo(() => {
    if (periodType === 'allTime' || isCurrentPeriod(period)) return null;

    const { startDate: _startDate, endDate: _endDate } = period;
    const startDate = new Date(_startDate);
    const endDate = new Date(_endDate);

    match(periodType)
      .with('week', () => {
        startDate.setDate(startDate.getDate() + 7);
        endDate.setDate(endDate.getDate() + 7);
      })
      .with('month', () => {
        startDate.setMonth(startDate.getMonth() + 1);
        // Last day of the new month: shifting the end date would turn 31 into the 1st of the next month
        endDate.setFullYear(startDate.getFullYear(), startDate.getMonth() + 1, 0);
      })
      .with('year', () => {
        startDate.setFullYear(startDate.getFullYear() + 1);
        endDate.setFullYear(endDate.getFullYear() + 1);
      })
      .exhaustive();

    return { type: periodType, startDate, endDate };
  }, [periodType, period]);

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 max-sm:w-full">
      {periodTypes.length > 1 && (
        <div className="w-40">
          <Select
            labelHidden
            id="periodType"
            label="Type de période"
            onChange={(type) => {
              if (type === 'allTime') {
                if (!signedInUser) return;

                const startDate = new Date(signedInUser.firstDate);
                const endDate = new Date();
                startDate.setHours(12, 0, 0, 0);
                endDate.setHours(12, 0, 0, 0);

                setPeriod({ type: 'allTime', startDate, endDate });
              } else setPeriod(getInitialPeriod(type));
            }}
            options={periodTypes.map((value) => ({ value, label: periodTypesLabels[value] }))}
            value={periodType}
          />
        </div>
      )}
      {periodType !== 'allTime' && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 max-sm:w-full">
          <div className="flex items-center gap-1 max-sm:w-full max-sm:justify-between">
            <Tooltip label={navigationLabels[periodType].prev} position="bottom">
              <IconButton
                disabled={!prevPeriod}
                Icon={CaretLeftIcon}
                label={navigationLabels[periodType].prev}
                onClick={() => prevPeriod && setPeriod(prevPeriod)}
              />
            </Tooltip>
            <span
              aria-live="polite"
              className={`text-center font-semibold first-letter:uppercase ${labelWidths[periodType]} inline-block`}
            >
              {formatPeriod(period)}
            </span>
            <Tooltip label={navigationLabels[periodType].next} position="bottom">
              <IconButton
                disabled={!nextPeriod}
                Icon={CaretRightIcon}
                label={navigationLabels[periodType].next}
                onClick={() => nextPeriod && setPeriod(nextPeriod)}
              />
            </Tooltip>
          </div>
          {!isCurrentPeriod(period) && (
            <Button
              label="Aujourd'hui"
              onClick={() => setPeriod(getInitialPeriod(periodType))}
              size="sm"
              variant="text"
            />
          )}
        </div>
      )}
    </div>
  );
}
