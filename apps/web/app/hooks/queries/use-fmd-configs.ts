import { TUser } from '@repo/models';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchApi } from '../../utils/fetch-api';
import { TFmdConfig, TFmdConfigInput } from '../../utils/fmd';

export function useFmdConfigs(user: TUser | null | undefined) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['fmdConfigs', userId],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/fmd_configs`);

      return response.json() as Promise<TFmdConfig[]>;
    },
    enabled: !!userId,
  });
}

export function useSaveFmdConfig(user: TUser | null | undefined) {
  const queryClient = useQueryClient();
  const userId = user?.id;

  return useMutation({
    mutationFn: async ({ id, ...config }: TFmdConfigInput & { id?: number }) => {
      await fetchApi(`/api/users/${userId}/fmd_configs${id ? `/${id}` : ''}`, {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['fmdConfigs', userId] }),
  });
}

export function useDeleteFmdConfig(user: TUser | null | undefined) {
  const queryClient = useQueryClient();
  const userId = user?.id;

  return useMutation({
    mutationFn: async (id: number) => {
      await fetchApi(`/api/users/${userId}/fmd_configs/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['fmdConfigs', userId] }),
  });
}
