'use client';

import { PauseIcon, PlayIcon, RecordIcon, StopIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import { useContext, useState } from 'react';

import { Button } from '../../components';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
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
  const { restricted, allow } = useBattery();
  const [finishing, setFinishing] = useState(false);
  const [pending, setPending] = useState(false);

  // Opened in a browser, or in an APK older than the recorder
  if (!isRecorderAvailable())
    return (
      <p className="p-6 py-12 text-center text-muted">
        L&apos;enregistrement demande la dernière version de l&apos;application Android.
      </p>
    );

  const { distance, duration } = getLiveFigures(segments);

  // A second tap waits for the phone to answer the first one
  async function run(action: () => Promise<void>) {
    setPending(true);
    await action().finally(() => setPending(false));
  }

  return (
    <div className="relative grow">
      <RecorderMap segments={segments} />
      <div className="absolute inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-10 mx-auto flex max-w-md flex-col gap-3 rounded-md border border-line bg-surface p-4">
        {status && (
          <div className="flex items-baseline justify-around font-display text-3xl font-semibold tabular-nums">
            <span>
              <span className="sr-only">Durée </span>
              {formatTimer(duration)}
            </span>
            <span>
              <span className="sr-only">Distance </span>
              {statsMap.distance.format(distance)} km
            </span>
          </div>
        )}
        {status === 'recording' && segments.length === 0 && (
          <p className="text-center text-sm text-muted" role="status">
            Recherche du signal GPS…
          </p>
        )}
        {interrupted && (
          <p className="text-center text-sm" role="status">
            L&apos;enregistrement s&apos;est arrêté à la fermeture de l&apos;app. Le début du trajet
            est conservé.
          </p>
        )}
        {error && (
          <p className="text-center text-sm text-red-700 dark:text-red-300" role="alert">
            {error}
          </p>
        )}
        {restricted && status !== 'recording' && (
          <button
            className="cursor-pointer rounded-md px-2 py-1 text-center text-sm outline-offset-2 outline-accent hover:bg-subtle focus-visible:outline-2"
            onClick={allow}
            type="button"
          >
            Android peut couper l&apos;enregistrement pour économiser la batterie.{' '}
            <span className="font-semibold text-accent underline">Lever la restriction</span>
          </button>
        )}
        {status ? (
          <div className="grid grid-cols-2 gap-3">
            {status === 'recording' ? (
              <Button
                disabled={pending}
                Icon={PauseIcon}
                label="Pause"
                onClick={() => run(pause)}
                size="lg"
                variant="outlined"
              />
            ) : (
              <Button
                disabled={pending}
                Icon={PlayIcon}
                label="Reprendre"
                onClick={() => run(start)}
                size="lg"
                variant="outlined"
              />
            )}
            <Button
              disabled={pending}
              Icon={StopIcon}
              label="Terminer"
              onClick={() => setFinishing(true)}
              size="lg"
            />
          </div>
        ) : (
          <div className="relative">
            <Button
              disabled={pending || status === undefined}
              Icon={RecordIcon}
              label="Démarrer"
              onClick={() => run(start)}
              size="lg"
            />
            {restricted && (
              // Explained by the message above
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-record text-[#1e2622]"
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
