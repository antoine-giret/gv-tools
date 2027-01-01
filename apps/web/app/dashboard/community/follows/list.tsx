import Link from 'next/link';

import { Avatar, Card } from '../../../components';
import type { TFollow } from '../../../utils/follows';

export function List({ children }: { children: React.ReactNode }) {
  return (
    <Card>
      <ul className="flex flex-col divide-y divide-line">{children}</ul>
    </Card>
  );
}

export function Item({
  children,
  error,
  hasLink,
  person: { name, profilePicture, publicId },
  text,
}: {
  // The buttons
  children: React.ReactNode;
  error?: string;
  // The profile of a follower may be private
  hasLink: boolean;
  person: Pick<TFollow, 'name' | 'profilePicture' | 'publicId'>;
  text?: string;
}) {
  return (
    <li className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar size="sm" src={profilePicture} />
          <div className="flex min-w-0 flex-col">
            {hasLink ? (
              <Link
                className="truncate rounded-sm font-semibold outline-offset-2 outline-accent hover:underline focus-visible:outline-2 pointer-coarse:py-3"
                href={`/u/${publicId}`}
              >
                {name}
              </Link>
            ) : (
              <span className="truncate font-semibold">{name}</span>
            )}
            {text && <span className="text-sm text-muted">{text}</span>}
          </div>
        </div>
        <div aria-label={name} className="ml-auto flex flex-wrap justify-end gap-2" role="group">
          {children}
        </div>
      </div>
      {error && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
