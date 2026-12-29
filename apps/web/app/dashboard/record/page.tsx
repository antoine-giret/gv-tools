'use client';

import type { Icon as TIcon } from '@phosphor-icons/react';
import { PauseIcon, PlayIcon, StopIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import { useContext, useEffect, useEffectEvent, useState } from 'react';

import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import { useBikes } from '../../hooks/queries/use-bikes';
import { useCommutesToWork } from '../../hooks/queries/use-commutes-to-work';
import { formatTimer, getDefaultDetails, getLiveFigures } from '../../utils/recording';
import { statsMap } from '../stats/types';

import { FinishDialog } from './finish-dialog';
import { RecorderMap } from './recorder-map';
import { useBattery } from './use-battery';
import { isRecorderAvailable, useRecorder } from './use-recorder';

export default function RecordPage() {
  return (
    <PrivatePage>
      {/* The map takes the whole screen */}
      <h1 className="sr-only">Enregistrer un trajet</h1>
      <Recorder />
    </PrivatePage>
  );
}

// Only rendered in the browser, once the user is known
function Recorder() {
  const { discard, error, finish, interrupted, pause, segments, start, status } = useRecorder();
  const { signedInUser } = useContext(UserContext);
  // Loaded before the end of the ride, which may be offline
  const { data: commutes } = useCommutesToWork({ user: signedInUser });
  useBikes(signedInUser);
  const { restricted, allow } = useBattery();
  const [finishing, setFinishing] = useState(false);
  const [pending, setPending] = useState(false);

  // A second tap waits for the phone to answer the first one
  async function run(action: () => Promise<void>) {
    setPending(true);
    await action().finally(() => setPending(false));
  }

  // Asked by the widget of the Android app: apps/mobile/.../RecordWidget.java. A ride already on the
  // phone is left as it is
  const startFromWidget = useEffectEvent(() => {
    if (status === null && !pending) void run(start);
  });

  useEffect(() => {
    window.addEventListener('startrecording', startFromWidget);

    return () => window.removeEventListener('startrecording', startFromWidget);
  }, []);

  useEffect(() => {
    // The phone is not read yet
    if (status === undefined || !new URLSearchParams(window.location.search).has('start')) return;

    // Only once: not when the page is loaded again
    window.history.replaceState(null, '', window.location.pathname);
    startFromWidget();
  }, [status]);

  // Opened in a browser, or in an APK older than the recorder
  if (!isRecorderAvailable())
    return (
      <p className="p-6 py-12 text-center text-muted">
        L&apos;enregistrement demande la dernière version de l&apos;application Android.
      </p>
    );

  const { distance, duration } = getLiveFigures(segments);

  return (
    <div className="relative grow">
      <RecorderMap segments={segments} />
      {/* The map can be moved around the start button */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 md:bottom-[calc(0.75rem+env(safe-area-inset-bottom))] mx-auto flex max-w-md flex-col items-center gap-5 *:pointer-events-auto">
        {(status || error || restricted) && (
          <div className="flex w-full flex-col gap-3 rounded-xl border border-line bg-surface p-4">
            {status && (
              <div className="flex justify-between">
                <Figure label="Durée" value={formatTimer(duration)} />
                <Figure
                  className="text-right"
                  label="Distance"
                  value={`${statsMap.distance.format(distance)} km`}
                />
              </div>
            )}
            {status === 'recording' && segments.length === 0 && (
              <p className="text-center text-sm text-muted" role="status">
                Recherche du signal GPS…
              </p>
            )}
            {interrupted && (
              <p className="text-center text-sm" role="status">
                L&apos;enregistrement s&apos;est arrêté à la fermeture de l&apos;app. Le début du
                trajet est conservé.
              </p>
            )}
            {error && (
              <p className="text-center text-sm text-red-700 dark:text-red-300" role="alert">
                {error}
              </p>
            )}
            {restricted && status !== 'recording' && (
              <button
                className="cursor-pointer rounded-md px-2 py-1 pointer-coarse:min-h-11 text-center text-sm outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2"
                onClick={allow}
                type="button"
              >
                Android peut couper l&apos;enregistrement pour économiser la batterie.{' '}
                <span className="font-semibold text-accent underline">Lever la restriction</span>
              </button>
            )}
            {status && (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                <span className="text-sm text-muted" role="status">
                  {status === 'paused' && 'En pause'}
                </span>
                <RoundButton
                  className="size-16 bg-accent text-on-accent hover:brightness-110"
                  disabled={pending}
                  Icon={status === 'recording' ? PauseIcon : PlayIcon}
                  label={status === 'recording' ? 'Pause' : 'Reprendre'}
                  onClick={() => run(status === 'recording' ? pause : start)}
                />
                <RoundButton
                  className="size-12 justify-self-end border border-line hover:bg-subtle"
                  disabled={pending}
                  Icon={StopIcon}
                  label="Terminer"
                  onClick={() => setFinishing(true)}
                />
              </div>
            )}
          </div>
        )}
        {!status && (
          <div className="relative mb-3">
            <button
              aria-label="Démarrer l'enregistrement"
              className="flex size-20 cursor-pointer items-center justify-center rounded-full bg-accent font-display text-3xl font-semibold text-on-accent ring-2 ring-accent ring-offset-4 ring-offset-surface outline-offset-8 outline-accent hover:brightness-110 focus-visible:outline-2 disabled:pointer-events-none disabled:bg-subtle disabled:text-muted disabled:ring-line"
              disabled={pending || status === undefined}
              onClick={() => run(start)}
              type="button"
            >
              Go
            </button>
            {restricted && (
              // Explained by the message above
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-1 -right-1 flex size-7 items-center justify-center rounded-full bg-record text-[#1e2622]"
              >
                <WarningIcon className="size-4" weight="bold" />
              </span>
            )}
          </div>
        )}
      </div>
      {finishing && (
        <FinishDialog
          defaults={getDefaultDetails(segments, commutes)}
          discard={discard}
          distance={distance}
          finish={finish}
          onClose={() => setFinishing(false)}
          onContinue={() => {
            if (status === 'paused') void run(start);
          }}
        />
      )}
    </div>
  );
}

function Figure({
  className = '',
  label,
  value,
}: {
  className?: string;
  label: string;
  value: string;
}) {
  return (
    <div className={`flex flex-col ${className}`}>
      <span className="text-sm text-muted">{label}</span>
      <span className="font-display text-3xl font-semibold tabular-nums">{value}</span>
    </div>
  );
}

// Bigger than IconButton: easy to tap while riding
function RoundButton({
  className,
  disabled,
  Icon,
  label,
  onClick,
}: {
  className: string;
  disabled: boolean;
  Icon: TIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={`flex cursor-pointer items-center justify-center rounded-full outline-offset-2 outline-accent focus-visible:outline-2 disabled:pointer-events-none disabled:bg-subtle disabled:text-muted ${className}`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <Icon className="size-6" weight="fill" />
    </button>
  );
}
