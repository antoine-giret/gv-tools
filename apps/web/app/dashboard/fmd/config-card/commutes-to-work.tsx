import { BriefcaseIcon, HouseIcon, PlusIcon } from '@phosphor-icons/react/ssr';
import { TCommuteToWork, TPoint } from '@repo/models';
import { useContext, useState } from 'react';

import { Button, Skeleton } from '../../../components';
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
  const [editing, setEditing] = useState<TCommuteToWork | 'new' | null>(null);
  const [archiving, setArchiving] = useState<TCommuteToWork | null>(null);
  const [showPast, setShowPast] = useState(false);
  const setEndDate = useSetCommuteEndDate(signedInUser);
  const deleteCommute = useDeleteCommute(signedInUser);

  if (!commutesToWork)
    return (
      <div className="flex flex-col border-t-2 border-foreground">
        <CommuteToWork />
      </div>
    );

  const past = commutesToWork.filter(({ endDate }) => endDate);

  const renderCommute = (commute: TCommuteToWork) => (
    <CommuteToWork
      commuteToWork={commute}
      key={commute.id}
      title={
        commutesToWork.length > 1
          ? `Trajet vélotaf ${commutesToWork.indexOf(commute) + 1}`
          : undefined
      }
    >
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <TextButton label="Modifier" onClick={() => setEditing(commute)} />
        {commute.endDate ? (
          <TextButton
            disabled={setEndDate.isPending}
            label="Réactiver"
            onClick={() => setEndDate.mutate({ id: commute.id, endDate: null })}
          />
        ) : (
          <TextButton label="Archiver" onClick={() => setArchiving(commute)} />
        )}
        <TextButton
          disabled={deleteCommute.isPending}
          label="Supprimer"
          onClick={() => {
            if (
              confirm(
                `Supprimer ce trajet et tous ses jours, même validés ou ajoutés à la main ? Vos indemnités passées vont baisser.${commute.endDate ? '' : ' Pour garder le passé, archivez-le plutôt.'}`,
              )
            )
              deleteCommute.mutate(commute.id);
          }}
        />
      </div>
    </CommuteToWork>
  );

  return (
    <>
      <div className="flex flex-col border-t-2 border-foreground">
        {commutesToWork.length === 0 && (
          <p className="border-b border-line py-4 text-muted">
            Ajoutez votre trajet domicile-travail pour compter vos jours de vélotaf.
          </p>
        )}
        {commutesToWork.filter(({ endDate }) => !endDate).map(renderCommute)}
        {past.length > 0 && (
          <button
            aria-expanded={showPast}
            className="cursor-pointer self-start py-3 text-sm font-semibold text-accent hover:underline"
            onClick={() => setShowPast((value) => !value)}
            type="button"
          >
            {showPast ? 'Masquer les anciens trajets' : `Voir les anciens trajets (${past.length})`}
          </button>
        )}
        {showPast && past.map(renderCommute)}
      </div>
      {(setEndDate.isError || deleteCommute.isError) && (
        <p className="text-sm text-record" role="alert">
          Le trajet n'a pas pu être modifié.
        </p>
      )}
      <div className="self-start">
        <Button
          Icon={PlusIcon}
          label="Ajouter un trajet"
          onClick={() => setEditing('new')}
          variant="outlined"
        />
      </div>
      {editing && (
        <CommuteDialog
          commute={editing === 'new' ? undefined : editing}
          commutesToWork={commutesToWork}
          onClose={() => setEditing(null)}
        />
      )}
      {archiving && <ArchiveDialog commute={archiving} onClose={() => setArchiving(null)} />}
    </>
  );
}

function TextButton({
  disabled,
  label,
  onClick,
}: {
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="cursor-pointer text-sm font-semibold text-accent hover:underline disabled:text-muted"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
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
    <div className="flex flex-col gap-2 border-b border-line py-4">
      {title && <span className="text-sm font-semibold text-muted">{title}</span>}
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
      {children}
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
