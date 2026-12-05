import { ReactNode } from 'react';

import { Skeleton } from './skeleton';

export function StatCard({
  children,
  label,
  truncateLabel = false,
  value,
}: {
  children?: ReactNode;
  label: ReactNode;
  truncateLabel?: boolean;
  value: string | undefined;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {value !== undefined ? (
        <span className="font-display text-4xl font-semibold leading-none">{value}</span>
      ) : (
        <Skeleton size="xl" variant="text" width="w-[50%]" />
      )}
      <span className={`max-w-full text-muted ${truncateLabel ? 'truncate' : ''}`}>{label}</span>
      {children}
    </div>
  );
}
