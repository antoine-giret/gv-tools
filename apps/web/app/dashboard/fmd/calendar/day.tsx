import { CheckIcon, PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react/ssr';
import { TCommuteToWorkOccurence } from '@repo/models';

import { Skeleton, Tooltip } from '../../../components';

export type TDirection = TCommuteToWorkOccurence['direction'];

export type TCommuteStatus = 'validated' | 'manual' | 'candidate' | 'missing';

export function isValidated({ status }: TCommuteToWorkOccurence) {
  return status === 'validated';
}

// Potential and refused occurrences are both suggestions the user can add
export function getCommuteStatus(occurrences: TCommuteToWorkOccurence[]): TCommuteStatus {
  const validated = occurrences.filter(isValidated);
  if (validated.length > 0)
    return validated.every(({ userTraceId }) => !userTraceId) ? 'manual' : 'validated';

  return occurrences.length > 0 ? 'candidate' : 'missing';
}

// The states differ by shape (fill, dashes, outline) and not by color alone
export const statusStyles: {
  [key in TCommuteStatus]: { className: string; Icon: typeof CheckIcon | null };
} = {
  validated: { className: 'bg-accent-fill text-[#17211c]', Icon: CheckIcon },
  manual: { className: 'bg-accent-fill text-[#17211c]', Icon: PencilSimpleIcon },
  candidate: { className: 'border-2 border-dashed border-accent text-accent', Icon: null },
  missing: { className: 'border border-line text-muted', Icon: PlusIcon },
};

export function Day({
  commuteToWorkOccurrencesMap,
  day: { date },
  workDay,
  canAdd,
  onSelect,
}: {
  canAdd: boolean;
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
            canAdd={canAdd}
            direction="aller"
            onSelect={(status) => onSelect('homeToWork', status)}
            status={
              commuteToWorkOccurrencesMap &&
              getCommuteStatus(commuteToWorkOccurrencesMap.homeToWork)
            }
          />
          <CommuteButton
            canAdd={canAdd}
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
  manual: () => 'Voir le trajet ajouté manuellement',
  candidate: () => 'Voir la suggestion',
  missing: (direction) => `Ajouter ${direction === 'aller' ? "l'aller" : 'le retour'} manuellement`,
};

function CommuteButton({
  canAdd,
  direction,
  status,
  onSelect,
}: {
  canAdd: boolean;
  direction: 'aller' | 'retour';
  onSelect: (status: TCommuteStatus) => void;
  status: TCommuteStatus | undefined;
}) {
  if (!status) return <Skeleton height="h-7" variant="rounded" width="w-full" />;

  const { className, Icon } = statusStyles[status];
  // A future day cannot be added yet
  const disabled = status === 'missing' && !canAdd;
  const label = disabled ? 'Non détecté' : labels[status](direction);

  return (
    <Tooltip label={label} position="bottom" style={{ display: 'block' }}>
      <button
        aria-label={label}
        className={`flex h-7 w-full cursor-pointer items-center justify-center rounded-sm text-sm font-semibold outline-offset-2 outline-accent hover:opacity-80 focus-visible:outline-2 disabled:cursor-default disabled:opacity-50 ${className}`}
        disabled={disabled}
        onClick={() => onSelect(status)}
        type="button"
      >
        {Icon ? <Icon aria-hidden="true" className="size-4" /> : '?'}
      </button>
    </Tooltip>
  );
}
