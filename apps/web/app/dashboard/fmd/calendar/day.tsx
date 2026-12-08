import { CheckIcon, PlusIcon } from '@phosphor-icons/react/ssr';
import { TCommuteToWorkOccurence } from '@repo/models';

import { Skeleton, Tooltip } from '../../../components';

export type TDirection = TCommuteToWorkOccurence['direction'];

export type TCommuteStatus = 'validated' | 'candidate' | 'missing';

export function isValidated({ enabled, candidate }: TCommuteToWorkOccurence) {
  return enabled && !candidate;
}

// Candidate and disabled occurrences are both suggestions the user can add
export function getCommuteStatus(occurrences: TCommuteToWorkOccurence[]): TCommuteStatus {
  if (occurrences.some(isValidated)) return 'validated';

  return occurrences.length > 0 ? 'candidate' : 'missing';
}

// The three states differ by shape (fill, dashes, outline) and not by color alone
export const statusStyles: {
  [key in TCommuteStatus]: { className: string; Icon: typeof CheckIcon | null };
} = {
  validated: { className: 'bg-accent-fill text-[#17211c]', Icon: CheckIcon },
  candidate: { className: 'border-2 border-dashed border-accent text-accent', Icon: null },
  missing: { className: 'border border-line text-muted', Icon: PlusIcon },
};

export function Day({
  commuteToWorkOccurrencesMap,
  day: { date },
  workDay,
  onSelect,
}: {
  commuteToWorkOccurrencesMap:
    | { homeToWork: TCommuteToWorkOccurence[]; workToHome: TCommuteToWorkOccurence[] }
    | undefined;
  day: { date: Date; key: string };
  onSelect: (direction: TDirection, status: TCommuteStatus) => void;
  workDay: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={`text-sm ${workDay ? '' : 'text-muted'}`}>{date.getDate()}</span>
      {workDay && (
        <>
          <CommuteButton
            direction="aller"
            onSelect={(status) => onSelect('homeToWork', status)}
            status={
              commuteToWorkOccurrencesMap &&
              getCommuteStatus(commuteToWorkOccurrencesMap.homeToWork)
            }
          />
          <CommuteButton
            direction="retour"
            onSelect={(status) => onSelect('workToHome', status)}
            status={
              commuteToWorkOccurrencesMap &&
              getCommuteStatus(commuteToWorkOccurrencesMap.workToHome)
            }
          />
        </>
      )}
    </div>
  );
}

const labels: { [key in TCommuteStatus]: (direction: 'aller' | 'retour') => string } = {
  validated: () => 'Voir le trajet',
  candidate: () => 'Voir la suggestion',
  missing: (direction) => `Ajouter ${direction === 'aller' ? "l'aller" : 'le retour'} manuellement`,
};

function CommuteButton({
  direction,
  status,
  onSelect,
}: {
  direction: 'aller' | 'retour';
  onSelect: (status: TCommuteStatus) => void;
  status: TCommuteStatus | undefined;
}) {
  if (!status) return <Skeleton height="h-7" variant="rounded" width="w-full" />;

  const { className, Icon } = statusStyles[status];
  const label = labels[status](direction);

  return (
    <Tooltip label={label} position="bottom" style={{ display: 'block' }}>
      <button
        aria-label={label}
        className={`flex h-7 w-full cursor-pointer items-center justify-center rounded-sm text-sm font-semibold outline-offset-2 outline-accent hover:opacity-80 focus-visible:outline-2 ${className}`}
        // Missing commutes have nothing to show for now
        onClick={status === 'missing' ? undefined : () => onSelect(status)}
        type="button"
      >
        {Icon ? <Icon aria-hidden="true" className="size-4" /> : '?'}
      </button>
    </Tooltip>
  );
}
