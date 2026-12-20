import { TUser } from '@repo/models';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchApi } from '../../utils/fetch-api';
import { sortTrips, type TStageInput, type TTrip, type TTripInput } from '../../utils/trips';

import { useTracesSync } from './use-traces-sync';

export function useTrips(user: TUser | null | undefined) {
  const userId = user?.id;
  // Refetched once the sync stored the changes
  const { data: syncedAt } = useTracesSync(user);

  return useQuery({
    queryKey: ['trips', userId, syncedAt?.getTime()],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/trips`);

      return sortTrips((await response.json()) as TTrip[]);
    },
    // Keeps the page and its open dialog in place once the sync is done
    placeholderData: keepPreviousData,
    enabled: !!userId,
  });
}

function useTripMutation<T, TResult = void>(
  user: TUser | null | undefined,
  getRequest: (variables: T) => { path?: string; method: string; body?: object },
  getResult?: (response: Response) => Promise<TResult>,
) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (variables: T) => {
      const { path = '', method, body } = getRequest(variables);
      const response = await fetchApi(`/api/users/${userId}/trips${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
      });

      return getResult?.(response);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trips', userId] }),
  });
}

export const useAddTrip = (user: TUser | null | undefined) =>
  useTripMutation(
    user,
    (body: TTripInput) => ({ method: 'POST', body }),
    (response) => response.json() as Promise<{ id: number }>,
  );

export const useUpdateTrip = (user: TUser | null | undefined) =>
  useTripMutation(user, ({ id, ...body }: TTripInput & { id: number }) => ({
    path: `/${id}`,
    method: 'PUT',
    body,
  }));

export const useDeleteTrip = (user: TUser | null | undefined) =>
  useTripMutation(user, (id: number) => ({ path: `/${id}`, method: 'DELETE' }));

export const useSaveStage = (user: TUser | null | undefined, tripId: number) =>
  useTripMutation(user, ({ id, ...body }: TStageInput & { id?: number }) => ({
    path: `/${tripId}/stages${id ? `/${id}` : ''}`,
    method: id ? 'PUT' : 'POST',
    body,
  }));

export const useSortStages = (user: TUser | null | undefined, tripId: number) =>
  useTripMutation(user, (stageIds: number[]) => ({
    path: `/${tripId}/stages`,
    method: 'PATCH',
    body: { stageIds },
  }));

export const useDeleteStage = (user: TUser | null | undefined, tripId: number) =>
  useTripMutation(user, (id: number) => ({ path: `/${tripId}/stages/${id}`, method: 'DELETE' }));
