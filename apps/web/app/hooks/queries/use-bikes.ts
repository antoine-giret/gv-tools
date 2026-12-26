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
};

export function useSaveBike(user: TUser | null | undefined) {
  const queryClient = useQueryClient();
  const userId = user?.id;

  return useMutation({
    mutationFn: async ({ id, ...bike }: TBikeForm) => {
      await fetchApi(`/api/users/${userId}/bikes${id ? `/${id}` : ''}`, {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bike),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bikes', userId] }),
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
