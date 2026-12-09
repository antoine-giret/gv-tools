import { TPeriod } from '@repo/models';

import { TValues } from '../types';

export function DaysCalendarDescription({
  exported,
  period,
  values: { maxActiveDaysInARow, currentActiveDaysInARow },
}: {
  exported?: boolean;
  period: TPeriod;
  values: TValues;
}) {
  if (!maxActiveDaysInARow) return null;

  // The current streak is only computed for the current year.
  const isYear = period.type === 'year';
  const periodLabel = isYear ? 'cette année' : 'ce mois-ci';
  const isBest = currentActiveDaysInARow === maxActiveDaysInARow;
  const daysForBest = maxActiveDaysInARow - currentActiveDaysInARow + 1;
  const record = (
    <>
      Meilleure série de{' '}
      <span className="font-semibold text-foreground">
        {maxActiveDaysInARow} {maxActiveDaysInARow > 1 ? 'jours' : 'jour'}
      </span>{' '}
      {maxActiveDaysInARow > 1 ? 'consécutifs' : 'consécutif'} {periodLabel}&nbsp;🔥
    </>
  );

  // The image is shared later on: the current streak would already be outdated.
  if (exported) return <p className="text-muted">{record}</p>;

  return (
    <>
      <p className="text-muted">
        {currentActiveDaysInARow > 0 ? (
          <>
            <span className={isBest ? 'font-semibold text-foreground' : ''}>
              {currentActiveDaysInARow} {currentActiveDaysInARow > 1 ? 'jours' : 'jour'}
            </span>{' '}
            {currentActiveDaysInARow > 1 ? 'consécutifs' : 'consécutif'} en cours
            {isBest ? " (meilleure série de l'année\u00a0🔥)" : ''}
          </>
        ) : (
          record
        )}
      </p>
      {isYear && !isBest && (
        <p className="text-muted">
          Plus que {daysForBest} {daysForBest > 1 ? 'jours' : 'jour'} pour dépasser le record de{' '}
          <span className="font-semibold text-foreground">
            {maxActiveDaysInARow} {maxActiveDaysInARow > 1 ? 'jours' : 'jour'}
          </span>{' '}
          réalisé cette année&nbsp;🔥
        </p>
      )}
    </>
  );
}
