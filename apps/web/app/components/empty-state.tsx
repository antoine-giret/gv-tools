import { LightningSlashIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { useMemo } from 'react';

export function EmptyState({ period }: { period: TPeriod }) {
  const isCurrent = useMemo(() => {
    const now = new Date();

    return period.startDate.getTime() <= now.getTime() && period.endDate.getTime() >= now.getTime();
  }, [period]);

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
