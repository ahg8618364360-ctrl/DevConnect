import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Globe,
  Loader2,
  Lock,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { AvatarDisplay } from '../components/AvatarDisplay';
import { MarkdownArticle } from '../components/MarkdownArticle';
import { useCurrentUser } from '../hooks/useAuth';
import { useBlogPost, useDeleteBlogMutation, useUpdateBlogMutation } from '../hooks/useBlogs';
import { ApiClientError, getApiErrorMessage } from '../lib/api';
import { estimateReadingMinutes } from '../lib/markdown';

function formatFullDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function BlogDetailPage() {
  const { idOrSlug } = useParams<{ idOrSlug: string }>();
  const navigate = useNavigate();
  const { data: currentUser } = useCurrentUser();
  const postQuery = useBlogPost(idOrSlug);
  const updateMutation = useUpdateBlogMutation();
  const deleteMutation = useDeleteBlogMutation();

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const post = postQuery.data;
  const isAuthor = Boolean(currentUser && post && currentUser.id === post.userId);

  const handleTogglePublish = async () => {
    if (!post) return;
    setActionError(null);
    try {
      await updateMutation.mutateAsync({
        idOrSlug: post.id,
        input: { published: !post.published },
      });
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Unable to update publication status.'));
    }
  };

  const handleDelete = async () => {
    if (!post) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(post.id);
      navigate('/blogs', { replace: true });
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Unable to delete article.'));
    }
  };

  if (postQuery.isLoading) {
    return (
      <AppShell>
        <div
          className="flex min-h-[55vh] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-7 w-7 animate-spin text-[#1E3A8A]" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">Loading article…</p>
        </div>
      </AppShell>
    );
  }

  if (postQuery.isError || !post) {
    const isNotFound = postQuery.error instanceof ApiClientError && postQuery.error.status === 404;
    return (
      <AppShell>
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <h1 className="text-xl font-bold text-[#0F172A]">
            {isNotFound ? 'Article not found' : 'Unable to load article'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {isNotFound
              ? 'This article may have been deleted or is still an unpublished draft.'
              : getApiErrorMessage(postQuery.error, 'Could not load this technical article.')}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {!isNotFound && (
              <button
                type="button"
                onClick={() => void postQuery.refetch()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Try again</span>
              </button>
            )}
            <Link
              to="/blogs"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to Technical Blog
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const readMinutes = estimateReadingMinutes(post.content);

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/blogs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-[#1E3A8A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Technical Blog</span>
          </Link>

          {isAuthor && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePublish}
                disabled={updateMutation.isPending || deleteMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                {updateMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : post.published ? (
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Globe className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
                )}
                <span>{post.published ? 'Move to Draft' : 'Publish Article'}</span>
              </button>

              <Link
                to={`/blogs/${encodeURIComponent(post.slug)}/edit`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit</span>
              </Link>

              <button
                type="button"
                onClick={() => setConfirmingDelete((prev) => !prev)}
                disabled={deleteMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {actionError}
          </div>
        )}

        {confirmingDelete && isAuthor && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
            <span className="text-sm font-medium text-rose-900">
              Permanently delete this article?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={deleteMutation.isPending}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleteMutation.isPending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>Confirm delete</span>
              </button>
            </div>
          </div>
        )}

        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-100 px-6 py-7 sm:px-8">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                  post.published
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {post.published ? 'Published' : 'Draft'}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{readMinutes} min read</span>
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
              {post.title}
            </h1>

            {post.excerpt && (
              <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
                {post.excerpt}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
              <Link
                to={`/developers/${post.author.username}`}
                className="inline-flex items-center gap-3 rounded-lg transition-colors hover:text-[#1E3A8A]"
              >
                <AvatarDisplay name={post.author.name} avatarUrl={post.author.avatar} size="md" />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{post.author.name}</p>
                  <p className="font-mono text-xs text-slate-500">@{post.author.username}</p>
                </div>
              </Link>

              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>{formatFullDate(post.createdAt)}</span>
              </div>
            </div>
          </div>

          <div className="px-6 py-7 sm:px-8">
            <MarkdownArticle content={post.content} />
          </div>
        </article>
      </div>
    </AppShell>
  );
}
