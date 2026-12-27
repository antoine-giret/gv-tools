'use client';

import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react/ssr';
import { periodTypes as defaultPeriodTypes, TPeriod, TPeriodType } from '@repo/models';
import { useContext, useMemo } from 'react';
import { match } from 'ts-pattern';

import { UserContext } from '../context';
import { formatShortWeek, getInitialPeriod, isCurrentPeriod } from '../utils/period';

import { Button } from './button';
import { IconButton } from './icon-button';
import { Select } from './select';
import { Tooltip } from './tooltip';

const periodTypesLabels: { [key in TPeriodType]: string } = {
  month: 'Mois',
  week: 'Semaine',
  year: 'Année',
  allTime: 'Tout',
};

const navigationLabels = {
  week: { prev: 'Semaine précédente', next: 'Semaine suivante' },
  month: { prev: 'Mois précédent', next: 'Mois suivant' },
  year: { prev: 'Année précédente', next: 'Année suivante' },
};

function formatPeriod(period: TPeriod) {
  if (period.type === 'week') {
    const { days, year } = formatShortWeek(period);

    return (
      <>
        {days} <span className="block text-xs font-normal text-muted">{year}</span>
      </>
    );
  }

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
    <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
      {periodTypes.length > 1 && (
        <div className={`w-24 ${periodType === 'allTime' ? 'max-sm:w-full' : ''}`}>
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
        <>
          {/* The buttons have the color of the block: theirs has to change on hover */}
          <div className="flex h-control items-center justify-between rounded-md bg-subtle max-sm:grow [&_button:focus]:bg-line [&_button:hover]:bg-line">
            <Tooltip label={navigationLabels[periodType].prev} position="bottom">
              <IconButton
                disabled={!prevPeriod}
                Icon={CaretLeftIcon}
                label={navigationLabels[periodType].prev}
                onClick={() => prevPeriod && setPeriod(prevPeriod)}
              />
            </Tooltip>
            {/* Wide enough for the arrows not to move from one period to the next */}
            <span
              aria-live="polite"
              className="min-w-30 text-center leading-4 font-semibold first-letter:uppercase"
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
            <div className="max-sm:w-full">
              <Button
                label="Aujourd'hui"
                onClick={() => setPeriod(getInitialPeriod(periodType))}
                size="sm"
                variant="text"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
