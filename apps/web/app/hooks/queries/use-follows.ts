import { TUser } from '@repo/models';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError, fetchApi } from '../../utils/fetch-api';
import type { TFollow, TUserSearch } from '../../utils/follows';

export function useFollows(user: TUser | null | undefined) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['follows', userId],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/follows`);

      return response.json() as Promise<TFollow[]>;
    },
    enabled: !!userId,
  });
}

const requests = {
  accept: { list: 'followers', method: 'PUT' },
  ask: { list: 'following', method: 'PUT' },
  // Refuses a request or removes a follower
  remove: { list: 'followers', method: 'DELETE' },
  // Cancels a request or stops following
  unfollow: { list: 'following', method: 'DELETE' },
};

export function useChangeFollow(user: TUser | null | undefined, publicId: string) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (action: keyof typeof requests) => {
      const { list, method } = requests[action];

      return fetchApi(`/api/users/${userId}/${list}/${publicId}`, { method });
    },
    // Even after a failure: the other person may have changed it meanwhile
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['follows', userId] }),
  });
}

export function getFollowError(error: Error | null) {
  if (!error) return undefined;

  return error instanceof ApiError && error.status === 429
    ? 'Vous avez envoyé trop de demandes aujourd’hui. Réessayez demain.'
    : 'La modification a échoué. Réessayez.';
}

// Not a query, which would be sent again by itself: the searches of a day are limited
export function useSearchUsers(user: TUser | null | undefined) {
  return useMutation({
    mutationFn: async (username: string) => {
      const response = await fetchApi(`/api/users/${user?.id}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });

      return response.json() as Promise<TUserSearch>;
    },
  });
}
