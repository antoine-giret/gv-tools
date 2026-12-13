import { ArrowsClockwiseIcon, LightningSlashIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { useContext, useMemo } from 'react';

import { UserContext } from '../context';
import {
  getSyncPercent,
  useTracesSync,
  useTracesSyncProgress,
} from '../hooks/queries/use-traces-sync';

export function EmptyState({ period }: { period: TPeriod }) {
  const { signedInUser } = useContext(UserContext);
  const { isFetching: syncing } = useTracesSync(signedInUser);
  const { data: progress } = useTracesSyncProgress(signedInUser, syncing);
  const percent = getSyncPercent(progress);
  const isCurrent = useMemo(() => {
    const now = new Date();

    return period.startDate.getTime() <= now.getTime() && period.endDate.getTime() >= now.getTime();
  }, [period]);

  // The traces may only be missing because they are not synced yet
  if (syncing)
    return (
      <div className="flex flex-col items-center gap-3 py-12" role="status">
        <ArrowsClockwiseIcon aria-hidden="true" className="size-12 animate-spin text-accent" />
        <div className="flex flex-col items-center">
          <span className="text-center font-display text-2xl font-semibold">
            Synchronisation des traces…
            {percent !== null && <span className="text-accent"> {percent}&nbsp;%</span>}
          </span>
          <span className="text-center text-muted">
            Vos trajets apparaîtront ici dès qu'ils seront récupérés.
          </span>
        </div>
        {percent !== null && (
          <div className="h-2 w-64 max-w-full overflow-hidden rounded-full bg-subtle">
            <div
              className="h-full rounded-full bg-accent transition-[width]"
              style={{ width: `${percent}%` }}
            />
          </div>
        )}
      </div>
    );

  return (
    <div className="flex flex-col gap-3 items-center py-12">
      <LightningSlashIcon aria-hidden="true" className="size-12 text-muted" />
      <div className="flex flex-col items-center">
        <span className="text-center font-display font-semibold text-2xl">
          Aucun trajet n'a été enregistré sur cette période
        </span>
        <span className="text-center text-muted">
          {isCurrent
            ? "Il n'est pas encore trop tard, il faut juste sortir le vélo du garage..."
            : 'Il serait bien de ne pas reproduire cette hérésie...'}
        </span>
      </div>
    </div>
  );
}
