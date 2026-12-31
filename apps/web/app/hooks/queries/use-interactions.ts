import { TUser } from '@repo/models';
import {
  type InfiniteData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type {
  TActivityKind,
  TComment,
  TFeedEntry,
  TFeedPage,
  TInteractions,
  TPerson,
} from '../../utils/feed';
import { fetchApi } from '../../utils/fetch-api';

type TActivity = { kind: TActivityKind; publicId: string };

export const getActivity = (entry: TFeedEntry): TActivity => ({
  kind: entry.kind,
  publicId: entry.kind === 'trace' ? entry.trace.publicId : entry.trip.publicId,
});

const getUrl = (userId: number | undefined, { kind, publicId }: TActivity) =>
  `/api/users/${userId}/activities/${kind}/${publicId}`;

// Changes the entry already loaded, rather than every page of the feed again with its lines
function updateInteractions(
  queryClient: QueryClient,
  userId: number | undefined,
  { kind, publicId }: TActivity,
  update: (interactions: TInteractions) => TInteractions,
) {
  const updateEntry = (entry: TFeedEntry) => {
    const activity = getActivity(entry);

    return activity.kind === kind && activity.publicId === publicId
      ? { ...entry, interactions: update(entry.interactions) }
      : entry;
  };

  queryClient.setQueryData<InfiniteData<TFeedPage>>(
    ['feed', userId],
    (feed) =>
      feed && {
        ...feed,
        pages: feed.pages.map((page) => ({ ...page, entries: page.entries.map(updateEntry) })),
      },
  );
  queryClient.setQueryData<TFeedEntry>(
    ['activity', userId, kind, publicId],
    (entry) => entry && updateEntry(entry),
  );
}

export function useActivity(user: TUser | null | undefined, { kind, publicId }: TActivity) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['activity', userId, kind, publicId],
    queryFn: async () => {
      const response = await fetchApi(getUrl(userId, { kind, publicId }));

      return response.json() as Promise<TFeedEntry>;
    },
    enabled: !!userId,
  });
}

export function useReactions(user: TUser | null | undefined, { kind, publicId }: TActivity) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['reactions', userId, kind, publicId],
    queryFn: async () => {
      const response = await fetchApi(`${getUrl(userId, { kind, publicId })}/reaction`);

      return response.json() as Promise<TPerson[]>;
    },
    enabled: !!userId,
  });
}

export function useReact(user: TUser | null | undefined, activity: TActivity) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (hasReacted: boolean) =>
      fetchApi(`${getUrl(userId, activity)}/reaction`, { method: hasReacted ? 'PUT' : 'DELETE' }),
    onSuccess: (_response, hasReacted) =>
      updateInteractions(queryClient, userId, activity, (interactions) => ({
        ...interactions,
        hasReacted,
        reactionsCount:
          interactions.reactionsCount + Number(hasReacted) - Number(interactions.hasReacted),
      })),
  });
}

export function useComments(
  user: TUser | null | undefined,
  { kind, publicId }: TActivity,
  enabled: boolean,
) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['comments', userId, kind, publicId],
    queryFn: async () => {
      const response = await fetchApi(`${getUrl(userId, { kind, publicId })}/comments`);

      return response.json() as Promise<TComment[]>;
    },
    enabled: !!userId && enabled,
  });
}

// Adds the comment, or deletes the one with that id
export function useChangeComments(user: TUser | null | undefined, activity: TActivity) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (change: { text: string } | { deletedId: string }) =>
      'text' in change
        ? fetchApi(`${getUrl(userId, activity)}/comments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(change),
          })
        : fetchApi(`/api/users/${userId}/comments/${change.deletedId}`, { method: 'DELETE' }),
    onSuccess: (_response, change) => {
      updateInteractions(queryClient, userId, activity, (interactions) => ({
        ...interactions,
        commentsCount: interactions.commentsCount + ('text' in change ? 1 : -1),
      }));

      return queryClient.invalidateQueries({
        queryKey: ['comments', userId, activity.kind, activity.publicId],
      });
    },
  });
}
