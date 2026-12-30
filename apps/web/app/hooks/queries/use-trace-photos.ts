import { TUser } from '@repo/models';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { fetchApi } from '../../utils/fetch-api';
import { resizePhoto } from '../../utils/resize-photo';
import {
  getTracePhotoUrl,
  PHOTO_MAX_BYTES,
  THUMBNAIL_MAX_BYTES,
  THUMBNAIL_MAX_SIDE,
  readExif,
} from '../../utils/trace-photos';

function useInvalidatePhotos(userId: number | undefined) {
  const queryClient = useQueryClient();

  return () =>
    Promise.all(
      ['trace', 'tracesList', 'trips'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key, userId] }),
      ),
    );
}

export function useAddPhotos(user: TUser | null | undefined, traceId: number) {
  const userId = user?.id;
  const invalidate = useInvalidatePhotos(userId);
  // How many are sent, or failed
  const [done, setDone] = useState(0);
  const add = useMutation({
    // Returns how many failed: the others are kept
    mutationFn: async (files: File[]) => {
      let failed = 0;
      setDone(0);

      // One after the other: a phone cannot decode many photos at once. The order added only
      // matters for those without a date
      for (const file of files.toSorted((a, b) => a.lastModified - b.lastModified)) {
        try {
          const photo = await resizePhoto(file, PHOTO_MAX_BYTES);
          const body = new FormData();
          body.set('photo', photo);
          const { position, takenAt } = await readExif(file);
          if (takenAt) body.set('takenAt', takenAt);
          if (position) body.set('position', JSON.stringify(position));
          body.set('thumbnail', await resizePhoto(photo, THUMBNAIL_MAX_BYTES, THUMBNAIL_MAX_SIDE));
          await fetchApi(`/api/users/${userId}/traces/${traceId}/photos`, { method: 'POST', body });
        } catch {
          failed++;
        }
        setDone((count) => count + 1);
      }

      return failed;
    },
    onSettled: invalidate,
  });

  return { ...add, done };
}

export function useHidePhoto(user: TUser | null | undefined) {
  const userId = user?.id;
  const invalidate = useInvalidatePhotos(userId);

  return useMutation({
    mutationFn: async ({
      id,
      isHidden,
      traceId,
    }: {
      id: number;
      isHidden: boolean;
      traceId: number;
    }) => {
      await fetchApi(getTracePhotoUrl(userId!, traceId, id), {
        method: 'PATCH',
        body: JSON.stringify({ isHidden }),
      });
    },
    onSuccess: invalidate,
  });
}

export function useDeletePhoto(user: TUser | null | undefined) {
  const userId = user?.id;
  const invalidate = useInvalidatePhotos(userId);

  return useMutation({
    mutationFn: async ({ id, traceId }: { id: number; traceId: number }) => {
      await fetchApi(getTracePhotoUrl(userId!, traceId, id), { method: 'DELETE' });
    },
    onSuccess: invalidate,
  });
}
