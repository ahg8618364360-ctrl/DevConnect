import { useState, type FormEvent } from 'react';
import { BookOpen, Loader2, PenSquare, RefreshCw, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { BlogCard } from '../components/BlogCard';
import { useCurrentUser } from '../hooks/useAuth';
import { useDeleteBlogMutation, useMyBlogs, usePublishedBlogs } from '../hooks/useBlogs';
import { getApiErrorMessage } from '../lib/api';

type FeedTab = 'published' | 'mine';

export function BlogListPage() {
  const { data: currentUser } = useCurrentUser();
  const [activeTab, setActiveTab] = useState<FeedTab>('published');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const publishedQuery = usePublishedBlogs(appliedSearch);
  const myBlogsQuery = useMyBlogs(Boolean(currentUser) && activeTab === 'mine');
  const deleteMutation = useDeleteBlogMutation();

  const activeQuery = activeTab === 'mine' && currentUser ? myBlogsQuery : publishedQuery;
  const posts = activeQuery.data ?? [];

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActiveTab('published');
    setAppliedSearch(searchInput.trim());
  };

  const handleDeletePost = async (idOrSlug: string) => {
    setDeleteError(null);
    setDeletingPostId(idOrSlug);
    try {
      await deleteMutation.mutateAsync(idOrSlug);
    } catch (error) {
      setDeleteError(getApiErrorMessage(error, 'Unable to delete blog post.'));
    } finally {
      setDeletingPostId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <p className="font-mono text-xs font-semibold tracking-wider text-[#1E3A8A] uppercase">
              Engineering Journal
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              Technical Blog
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Deep dives, architecture notes, and code walkthroughs published by DevConnect
              engineers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {currentUser ? (
              <Link
                to="/blogs/new"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
              >
                <PenSquare className="h-4 w-4" aria-hidden="true" />
                <span>Write article</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
              >
                <PenSquare className="h-4 w-4" aria-hidden="true" />
                <span>Sign in to write</span>
              </Link>
            )}
          </div>
        </section>

        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
          <div
            role="tablist"
            aria-label="Blog feed filter"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'published'}
              onClick={() => setActiveTab('published')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'published'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Published Feed
            </button>
            {currentUser && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'mine'}
                onClick={() => setActiveTab('mine')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'mine'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                My Articles &amp; Drafts
              </button>
            )}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-1 items-center gap-2 sm:max-w-sm"
            role="search"
            aria-label="Search blog articles"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => {
                  const next = event.target.value;
                  setSearchInput(next);
                  if (!next.trim() && appliedSearch) {
                    setAppliedSearch('');
                  }
                }}
                placeholder="Search articles by title or excerpt…"
                aria-label="Search articles"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Search
            </button>
          </form>
        </section>

        {deleteError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {deleteError}
          </div>
        )}

        {activeQuery.isLoading ? (
          <div
            className="flex min-h-[16rem] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="h-7 w-7 animate-spin text-[#1E3A8A]" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-600">Loading technical articles…</p>
          </div>
        ) : activeQuery.isError ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs">
            <h2 className="text-base font-semibold text-[#0F172A]">Unable to load articles</h2>
            <p className="mt-1 text-sm text-rose-700">
              {getApiErrorMessage(activeQuery.error, 'Could not fetch blog posts right now.')}
            </p>
            <button
              type="button"
              onClick={() => void activeQuery.refetch()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
              {activeTab === 'mine'
                ? 'You have not written any articles yet'
                : appliedSearch
                  ? `No articles matched "${appliedSearch}"`
                  : 'No published articles yet'}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {activeTab === 'mine'
                ? 'Draft or publish your first technical post with Markdown and syntax-highlighted code blocks.'
                : appliedSearch
                  ? 'Try clearing your search query or explore all published posts.'
                  : 'Be the first developer to publish an article on DevConnect.'}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {appliedSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear search
                </button>
              )}
              {currentUser && (
                <Link
                  to="/blogs/new"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <PenSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Write an article</span>
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {posts.map((post) => {
              const isAuthor = Boolean(currentUser && currentUser.id === post.userId);
              return (
                <BlogCard
                  key={post.id}
                  post={post}
                  canManage={isAuthor}
                  showStatus={activeTab === 'mine'}
                  isDeleting={deletingPostId === post.id}
                  onDelete={handleDeletePost}
                />
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
