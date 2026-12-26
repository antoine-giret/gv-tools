'use client';

import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  WarningIcon,
  UserIcon,
} from '@phosphor-icons/react/ssr';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useContext } from 'react';

import { Button, Tooltip } from '../components';
import { UserContext } from '../context';
import {
  getSyncPercent,
  useTracesSync,
  useTracesSyncProgress,
} from '../hooks/queries/use-traces-sync';

function TracesSyncStatus() {
  const { signedInUser } = useContext(UserContext);
  const { data: syncedAt, isFetching, isError } = useTracesSync(signedInUser);
  const { data: progress } = useTracesSyncProgress(signedInUser, isFetching);
  const percent = getSyncPercent(progress);

  if (isFetching)
    return (
      <Tooltip
        focusable
        label={`Synchronisation des traces…${percent !== null ? ` (${percent}\u00a0%)` : ''}`}
        position="bottom-left"
      >
        <ArrowsClockwiseIcon
          aria-label="Synchronisation en cours"
          className="size-4 animate-spin text-muted"
        />
      </Tooltip>
    );

  if (isError)
    return (
      <Tooltip focusable label="Échec de la synchronisation" position="bottom-left">
        <WarningIcon
          aria-label="Échec de la synchronisation"
          className="size-4 text-red-700 dark:text-red-300"
        />
      </Tooltip>
    );

  if (!syncedAt) return null;

  return (
    <Tooltip
      focusable
      label={`Synchronisé le ${syncedAt.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`}
      position="bottom-left"
    >
      <CheckCircleIcon aria-label="Traces synchronisées" className="size-4 text-accent" />
    </Tooltip>
  );
}

export function Nav() {
  const pathname = usePathname();
  const { signedInUser } = useContext(UserContext);

  return (
    <div className="shrink-0 flex items-center gap-3">
      {/* Signed-in users never see the home page: no need to wait for the user */}
      {pathname === '/' && <Button href="/login" label="Se connecter" variant="outlined" />}
      {signedInUser && (
        <div className="flex items-center gap-2">
          <Link
            className="flex items-center gap-2 rounded-md px-2 py-1 pointer-coarse:min-h-11 outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2"
            href="/dashboard/account"
            title="Mon compte"
          >
            {/* Served by the API to the signed-in user only: the optimizer cannot fetch it */}
            {signedInUser.profilePicture ? (
              <Image
                unoptimized
                alt=""
                height={24}
                src={signedInUser.profilePicture}
                style={{ borderRadius: 12 }}
                width={24}
              />
            ) : (
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-accent text-on-accent">
                <UserIcon className="size-4" />
              </div>
            )}
            <span className="text-md">{signedInUser.username}</span>
          </Link>
          {signedInUser.geoveloLinked && <TracesSyncStatus />}
        </div>
      )}
    </div>
  );
}
