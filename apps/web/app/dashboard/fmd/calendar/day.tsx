import { CheckIcon, PlusIcon } from '@heroicons/react/24/solid';
import { TCommuteToWorkOccurence } from '@repo/models';

import { Skeleton, Tooltip } from '../../../components';

export const workDays = [1, 2, 3, 4, 5];

export type TCommuteStatus = 'validated' | 'candidate' | 'missing';

// Occurrences are sorted with the validated ones first, then the candidates
export function getCommuteStatus(occurrences: TCommuteToWorkOccurence[]): TCommuteStatus {
  const occurrence = occurrences.find(({ enabled }) => enabled);
  if (!occurrence) return 'missing';

  return occurrence.candidate ? 'candidate' : 'validated';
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
}: {
  commuteToWorkOccurrencesMap:
    | { homeToWork: TCommuteToWorkOccurence[]; workToHome: TCommuteToWorkOccurence[] }
    | undefined;
  day: { date: Date; key: string };
}) {
  const workDay = workDays.includes(date.getDay());

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={`text-sm ${workDay ? '' : 'text-muted'}`}>{date.getDate()}</span>
      {workDay && (
        <>
          <CommuteButton
            direction="aller"
            status={
              commuteToWorkOccurrencesMap &&
              getCommuteStatus(commuteToWorkOccurrencesMap.homeToWork)
            }
          />
          <CommuteButton
            direction="retour"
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
  validated: (direction) => `Supprimer ${direction === 'aller' ? 'cet aller' : 'ce retour'}`,
  candidate: (direction) => `Valider ${direction === 'aller' ? 'cet aller' : 'ce retour'}`,
  missing: (direction) => `Ajouter ${direction === 'aller' ? "l'aller" : 'le retour'} manuellement`,
};

function CommuteButton({
  direction,
  status,
}: {
  direction: 'aller' | 'retour';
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
        type="button"
      >
        {Icon ? <Icon aria-hidden="true" className="size-4" /> : '?'}
      </button>
    </Tooltip>
  );
}
