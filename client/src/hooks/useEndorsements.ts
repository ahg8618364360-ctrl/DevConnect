import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  endorseSkill,
  fetchDeveloperEndorsements,
  fetchPopularSkills,
  fetchSkillEndorsements,
  removeEndorsement,
} from '../lib/api';
import { DASHBOARD_QUERY_KEYS } from './useDashboard';
import { PROFILE_QUERY_KEYS } from './useProfile';
import { USER_QUERY_KEYS } from './useUsers';

export const ENDORSEMENT_QUERY_KEYS = {
  all: ['endorsements'] as const,
  byDeveloper: (target: string) =>
    ['endorsements', 'developer', target.trim().toLowerCase()] as const,
  bySkill: (skillId: string) => ['endorsements', 'skill', skillId] as const,
  popular: (limit: number) => ['endorsements', 'popular', limit] as const,
};

export function useDeveloperEndorsements(target: string | undefined, enabled = true) {
  const normalized = target?.trim() ?? '';
  return useQuery({
    queryKey: ENDORSEMENT_QUERY_KEYS.byDeveloper(normalized),
    queryFn: () => fetchDeveloperEndorsements(normalized),
    enabled: enabled && normalized.length > 0,
    staleTime: 30 * 1000,
  });
}

export function useSkillEndorsements(skillId: string | undefined, enabled = true) {
  const normalized = skillId?.trim() ?? '';
  return useQuery({
    queryKey: ENDORSEMENT_QUERY_KEYS.bySkill(normalized),
    queryFn: () => fetchSkillEndorsements(normalized),
    enabled: enabled && normalized.length > 0,
    staleTime: 30 * 1000,
  });
}

export function usePopularSkills(limit = 8, enabled = true) {
  return useQuery({
    queryKey: ENDORSEMENT_QUERY_KEYS.popular(limit),
    queryFn: () => fetchPopularSkills(limit),
    enabled,
    staleTime: 60 * 1000,
  });
}

function invalidateEndorsementQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ENDORSEMENT_QUERY_KEYS.all });
  void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
  void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.all });
  void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
}

export function useEndorseSkillMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: endorseSkill,
    onSuccess: () => invalidateEndorsementQueries(queryClient),
  });
}

export function useRemoveEndorsementMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: removeEndorsement,
    onSuccess: () => invalidateEndorsementQueries(queryClient),
  });
}
