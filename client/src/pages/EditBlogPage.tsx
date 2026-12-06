import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { BlogEditorForm } from '../components/BlogEditorForm';
import { useCurrentUser } from '../hooks/useAuth';
import { useBlogPost, useUpdateBlogMutation } from '../hooks/useBlogs';
import { ApiClientError, getApiErrorMessage } from '../lib/api';
import type { BlogFormValues } from '../lib/validation';

export function EditBlogPage() {
  const { idOrSlug } = useParams<{ idOrSlug: string }>();
  const navigate = useNavigate();
  const { data: currentUser } = useCurrentUser();
  const postQuery = useBlogPost(idOrSlug);
  const updateMutation = useUpdateBlogMutation();

  const post = postQuery.data;

  const handleSubmit = async (values: BlogFormValues) => {
    if (!post) return;
    const updated = await updateMutation.mutateAsync({
      idOrSlug: post.id,
      input: {
        title: values.title,
        excerpt: values.excerpt || null,
        content: values.content,
        published: values.published,
      },
    });
    navigate(`/blogs/${encodeURIComponent(updated.slug)}`, { replace: true });
  };

  if (postQuery.isLoading) {
    return (
      <AppShell>
        <div
          className="flex min-h-[50vh] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-7 w-7 animate-spin text-[#1E3A8A]" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">Loading article editor…</p>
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
              ? 'This article does not exist or you do not have permission to edit it.'
              : getApiErrorMessage(postQuery.error, 'Something went wrong loading the editor.')}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {!isNotFound && (
              <button
                type="button"
                onClick={() => void postQuery.refetch()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Retry</span>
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

  if (currentUser && currentUser.id !== post.userId) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs">
          <h1 className="text-xl font-bold text-[#0F172A]">Access restricted</h1>
          <p className="mt-2 text-sm text-slate-600">Only the author can edit this article.</p>
          <Link
            to={`/blogs/${encodeURIComponent(post.slug)}`}
            className="mt-5 inline-flex rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Read article
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <Link
            to={`/blogs/${encodeURIComponent(post.slug)}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-[#1E3A8A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to article</span>
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            Edit Article
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-500">Slug: /blogs/{post.slug}</p>
        </div>

        <BlogEditorForm
          key={post.id}
          mode="edit"
          initialValues={{
            title: post.title,
            excerpt: post.excerpt ?? '',
            content: post.content,
            published: post.published,
          }}
          isSubmitting={updateMutation.isPending}
          submitError={updateMutation.error}
          cancelTo={`/blogs/${encodeURIComponent(post.slug)}`}
          onSubmit={handleSubmit}
        />
      </div>
    </AppShell>
  );
}
