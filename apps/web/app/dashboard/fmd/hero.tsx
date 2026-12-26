import { TCommuteToWork, TCommuteToWorkOccurencesMap, TPeriod } from '@repo/models';
import { useState } from 'react';

import { Button, Skeleton } from '../../components';
import { getPeriodSummary, TFmdConfig } from '../../utils/fmd';

import { OccurrencesDialog } from './calendar/occurrences-dialog';

export function FMDHero({
  commutesToWork,
  configs,
  occurrencesMap,
  period,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
  configs: TFmdConfig[] | undefined;
  occurrencesMap: TCommuteToWorkOccurencesMap | undefined;
  period: TPeriod;
}) {
  const [reviewing, setReviewing] = useState(false);

  if (!occurrencesMap)
    return (
      <div className="flex flex-col gap-3">
        <div className="h-[clamp(3.5rem,10cqw,7.5rem)] w-[min(12rem,40cqw)] animate-pulse rounded-md bg-line" />
        <Skeleton size="lg" variant="text" width="w-[300px]" />
      </div>
    );

  const { workingDays, validated, candidates } = getPeriodSummary(period, occurrencesMap, configs);
  // The next one takes its place in the dialog once it is validated or refused
  const [candidate] = candidates;
  // All checked: does not open again for another month
  if (reviewing && !candidate) setReviewing(false);

  const month = new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' }).format(
    period.startDate,
  );

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="font-display text-[clamp(4rem,12cqw,8.5rem)] font-extrabold leading-[0.85] tracking-tight">
        {validated}
      </p>
      <p className="max-w-[34em] text-xl">
        {validated > 1 ? 'trajets vélotaf validés' : 'trajet vélotaf validé'} en {month}, sur{' '}
        {workingDays} jours applicables.
        {candidate &&
          ` ${candidates.length} ${candidates.length > 1 ? 'trajets restent' : 'trajet reste'} à valider.`}
      </p>
      {candidate && (
        <div className="flex">
          <Button label="Vérifier" onClick={() => setReviewing(true)} variant="outlined" />
        </div>
      )}
      {reviewing && candidate && (
        <OccurrencesDialog
          {...candidate}
          commutesToWork={commutesToWork}
          onClose={() => setReviewing(false)}
          remaining={candidates.length}
        />
      )}
    </div>
  );
}
