import type { UserDiscoveryQuery } from '@devconnect/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchDiscoverUsers } from '../lib/api';

export const USER_QUERY_KEYS = {
  all: ['users'] as const,
  discover: (query: UserDiscoveryQuery) =>
    [
      'users',
      'discover',
      {
        q: query.q?.trim() ?? '',
        skill: query.skill?.trim() ?? '',
        location: query.location?.trim() ?? '',
        page: query.page ?? 1,
        limit: query.limit ?? 9,
        sort: query.sort ?? 'newest',
      },
    ] as const,
};

export function useDiscoverUsers(query: UserDiscoveryQuery) {
  return useQuery({
    queryKey: USER_QUERY_KEYS.discover(query),
    queryFn: () => fetchDiscoverUsers(query),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });
}
