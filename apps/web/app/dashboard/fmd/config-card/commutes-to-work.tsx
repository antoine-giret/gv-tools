import { BriefcaseIcon, HouseIcon } from '@phosphor-icons/react/ssr';
import { TCommuteToWork, TPoint } from '@repo/models';
import { useMemo } from 'react';

import { Skeleton } from '../../../components';
import { statsMap } from '../../stats/types';

const { format: formatDistance } = statsMap.distance;

export function CommutesToWork({
  commutesToWork,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
}) {
  return (
    <div className="flex flex-col border-t-2 border-foreground">
      {commutesToWork?.map((commuteToWork, index) => (
        <CommuteToWork
          commuteToWork={commuteToWork}
          key={commuteToWork.id}
          title={commutesToWork.length > 1 ? `Trajet vélotaf ${index + 1}` : undefined}
        />
      )) || <CommuteToWork />}
    </div>
  );
}

export function CommuteToWork({
  title,
  commuteToWork,
}: {
  commuteToWork?: TCommuteToWork;
  title?: string;
}) {
  const home = useMemo(() => commuteToWork?.home, [commuteToWork]);
  const work = useMemo(() => commuteToWork?.work, [commuteToWork]);
  const homeToWorkDistance = useMemo(() => commuteToWork?.homeToWorkDistance, [commuteToWork]);
  const workToHomeDistance = useMemo(() => commuteToWork?.workToHomeDistance, [commuteToWork]);

  return (
    <div className="flex flex-col gap-2 border-b border-line py-4">
      {title && <span className="text-sm font-semibold text-muted">{title}</span>}
      <Address Icon={HouseIcon} label="Domicile" point={home} />
      <Address Icon={BriefcaseIcon} label="Travail" point={work} />
      <div className="mt-1 grid grid-cols-2 gap-4">
        <Distance distance={homeToWorkDistance} label="aller" />
        <Distance distance={workToHomeDistance} label="retour" />
      </div>
    </div>
  );
}

function Address({
  Icon,
  label,
  point,
}: {
  Icon: typeof HouseIcon;
  label: string;
  point: TPoint | undefined;
}) {
  return (
    <div className="flex items-center gap-3">
      <Icon aria-label={label} className="size-4 shrink-0 text-muted" role="img" />
      <div className="grow truncate">
        {point ? (
          <span className="text-sm">{point.properties.title}</span>
        ) : (
          <Skeleton size="sm" variant="text" width="w-[80%]" />
        )}
      </div>
    </div>
  );
}

function Distance({ label, distance }: { distance: number | undefined; label: string }) {
  return (
    <div className="flex flex-col">
      {distance ? (
        <span className="font-display text-2xl font-semibold leading-none">
          {formatDistance(distance)}&nbsp;km
        </span>
      ) : (
        <Skeleton size="xl" variant="text" width="w-16" />
      )}
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}
