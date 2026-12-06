import { useState } from 'react';
import type { BlogPostDto } from '@devconnect/shared';
import { ArrowRight, Calendar, Clock, Loader2, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { estimateReadingMinutes, stripMarkdownToPlainText } from '../lib/markdown';
import { AvatarDisplay } from './AvatarDisplay';

interface BlogCardProps {
  post: BlogPostDto;
  canManage?: boolean;
  showStatus?: boolean;
  isDeleting?: boolean;
  onDelete?: (idOrSlug: string) => Promise<void> | void;
}

function formatPublishDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

export function BlogCard({
  post,
  canManage = false,
  showStatus = false,
  isDeleting = false,
  onDelete,
}: BlogCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const summary =
    post.excerpt?.trim() ||
    (() => {
      const plain = stripMarkdownToPlainText(post.content);
      return plain.length > 180 ? `${plain.slice(0, 177).trimEnd()}…` : plain;
    })();

  const readMinutes = estimateReadingMinutes(post.content);

  const handleConfirmDelete = async () => {
    await onDelete?.(post.id);
    setConfirmingDelete(false);
  };

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-colors hover:border-slate-300">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/developers/${post.author.username}`}
            className="inline-flex items-center gap-2.5 rounded-lg py-0.5 transition-colors hover:text-[#1E3A8A]"
          >
            <AvatarDisplay name={post.author.name} avatarUrl={post.author.avatar} size="sm" />
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">{post.author.name}</p>
              <p className="font-mono text-[11px] text-slate-500">@{post.author.username}</p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {showStatus && (
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                  post.published
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {post.published ? 'Published' : 'Draft'}
              </span>
            )}

            {canManage && (
              <div className="flex items-center gap-1">
                <Link
                  to={`/blogs/${encodeURIComponent(post.slug)}/edit`}
                  aria-label={`Edit post ${post.title}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#1E3A8A]"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete((prev) => !prev)}
                  disabled={isDeleting}
                  aria-label={`Delete post ${post.title}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        <h2 className="mt-4 text-lg font-bold tracking-tight text-[#0F172A]">
          <Link
            to={`/blogs/${encodeURIComponent(post.slug)}`}
            className="transition-colors hover:text-[#1E3A8A]"
          >
            {post.title}
          </Link>
        </h2>

        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{summary}</p>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-3.5">
        {confirmingDelete && canManage ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
            <span className="text-xs font-medium text-rose-900">Delete this article?</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={isDeleting}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                <span>Confirm</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{formatPublishDate(post.createdAt)}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{readMinutes} min read</span>
              </span>
            </div>

            <Link
              to={`/blogs/${encodeURIComponent(post.slug)}`}
              className="inline-flex items-center gap-1 font-semibold text-[#1E3A8A] transition-colors hover:text-blue-700"
            >
              <span>Read article</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
