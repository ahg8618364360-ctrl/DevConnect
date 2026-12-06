import type { UpdateProjectRequest } from '@devconnect/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createProject,
  deleteProject,
  fetchMyProjects,
  fetchProjectsByUsername,
  updateProject,
} from '../lib/api';
import { DASHBOARD_QUERY_KEYS } from './useDashboard';
import { PROFILE_QUERY_KEYS } from './useProfile';

export const PROJECT_QUERY_KEYS = {
  all: ['projects'] as const,
  me: ['projects', 'me'] as const,
  byUsername: (username: string) => ['projects', 'user', username.toLowerCase()] as const,
};

export function useMyProjects(enabled = true) {
  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.me,
    queryFn: fetchMyProjects,
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useProjectsByUsername(username: string | undefined) {
  const normalized = username?.trim() ?? '';
  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.byUsername(normalized),
    queryFn: () => fetchProjectsByUsername(normalized),
    enabled: normalized.length > 0,
    staleTime: 60 * 1000,
  });
}

export function useCreateProjectMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useUpdateProjectMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectId, input }: { projectId: string; input: UpdateProjectRequest }) =>
      updateProject(projectId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useDeleteProjectMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}
