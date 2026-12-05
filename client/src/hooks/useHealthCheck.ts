import { useQuery } from '@tanstack/react-query';
import { fetchHealthStatus } from '../lib/api';

export function useHealthCheck(autoRefresh: boolean) {
  return useQuery({
    queryKey: ['health'],
    queryFn: fetchHealthStatus,
    refetchInterval: autoRefresh ? 15000 : false,
    retry: 1,
  });
}
