import { Capacitor } from '@capacitor/core';
import { BackgroundGeolocation, type LocationLogEntry } from '@capgo/background-geolocation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { toSegments } from '../../utils/recording';

const STORAGE_KEY = 'recording';
// Lives as long as the web view: the plugin stops recording when the app is closed
const RUNNING_KEY = 'recording_running';
const PAGE_SIZE = 10_000;
const REFRESH_MS = 1000;

// starts: see toSegments
type TRecording = { starts: number[]; status: 'recording' | 'paused' };

// The plugin also has a web version, which cannot record
export const isRecorderAvailable = () =>
  Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BackgroundGeolocation');

const START_ERRORS = {
  denied:
    "L'app n'a pas accès à votre position exacte. Autorisez-la dans les réglages du téléphone.",
  failed:
    "L'enregistrement n'a pas démarré. Vérifiez que la localisation du téléphone est activée.",
};

// The plugin logs every point in a file on the phone, also while the page is suspended
async function readLog(afterId: number) {
  const points: LocationLogEntry[] = [];

  for (;;) {
    const { entries } = await BackgroundGeolocation.getLocationLog({
      afterId: points.at(-1)?.id ?? afterId,
      limit: PAGE_SIZE,
    });
    points.push(...entries);
    if (entries.length < PAGE_SIZE) return points;
  }
}

function readStored(): TRecording | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as TRecording | null;
  } catch {
    return null;
  }
}

export function useRecorder() {
  // Undefined until the phone is read
  const [recording, setRecording] = useState<TRecording | null>();
  const [points, setPoints] = useState<LocationLogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [interrupted, setInterrupted] = useState(false);
  const lastId = useRef(0);
  const segments = useMemo(() => toSegments(points, recording?.starts ?? []), [points, recording]);

  // shortcut: the plugin reads its whole file each time, a few MB after 10 hours. Use the points
  // given to the start callback if it drains the battery
  const refresh = useCallback(async () => {
    const entries = await readLog(lastId.current);
    const newPoints = entries.filter(({ id }) => id > lastId.current);
    if (newPoints.length === 0) return;

    lastId.current = newPoints.at(-1)!.id;
    setPoints((current) => [...current, ...newPoints]);
  }, []);

  useEffect(() => {
    if (!isRecorderAvailable()) return;

    refresh()
      .then(() => {
        // Points without a recording: the app was closed before the web view saved it
        const orphan: TRecording | null = lastId.current
          ? { starts: [0], status: 'recording' }
          : null;
        const stored = readStored() ?? orphan;
        const closed = stored?.status === 'recording' && !sessionStorage.getItem(RUNNING_KEY);
        setInterrupted(closed);
        setRecording(closed ? { ...stored, status: 'paused' } : stored);
      })
      .catch((err) => {
        console.error(err);
        setError("Impossible de lire l'enregistrement en cours. Relancez l'app.");
      });
  }, [refresh]);

  const status = recording?.status;
  useEffect(() => {
    if (status !== 'recording') return;

    // Nothing to draw while the phone is locked: the next run reads the points logged since
    const timer = setInterval(() => {
      if (!document.hidden) refresh().catch((err) => console.error(err));
    }, REFRESH_MS);

    return () => clearInterval(timer);
  }, [status, refresh]);

  function save(next: TRecording | null) {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
    if (next?.status === 'recording') sessionStorage.setItem(RUNNING_KEY, '1');
    else sessionStorage.removeItem(RUNNING_KEY);
    setRecording(next);
  }

  // A new recording, or a new segment of the paused one
  async function start() {
    const previous = recording ?? null;
    setError(null);

    try {
      // Not asked by the plugin once the map got the location
      const { location } = await BackgroundGeolocation.requestPermissions({
        permissions: ['location', 'notification'],
      });
      if (location !== 'granted') {
        setError(START_ERRORS.denied);
        return;
      }

      save({ starts: [...(previous?.starts ?? []), lastId.current], status: 'recording' });
      setInterrupted(false);
      await BackgroundGeolocation.start(
        {
          backgroundTitle: 'Trajet en cours',
          backgroundMessage: 'Touchez pour revenir à la carte.',
          locationLog: true,
        },
        // Only errors are read here: the points come from the log
        (_, err) => {
          if (err) fail(err);
        },
      );
    } catch (err) {
      fail(err);
    }

    function fail(err: unknown) {
      console.error(err);
      save(previous);
      setError(START_ERRORS.failed);
    }
  }

  async function stop() {
    if (!recording) return;

    await BackgroundGeolocation.stop();
    save({ ...recording, status: 'paused' });
    await refresh();
  }

  async function pause() {
    setError(null);
    await stop().catch((err) => {
      console.error(err);
      setError("La pause n'a pas fonctionné. Réessayez.");
    });
  }

  // Every point logged, once stopped
  async function finish() {
    if (recording?.status === 'recording') await stop();

    return toSegments(await readLog(0), recording?.starts ?? []);
  }

  async function discard() {
    if (recording?.status === 'recording') await stop();
    await BackgroundGeolocation.clearLocationLog();
    save(null);
    setPoints([]);
    setInterrupted(false);
  }

  return {
    discard,
    error,
    finish,
    interrupted,
    pause,
    segments,
    start,
    status: recording && status,
  };
}
