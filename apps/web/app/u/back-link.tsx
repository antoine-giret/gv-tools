import { ArrowLeftIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';

export function BackLink({ userId, username }: { userId: string; username: string }) {
  return (
    <Link
      className="flex w-fit items-center gap-2 rounded-md font-semibold text-accent outline-offset-2 outline-accent hover:underline focus-visible:outline-2 pointer-coarse:min-h-11"
      href={`/u/${userId}`}
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4" />
      {username}
    </Link>
  );
}
