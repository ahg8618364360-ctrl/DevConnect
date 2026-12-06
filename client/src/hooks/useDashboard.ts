import { useQuery } from '@tanstack/react-query';
import { fetchDashboard } from '../lib/api';

export const DASHBOARD_QUERY_KEYS = {
  all: ['dashboard'] as const,
};

export function useDashboard(enabled = true) {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.all,
    queryFn: fetchDashboard,
    enabled,
    staleTime: 30 * 1000,
  });
}
