import { useQuery } from '@tanstack/react-query';

import { fetchApi } from '../../utils/fetch-api';

export function useUser(userId: number | null) {
  return useQuery({
    queryKey: ['user', userId],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}`);

      return response.json() as Promise<{
        id: number;
        username: string;
        profile_picture: string | null;
        created: string;
        email: string | null;
        first_trace_at: string | null;
        geovelo_id: string | null;
        geovelo_linked: boolean;
        google_linked: boolean;
        city: string | null;
        is_public: boolean;
        public_id: string;
        community_emails: boolean;
      }>;
    },
    enabled: !!userId,
  });
}
