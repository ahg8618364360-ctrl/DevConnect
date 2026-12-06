import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { BlogEditorForm } from '../components/BlogEditorForm';
import { useCreateBlogMutation } from '../hooks/useBlogs';
import type { BlogFormValues } from '../lib/validation';

export function CreateBlogPage() {
  const navigate = useNavigate();
  const createMutation = useCreateBlogMutation();

  const handleSubmit = async (values: BlogFormValues) => {
    const created = await createMutation.mutateAsync({
      title: values.title,
      excerpt: values.excerpt || null,
      content: values.content,
      published: values.published,
    });
    navigate(`/blogs/${encodeURIComponent(created.slug)}`, { replace: true });
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              to="/blogs"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-[#1E3A8A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Technical Blog</span>
            </Link>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              Write Technical Article
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Compose in Markdown with live syntax-highlighted preview, then publish or save as a
              draft.
            </p>
          </div>
        </div>

        <BlogEditorForm
          mode="create"
          isSubmitting={createMutation.isPending}
          submitError={createMutation.error}
          cancelTo="/blogs"
          onSubmit={handleSubmit}
        />
      </div>
    </AppShell>
  );
}
