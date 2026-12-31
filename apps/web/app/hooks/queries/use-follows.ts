import { TUser } from '@repo/models';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchApi } from '../../utils/fetch-api';
import type { TFollow } from '../../utils/follows';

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
