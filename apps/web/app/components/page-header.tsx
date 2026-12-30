import { ArrowLeftIcon } from '@phosphor-icons/react/ssr';

import { IconButton } from './icon-button';
import { Skeleton } from './skeleton';

// Stays under the header of the site while its page scrolls
export function PageHeader({
  actions,
  back,
  subtitle,
  title,
}: {
  actions?: React.ReactNode;
  back?: { label: string } & ({ href: string } | { onClick: () => void });
  subtitle?: string | null;
  // Undefined while loading, empty when there is none
  title: string | null | undefined;
}) {
  return (
    <header
      className={`sticky top-[calc(4rem+env(safe-area-inset-top))] z-100 flex items-center gap-3 border-b border-line bg-background py-2 md:px-6 ${back ? 'px-3' : 'px-6'}`}
    >
      {back && <IconButton Icon={ArrowLeftIcon} {...back} />}
      <div className="flex min-w-0 grow flex-col">
        {title === undefined ? (
          <Skeleton size="lg" variant="text" width="w-48" />
        ) : (
          <h1
            className={`truncate font-display text-lg font-semibold ${title ? '' : 'text-muted'}`}
          >
            {title || 'Sans titre'}
          </h1>
        )}
        {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
      </div>
      {actions}
    </header>
  );
}
