import { TUser } from '@repo/models';
import { useMutation } from '@tanstack/react-query';

import { hasTimes, isOtherSport, parseGpx, type TGpxTrack } from '../../utils/gpx';
import type { TTracePoint } from '../../utils/trace-points';

import { type TTraceType, useInvalidateTraces } from './use-traces-list';

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const TIMEOUT_MS = 60_000;
const FAILED = "l'envoi a échoué, réessayez.";
const REFUSALS: Record<number, string> = {
  401: 'votre session a expiré.',
  413: 'la trace est trop volumineuse.',
  422: 'aucun trajet dans ces points.',
};

// id: the new trace, or the one already covering this ride
export async function sendTrace(
  userId: number,
  trace: {
    bikeId: number | null;
    // Private by default
    isPublic?: boolean;
    segments: TTracePoint[][];
    source: 'app' | 'gpx';
    title: string;
    type: TTraceType;
  },
): Promise<{ created: boolean; id: number } | { refusal: string }> {
  try {
    const response = await fetch(`/api/users/${userId}/traces`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(trace),
      // Sending it again is safe: a trace already stored is answered with its id
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // 409: already stored, with the id of the stored trace
    if (!response.ok && response.status !== 409)
      return { refusal: REFUSALS[response.status] ?? FAILED };

    const { id } = (await response.json()) as { id: number };

    return { id, created: response.ok };
  } catch {
    return { refusal: FAILED };
  }
}

// traceId: the imported trace, or the one already covering this ride
export type TImportResult = { message: string; name: string; traceId?: number };

async function importTrack(
  userId: number,
  {
    bikeId,
    title,
    track,
    type,
  }: { bikeId: number | null; title: string; track: TGpxTrack; type: TTraceType },
): Promise<TImportResult> {
  const refuse = (message: string) => ({ name: title, message });
  if (isOtherSport(track)) return refuse("Refusée : ce n'est pas une sortie à vélo.");
  if (!hasTimes(track))
    return refuse("Refusée : les points n'ont pas d'heure, c'est sans doute un itinéraire.");

  const result = await sendTrace(userId, {
    title,
    type,
    bikeId,
    source: 'gpx',
    segments: track.segments,
  });
  if ('refusal' in result) return refuse(`Refusée : ${result.refusal}`);

  return {
    name: title,
    traceId: result.id,
    message: result.created ? 'Importée' : 'Déjà présente',
  };
}

// One trace at a time, each with its own result: a refused one does not stop the others
export function useImportTraces(user: TUser | null | undefined) {
  const userId = user?.id;
  const invalidate = useInvalidateTraces(userId);

  return useMutation({
    mutationFn: async ({
      files,
      type,
      bikeId,
      onResult,
    }: {
      bikeId: number | null;
      files: File[];
      onResult: (result: TImportResult) => void;
      type: TTraceType;
    }) => {
      if (!userId) return;

      for (const file of files) {
        if (file.size > MAX_FILE_BYTES) {
          onResult({ name: file.name, message: 'Refusé : le fichier dépasse 25 Mo.' });
          continue;
        }

        const tracks = await file.text().then(parseGpx, () => null);
        if (!tracks?.length)
          onResult({
            name: file.name,
            message: tracks
              ? 'Refusé : le fichier ne contient aucune trace.'
              : "Refusé : ce n'est pas un fichier GPX lisible.",
          });

        for (const track of tracks ?? []) {
          const title = (track.title ?? file.name.replace(/\.gpx$/i, '')).slice(0, 255);
          onResult(await importTrack(userId, { title, track, type, bikeId }));
        }
      }
    },
    onSettled: invalidate,
  });
}
