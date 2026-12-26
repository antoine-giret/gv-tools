import { TUser } from '@repo/models';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchApi } from '../../utils/fetch-api';
import type { TMaintenance, TMaintenanceInput } from '../../utils/maintenances';

export function useMaintenances(user: TUser | null | undefined, bikeId: number) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['bike_maintenances', userId, bikeId],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/bikes/${bikeId}/maintenances`);

      return response.json() as Promise<TMaintenance[]>;
    },
    enabled: !!userId,
  });
}

// The distance of the bike at the end of a day, in meters
export function useBikeDistance(
  user: TUser | null | undefined,
  bikeId: number,
  date: string,
  enabled: boolean,
) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['bike_distance', userId, bikeId, date],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/bikes/${bikeId}/distance?date=${date}`);

      return ((await response.json()) as { distance: number }).distance;
    },
    // Only prefills a field: typed by hand when it fails
    retry: false,
    enabled: enabled && !!userId && !!date,
  });
}

export function useSaveMaintenance(user: TUser | null | undefined, bikeId: number) {
  const queryClient = useQueryClient();
  const userId = user?.id;

  return useMutation({
    mutationFn: async ({ id, ...maintenance }: TMaintenanceInput & { id?: number }) => {
      await fetchApi(`/api/users/${userId}/bikes/${bikeId}/maintenances${id ? `/${id}` : ''}`, {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(maintenance),
      });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['bike_maintenances', userId, bikeId] }),
  });
}

export function useDeleteMaintenance(user: TUser | null | undefined, bikeId: number) {
  const queryClient = useQueryClient();
  const userId = user?.id;

  return useMutation({
    mutationFn: async (id: number) => {
      await fetchApi(`/api/users/${userId}/bikes/${bikeId}/maintenances/${id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['bike_maintenances', userId, bikeId] }),
  });
}
