import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  BriefcaseIcon,
  GearSixIcon,
  HouseIcon,
  PencilSimpleIcon,
  TrashIcon,
} from '@phosphor-icons/react/ssr';
import { TCommuteToWork, TPoint } from '@repo/models';
import { useContext, useState } from 'react';

import { Card, Menu, Skeleton } from '../../../components';
import { UserContext } from '../../../context';
import {
  useDeleteCommute,
  useSetCommuteEndDate,
} from '../../../hooks/queries/use-commutes-to-work';
import { fromDayKey } from '../../../utils/fmd';
import { statsMap } from '../../stats/types';

import { ArchiveDialog, CommuteDialog } from './commute-dialog';

const { format: formatDistance } = statsMap.distance;
const longDate = new Intl.DateTimeFormat('fr', { dateStyle: 'long' });

const formatDay = (key: string) => longDate.format(fromDayKey(key));

export function CommutesToWork({
  commutesToWork,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
}) {
  const { signedInUser } = useContext(UserContext);
  const [editing, setEditing] = useState<TCommuteToWork | null>(null);
  const [archiving, setArchiving] = useState<TCommuteToWork | null>(null);
  const [showPast, setShowPast] = useState(false);
  const setEndDate = useSetCommuteEndDate(signedInUser);
  const deleteCommute = useDeleteCommute(signedInUser);

  if (!commutesToWork) return <CommuteToWork />;

  const past = commutesToWork.filter(({ endDate }) => endDate);

  const renderCommute = (commute: TCommuteToWork) => {
    const title =
      commutesToWork.length > 1
        ? `Trajet vélotaf ${commutesToWork.indexOf(commute) + 1}`
        : 'Trajet vélotaf';

    return (
      <CommuteToWork commuteToWork={commute} key={commute.id} title={title}>
        <Menu
          Icon={GearSixIcon}
          items={[
            { Icon: PencilSimpleIcon, label: 'Modifier', onClick: () => setEditing(commute) },
            commute.endDate
              ? {
                  Icon: ArrowCounterClockwiseIcon,
                  label: 'Réactiver',
                  onClick: () => {
                    if (!setEndDate.isPending) setEndDate.mutate({ id: commute.id, endDate: null });
                  },
                }
              : { Icon: ArchiveIcon, label: 'Archiver', onClick: () => setArchiving(commute) },
            {
              danger: true,
              Icon: TrashIcon,
              label: 'Supprimer',
              onClick: () => {
                if (
                  !deleteCommute.isPending &&
                  confirm(
                    `Supprimer ce trajet et tous ses jours, même validés ou ajoutés à la main ? Vos indemnités passées vont baisser.${commute.endDate ? '' : ' Pour garder le passé, archivez-le plutôt.'}`,
                  )
                )
                  deleteCommute.mutate(commute.id);
              },
            },
          ]}
          label={`Actions : ${title}`}
        />
      </CommuteToWork>
    );
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        {commutesToWork.length === 0 && (
          <p className="text-muted">
            Ajoutez votre trajet domicile-travail pour compter vos jours de vélotaf.
          </p>
        )}
        {commutesToWork.filter(({ endDate }) => !endDate).map(renderCommute)}
        {past.length > 0 && (
          <button
            aria-expanded={showPast}
            className="cursor-pointer self-start pointer-coarse:min-h-11 text-sm font-semibold text-accent hover:underline"
            onClick={() => setShowPast((value) => !value)}
            type="button"
          >
            {showPast ? 'Masquer les anciens trajets' : `Voir les anciens trajets (${past.length})`}
          </button>
        )}
        {showPast && past.map(renderCommute)}
      </div>
      {(setEndDate.isError || deleteCommute.isError) && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          Le trajet n'a pas pu être modifié.
        </p>
      )}
      {editing && (
        <CommuteDialog
          commute={editing}
          commutesToWork={commutesToWork}
          onClose={() => setEditing(null)}
        />
      )}
      {archiving && <ArchiveDialog commute={archiving} onClose={() => setArchiving(null)} />}
    </>
  );
}

function CommuteToWork({
  children,
  title,
  commuteToWork,
}: {
  children?: React.ReactNode;
  commuteToWork?: TCommuteToWork;
  title?: string;
}) {
  const { startDate, endDate } = commuteToWork ?? {};

  return (
    <Card>
      <div className="flex flex-col gap-2 p-4">
        {title && (
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-muted">{title}</h3>
            {children}
          </div>
        )}
        <Address Icon={HouseIcon} label="Domicile" point={commuteToWork?.home} />
        <Address Icon={BriefcaseIcon} label="Travail" point={commuteToWork?.work} />
        {(startDate || endDate) && (
          <span className="text-sm text-muted">
            {startDate && endDate
              ? `Du ${formatDay(startDate)} au ${formatDay(endDate)}`
              : startDate
                ? `Depuis le ${formatDay(startDate)}`
                : `Jusqu'au ${formatDay(endDate as string)}`}
          </span>
        )}
        <div className="mt-1 grid grid-cols-2 gap-4">
          <Distance distance={commuteToWork?.homeToWorkDistance} label="aller" />
          <Distance distance={commuteToWork?.workToHomeDistance} label="retour" />
        </div>
      </div>
    </Card>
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
          <span className="text-sm">{point.properties.title || 'Adresse sans nom'}</span>
        ) : (
          <Skeleton size="sm" variant="text" width="w-[80%]" />
        )}
      </div>
    </div>
  );
}

// Undefined while loading, null when Geovelo had none
function Distance({ label, distance }: { distance: number | null | undefined; label: string }) {
  return (
    <div className="flex flex-col">
      {distance === undefined ? (
        <Skeleton size="xl" variant="text" width="w-16" />
      ) : (
        <span className="font-display text-2xl font-semibold leading-none">
          {distance === null ? '—' : <>{formatDistance(distance)}&nbsp;km</>}
        </span>
      )}
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}
