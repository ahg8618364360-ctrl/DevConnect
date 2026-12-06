import { useRef, useState, type FormEvent } from 'react';
import {
  Bold,
  Code,
  Columns2,
  Eye,
  FileCode2,
  Heading2,
  Link2,
  Loader2,
  PenLine,
  Quote,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../lib/api';
import { validateBlogForm, type BlogFormErrors, type BlogFormValues } from '../lib/validation';
import { MarkdownArticle } from './MarkdownArticle';

interface BlogEditorFormProps {
  mode: 'create' | 'edit';
  initialValues?: BlogFormValues;
  isSubmitting: boolean;
  submitError: unknown;
  cancelTo: string;
  onSubmit: (values: BlogFormValues) => Promise<void>;
}

type EditorPaneMode = 'split' | 'write' | 'preview';

const DEFAULT_VALUES: BlogFormValues = {
  title: '',
  excerpt: '',
  content: '',
  published: true,
};

export function BlogEditorForm({
  mode,
  initialValues = DEFAULT_VALUES,
  isSubmitting,
  submitError,
  cancelTo,
  onSubmit,
}: BlogEditorFormProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [values, setValues] = useState<BlogFormValues>(initialValues);
  const [errors, setErrors] = useState<BlogFormErrors>({});
  const [paneMode, setPaneMode] = useState<EditorPaneMode>('split');

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setValues((prev) => ({
        ...prev,
        content: `${prev.content}${before}${placeholder}${after}`,
      }));
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = values.content.slice(start, end) || placeholder;
    const nextContent =
      values.content.slice(0, start) + before + selected + after + values.content.slice(end);

    setValues((prev) => ({ ...prev, content: nextContent }));
    if (errors.content) {
      setErrors((prev) => ({ ...prev, content: undefined }));
    }

    window.requestAnimationFrame(() => {
      textarea.focus();
      const cursorStart = start + before.length;
      textarea.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateBlogForm(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    await onSubmit({
      title: values.title.trim(),
      excerpt: values.excerpt.trim(),
      content: values.content.trim(),
      published: values.published,
    });
  };

  const serverError = submitError
    ? getApiErrorMessage(submitError, 'Unable to save blog post right now.')
    : null;

  const inputClass = (hasError: boolean) =>
    `mt-1.5 w-full rounded-lg border px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:outline-none ${
      hasError
        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
        : 'border-slate-300 bg-white focus:border-[#1E3A8A]'
    }`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {serverError}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="grid gap-5">
          <div>
            <label htmlFor="blog-title" className="block text-sm font-semibold text-[#0F172A]">
              Article title <span className="text-rose-600">*</span>
            </label>
            <input
              id="blog-title"
              type="text"
              placeholder="e.g. Zero-Downtime PostgreSQL Migrations with Prisma"
              value={values.title}
              onChange={(event) => {
                setValues((prev) => ({ ...prev, title: event.target.value }));
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.title)}
              maxLength={160}
              className={inputClass(Boolean(errors.title))}
            />
            {errors.title && (
              <p role="alert" className="mt-1.5 text-xs text-rose-600">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="blog-excerpt" className="block text-sm font-semibold text-[#0F172A]">
                Excerpt / Summary
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                {values.excerpt.trim().length}/320
              </span>
            </div>
            <textarea
              id="blog-excerpt"
              rows={2}
              placeholder="Concise summary displayed on blog feed cards…"
              value={values.excerpt}
              onChange={(event) => {
                setValues((prev) => ({ ...prev, excerpt: event.target.value }));
                if (errors.excerpt) setErrors((prev) => ({ ...prev, excerpt: undefined }));
              }}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.excerpt)}
              maxLength={320}
              className={inputClass(Boolean(errors.excerpt))}
            />
            {errors.excerpt && (
              <p role="alert" className="mt-1.5 text-xs text-rose-600">
                {errors.excerpt}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">Publication status</p>
              <p className="text-xs text-slate-500">
                Published articles appear in the public feed; drafts remain visible only to you.
              </p>
            </div>

            <div
              role="group"
              aria-label="Publication status"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1"
            >
              <button
                type="button"
                onClick={() => setValues((prev) => ({ ...prev, published: false }))}
                disabled={isSubmitting}
                aria-pressed={!values.published}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  !values.published
                    ? 'bg-white text-amber-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Save as Draft
              </button>
              <button
                type="button"
                onClick={() => setValues((prev) => ({ ...prev, published: true }))}
                disabled={isSubmitting}
                aria-pressed={values.published}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  values.published
                    ? 'bg-[#1E3A8A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Publish Publicly
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Markdown Editor + Live Syntax-Highlighted Preview */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex flex-wrap items-center gap-1" aria-label="Markdown formatting tools">
            <button
              type="button"
              onClick={() => insertSnippet('\n## ', '', 'Section heading')}
              title="Insert section heading"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70"
            >
              <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Heading</span>
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('**', '**', 'bold text')}
              title="Bold text"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70"
            >
              <Bold className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Bold</span>
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('`', '`', 'identifier')}
              title="Inline code"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70"
            >
              <Code className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Inline</span>
            </button>
            <button
              type="button"
              onClick={() =>
                insertSnippet('\n```typescript\n', '\n```\n', 'const status: string = "ready";')
              }
              title="Insert syntax-highlighted code block"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70"
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Code block</span>
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('\n> ', '\n', 'Key engineering takeaway')}
              title="Insert blockquote"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70"
            >
              <Quote className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Quote</span>
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('[', '](https://example.com)', 'link text')}
              title="Insert link"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Link</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Editor view mode"
            className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setPaneMode('write')}
              aria-pressed={paneMode === 'write'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                paneMode === 'write'
                  ? 'bg-[#0A192F] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Write</span>
            </button>
            <button
              type="button"
              onClick={() => setPaneMode('split')}
              aria-pressed={paneMode === 'split'}
              className={`hidden items-center gap-1 rounded-md px-2.5 py-1 font-medium lg:inline-flex ${
                paneMode === 'split'
                  ? 'bg-[#0A192F] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Split</span>
            </button>
            <button
              type="button"
              onClick={() => setPaneMode('preview')}
              aria-pressed={paneMode === 'preview'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                paneMode === 'preview'
                  ? 'bg-[#0A192F] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preview</span>
            </button>
          </div>
        </div>

        <div
          className={`grid ${
            paneMode === 'split' ? 'lg:grid-cols-2 lg:divide-x lg:divide-slate-200' : 'grid-cols-1'
          }`}
        >
          {paneMode !== 'preview' && (
            <div className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="blog-markdown-content"
                  className="text-xs font-semibold tracking-wider text-slate-500 uppercase"
                >
                  Markdown Content <span className="text-rose-600">*</span>
                </label>
                <span className="font-mono text-[11px] text-slate-400">
                  {values.content.trim().length} chars
                </span>
              </div>
              <textarea
                ref={textareaRef}
                id="blog-markdown-content"
                rows={16}
                placeholder={
                  '## Overview\n\nWrite your technical walkthrough using Markdown and ```typescript code blocks…'
                }
                value={values.content}
                onChange={(event) => {
                  setValues((prev) => ({ ...prev, content: event.target.value }));
                  if (errors.content) setErrors((prev) => ({ ...prev, content: undefined }));
                }}
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.content)}
                className={`w-full resize-y rounded-lg border p-3.5 font-mono text-[13px] leading-6 text-[#0F172A] placeholder:text-slate-400 focus:outline-none ${
                  errors.content
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                    : 'border-slate-200 bg-slate-50/60 focus:border-[#1E3A8A] focus:bg-white'
                }`}
              />
              {errors.content && (
                <p role="alert" className="mt-1.5 text-xs text-rose-600">
                  {errors.content}
                </p>
              )}
            </div>
          )}

          {paneMode !== 'write' && (
            <div className={`p-5 ${paneMode === 'split' ? 'hidden lg:block' : 'block'}`}>
              <p className="mb-3 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Live Preview
              </p>
              <div className="min-h-[24rem] rounded-xl border border-slate-100 bg-white p-4">
                {values.content.trim() ? (
                  <MarkdownArticle content={values.content} />
                ) : (
                  <p className="py-16 text-center text-sm text-slate-400 italic">
                    Start writing Markdown on the left to preview headings, tables, and
                    syntax-highlighted code blocks.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <Link
          to={cancelTo}
          className="inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>
            {isSubmitting
              ? 'Saving…'
              : mode === 'create'
                ? values.published
                  ? 'Publish article'
                  : 'Save draft'
                : values.published
                  ? 'Save & publish'
                  : 'Save draft changes'}
          </span>
        </button>
      </div>
    </form>
  );
}
