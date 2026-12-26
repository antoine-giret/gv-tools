import { TCommuteToWork, TCommuteToWorkOccurencesMap, TPeriod } from '@repo/models';
import { useContext, useState } from 'react';

import { Button, Skeleton } from '../../components';
import { UserContext } from '../../context';
import { getPeriodAmount, getPeriodSummary, TFmdConfig, toDayKey } from '../../utils/fmd';

import { OccurrencesDialog } from './calendar/occurrences-dialog';
import { ConfigDialog } from './compensation-card/config-dialog';
import { euros, formatDay } from './format';

export function FMDHero({
  commutesToWork,
  configs,
  cyclesOccurrencesMap,
  occurrencesMap,
  period,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
  configs: TFmdConfig[] | undefined;
  cyclesOccurrencesMap: TCommuteToWorkOccurencesMap | undefined;
  occurrencesMap: TCommuteToWorkOccurencesMap | undefined;
  period: TPeriod;
}) {
  const { signedInUser } = useContext(UserContext);
  const [reviewing, setReviewing] = useState(false);
  const [addingConfig, setAddingConfig] = useState(false);

  if (!occurrencesMap || !configs)
    return (
      <div className="flex flex-col gap-3">
        <div className="h-[clamp(3rem,15cqw,7.5rem)] w-[min(28rem,80cqw)] animate-pulse rounded-md bg-line" />
        <Skeleton size="lg" variant="text" width="w-[300px]" />
      </div>
    );

  const { workingDays, validated, candidates } = getPeriodSummary(period, occurrencesMap, configs);
  const compensation = getPeriodAmount(
    configs,
    toDayKey(period.startDate),
    toDayKey(period.endDate),
    cyclesOccurrencesMap,
    commutesToWork,
  );
  // The next one takes its place in the dialog once it is validated or refused
  const [candidate] = candidates;
  // All checked: does not open again for another month
  if (reviewing && !candidate) setReviewing(false);

  const month = new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' }).format(
    period.startDate,
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex gap-[clamp(1.25rem,6cqw,4rem)]">
        <Figure
          label={validated > 1 ? 'trajets validés' : 'trajet validé'}
          value={`${validated}`}
        />
        {compensation === null ? (
          <div className="h-[clamp(3rem,15cqw,7.5rem)] w-[min(18rem,45cqw)] animate-pulse rounded-md bg-line" />
        ) : (
          compensation.type !== 'none' && (
            <Figure
              label={
                compensation.type === 'fixed'
                  ? 'par an'
                  : `d'indemnité${compensation.withFixed ? ', hors montant annuel fixe' : ''}`
              }
              value={euros.format(compensation.amount)}
            />
          )
        )}
      </div>
      <p className="max-w-[34em] text-xl">
        En {month}, sur {workingDays} jours applicables.
        {candidate &&
          ` ${candidates.length} ${candidates.length > 1 ? 'trajets restent' : 'trajet reste'} à valider.`}
      </p>
      {compensation?.type === 'variable' && compensation.cycle && <Cycle {...compensation.cycle} />}
      {(candidate || compensation?.type === 'none') && (
        <div className="flex flex-wrap gap-3">
          {candidate && (
            <Button label="Vérifier" onClick={() => setReviewing(true)} variant="outlined" />
          )}
          {compensation?.type === 'none' && (
            <Button
              label="Calculer mon indemnité"
              onClick={() => setAddingConfig(true)}
              variant="outlined"
            />
          )}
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
      {addingConfig && (
        <ConfigDialog
          config={undefined}
          onClose={() => setAddingConfig(false)}
          user={signedInUser}
        />
      )}
    </div>
  );
}

// Small enough for both to stay on a line on the smallest phones
function Figure({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex flex-col gap-2">
      <span className="font-display text-[clamp(2.75rem,16cqw,8.5rem)] font-extrabold leading-[0.85] tracking-tight whitespace-nowrap">
        {value}
      </span>
      <span className="text-muted">{label}</span>
    </p>
  );
}

function Cycle({
  amount,
  cap,
  start,
  end,
}: {
  amount: number;
  cap: number | null;
  end: string;
  start: string;
}) {
  const capped = cap !== null && amount >= cap;
  const dates =
    end < toDayKey(new Date())
      ? `du ${formatDay(start)} au ${formatDay(end)}`
      : `depuis le ${formatDay(start)}`;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted">
        {capped ? (
          <>
            <span className="font-semibold text-foreground">
              Plafond de {euros.format(cap)} atteint
            </span>
            , {dates}
          </>
        ) : (
          <>
            <span className="font-semibold text-foreground">{euros.format(amount)}</span>
            {cap !== null && ` sur ${euros.format(cap)}`} {dates}
          </>
        )}
      </p>
      {cap !== null && (
        <div aria-hidden="true" className="h-2 max-w-md overflow-hidden rounded-full bg-subtle">
          <div
            className="h-full rounded-full bg-accent-fill"
            style={{ width: `${capped ? 100 : (amount / cap) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
