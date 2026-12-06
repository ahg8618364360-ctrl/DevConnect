import type { UpdateBlogPostRequest } from '@devconnect/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DASHBOARD_QUERY_KEYS } from './useDashboard';
import {
  createBlogPost,
  deleteBlogPost,
  fetchBlogPost,
  fetchBlogsByAuthor,
  fetchMyBlogs,
  fetchPublishedBlogs,
  updateBlogPost,
} from '../lib/api';

export const BLOG_QUERY_KEYS = {
  all: ['blogs'] as const,
  published: (search = '') => ['blogs', 'published', search.trim().toLowerCase()] as const,
  me: ['blogs', 'me'] as const,
  byAuthor: (username: string) => ['blogs', 'author', username.trim().toLowerCase()] as const,
  detail: (idOrSlug: string) => ['blogs', 'detail', idOrSlug.trim()] as const,
};

export function usePublishedBlogs(search = '') {
  return useQuery({
    queryKey: BLOG_QUERY_KEYS.published(search),
    queryFn: () => fetchPublishedBlogs(search),
    staleTime: 30 * 1000,
  });
}

export function useMyBlogs(enabled = true) {
  return useQuery({
    queryKey: BLOG_QUERY_KEYS.me,
    queryFn: fetchMyBlogs,
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useBlogsByAuthor(username: string | undefined) {
  const normalized = username?.trim() ?? '';
  return useQuery({
    queryKey: BLOG_QUERY_KEYS.byAuthor(normalized),
    queryFn: () => fetchBlogsByAuthor(normalized),
    enabled: normalized.length > 0,
    staleTime: 30 * 1000,
  });
}

export function useBlogPost(idOrSlug: string | undefined) {
  const normalized = idOrSlug?.trim() ?? '';
  return useQuery({
    queryKey: BLOG_QUERY_KEYS.detail(normalized),
    queryFn: () => fetchBlogPost(normalized),
    enabled: normalized.length > 0,
    retry: false,
    staleTime: 30 * 1000,
  });
}

export function useCreateBlogMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createBlogPost,
    onSuccess: (post) => {
      queryClient.setQueryData(BLOG_QUERY_KEYS.detail(post.slug), post);
      queryClient.setQueryData(BLOG_QUERY_KEYS.detail(post.id), post);
      void queryClient.invalidateQueries({ queryKey: BLOG_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useUpdateBlogMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ idOrSlug, input }: { idOrSlug: string; input: UpdateBlogPostRequest }) =>
      updateBlogPost(idOrSlug, input),
    onSuccess: (post) => {
      queryClient.setQueryData(BLOG_QUERY_KEYS.detail(post.slug), post);
      queryClient.setQueryData(BLOG_QUERY_KEYS.detail(post.id), post);
      void queryClient.invalidateQueries({ queryKey: BLOG_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useDeleteBlogMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteBlogPost,
    onSuccess: () => {
      void queryClient.cancelQueries({ queryKey: ['blogs', 'detail'] });
      void queryClient.invalidateQueries({ queryKey: ['blogs', 'published'] });
      void queryClient.invalidateQueries({ queryKey: ['blogs', 'me'] });
      void queryClient.invalidateQueries({ queryKey: ['blogs', 'author'] });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
      window.setTimeout(() => {
        queryClient.removeQueries({ queryKey: ['blogs', 'detail'], type: 'inactive' });
      }, 0);
    },
  });
}
