import type { AuthUser, MyProfile } from '@devconnect/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addSkill,
  deleteSkill,
  fetchMyProfile,
  fetchPublicProfile,
  updateMyProfile,
  updateSkill,
  uploadMyAvatar,
} from '../lib/api';
import { AUTH_QUERY_KEY } from './useAuth';
import { DASHBOARD_QUERY_KEYS } from './useDashboard';

export const PROFILE_QUERY_KEYS = {
  all: ['profile'] as const,
  me: ['profile', 'me'] as const,
  byUsername: (username: string) => ['profile', 'user', username.toLowerCase()] as const,
};

function syncAuthUserFromProfile(profile: MyProfile): AuthUser {
  return {
    id: profile.id,
    name: profile.name,
    username: profile.username,
    email: profile.email,
    avatar: profile.avatar,
    bio: profile.bio,
    location: profile.location,
    githubUrl: profile.githubUrl,
    linkedinUrl: profile.linkedinUrl,
    portfolioUrl: profile.portfolioUrl,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export function useMyProfile(enabled = true) {
  return useQuery({
    queryKey: PROFILE_QUERY_KEYS.me,
    queryFn: fetchMyProfile,
    enabled,
    staleTime: 60 * 1000,
  });
}

export function usePublicProfile(username: string | undefined) {
  const normalized = username?.trim() ?? '';
  return useQuery({
    queryKey: PROFILE_QUERY_KEYS.byUsername(normalized),
    queryFn: () => fetchPublicProfile(normalized),
    enabled: normalized.length > 0,
    retry: false,
    staleTime: 60 * 1000,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateMyProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_QUERY_KEYS.me, profile);
      queryClient.setQueryData(AUTH_QUERY_KEY, syncAuthUserFromProfile(profile));
      void queryClient.invalidateQueries({
        queryKey: PROFILE_QUERY_KEYS.byUsername(profile.username),
      });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useUploadAvatarMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: uploadMyAvatar,
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_QUERY_KEYS.me, profile);
      queryClient.setQueryData(AUTH_QUERY_KEY, syncAuthUserFromProfile(profile));
      void queryClient.invalidateQueries({
        queryKey: PROFILE_QUERY_KEYS.byUsername(profile.username),
      });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useAddSkillMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: addSkill,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useUpdateSkillMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ skillId, name }: { skillId: string; name: string }) =>
      updateSkill(skillId, { name }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useDeleteSkillMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteSkill,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}
