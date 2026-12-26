import { TUser } from '@repo/models';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { TBike } from '../../utils/bikes';
import { fetchApi } from '../../utils/fetch-api';

export function useBikes(user: TUser | null | undefined) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['bikes', userId],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/bikes`);

      return response.json() as Promise<TBike[]>;
    },
    // Read by every trace card
    staleTime: 5 * 60 * 1000,
    enabled: !!userId,
  });
}

export type TBikeForm = {
  brand: string;
  distance: number | null | undefined;
  id?: number;
  isDefault: boolean;
  model: string;
  name: string;
  // Of an existing bike only. Null removes it, undefined changes nothing
  photo?: Blob | null;
};

export function useSaveBike(user: TUser | null | undefined) {
  const queryClient = useQueryClient();
  const userId = user?.id;

  return useMutation({
    mutationFn: async ({ id, photo, ...bike }: TBikeForm) => {
      const url = `/api/users/${userId}/bikes${id ? `/${id}` : ''}`;
      const requests = [
        fetchApi(url, {
          method: id ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bike),
        }),
      ];
      if (id && photo !== undefined)
        requests.push(
          fetchApi(
            `${url}/photo`,
            photo
              ? { method: 'PUT', headers: { 'Content-Type': photo.type }, body: photo }
              : { method: 'DELETE' },
          ),
        );

      await Promise.all(requests);
    },
    // The bike or its photo may have been saved even if the other failed
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['bikes', userId] }),
  });
}

export function useDeleteBike(user: TUser | null | undefined) {
  const queryClient = useQueryClient();
  const userId = user?.id;

  return useMutation({
    mutationFn: async (id: number) => {
      await fetchApi(`/api/users/${userId}/bikes/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bikes', userId] }),
  });
}
