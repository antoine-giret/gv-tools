import { TUser } from '@repo/models';
import { useMutation } from '@tanstack/react-query';
import { saveAs } from 'file-saver';

import { fetchApi } from '../../utils/fetch-api';
import { buildGpx, getGpxFilename } from '../../utils/gpx';
import { isNativeApp, shareFromApp } from '../../utils/native-app';
import type { TTracePoint } from '../../utils/trace-points';

import type { TTraceItem } from './use-traces-list';

export function useDownloadGpx(user: TUser | null | undefined) {
  return useMutation({
    mutationFn: async ({ id, title, startedAt }: TTraceItem) => {
      const response = await fetchApi(`/api/users/${user?.id}/traces/${id}/points`);
      const segments = (await response.json()) as TTracePoint[][];
      const blob = new Blob([buildGpx(title, segments)], { type: 'application/gpx+xml' });
      const filename = getGpxFilename(title, startedAt);

      if (isNativeApp()) await shareFromApp(blob, filename);
      else saveAs(blob, filename);
    },
  });
}
