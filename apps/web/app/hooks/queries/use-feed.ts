import { TUser } from '@repo/models';
import { useInfiniteQuery } from '@tanstack/react-query';

import type { TFeedPage } from '../../utils/feed';
import { fetchApi } from '../../utils/fetch-api';

export function useFeed(user: TUser | null | undefined) {
  const userId = user?.id;

  return useInfiniteQuery({
    queryKey: ['feed', userId],
    queryFn: async ({ pageParam }) => {
      const response = await fetchApi(`/api/users/${userId}/feed?page=${pageParam}`);

      return response.json() as Promise<TFeedPage>;
    },
    initialPageParam: 1,
    getNextPageParam: ({ hasMore }, _pages, page) => (hasMore ? page + 1 : undefined),
    enabled: !!userId,
  });
}
