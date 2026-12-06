import { useEffect, useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ProjectDto } from '@devconnect/shared';
import { Loader2, Plus, X } from 'lucide-react';
import { useCreateProjectMutation, useUpdateProjectMutation } from '../hooks/useProjects';
import { getApiErrorMessage } from '../lib/api';
import {
  validateProjectForm,
  type ProjectFormErrors,
  type ProjectFormValues,
} from '../lib/validation';

interface ProjectModalProps {
  project: ProjectDto | null;
  onClose: () => void;
}

function toInitialValues(project: ProjectDto | null): ProjectFormValues {
  if (!project) {
    return {
      title: '',
      description: '',
      techStack: [],
      githubUrl: '',
      liveUrl: '',
    };
  }
  return {
    title: project.title,
    description: project.description,
    techStack: project.techStack,
    githubUrl: project.githubUrl ?? '',
    liveUrl: project.liveUrl ?? '',
  };
}

function mergeUniqueTechTags(existing: string[], rawInput: string): string[] {
  const candidates = rawInput
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (candidates.length === 0) {
    return existing;
  }

  const next = [...existing];
  const seen = new Set(existing.map((item) => item.toLowerCase()));
  for (const tag of candidates) {
    const key = tag.toLowerCase();
    if (!seen.has(key) && next.length < 20) {
      seen.add(key);
      next.push(tag);
    }
  }
  return next;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  const titleId = useId();
  const createMutation = useCreateProjectMutation();
  const updateMutation = useUpdateProjectMutation();
  const activeMutation = project ? updateMutation : createMutation;

  const [values, setValues] = useState<ProjectFormValues>(() => toInitialValues(project));
  const [techDraft, setTechDraft] = useState('');
  const [errors, setErrors] = useState<ProjectFormErrors>({});

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !activeMutation.isPending) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, activeMutation.isPending]);

  const handleAddTech = () => {
    if (!techDraft.trim()) return;
    const nextStack = mergeUniqueTechTags(values.techStack, techDraft);
    setValues((prev) => ({ ...prev, techStack: nextStack }));
    setTechDraft('');
    if (errors.techStack) {
      setErrors((prev) => ({ ...prev, techStack: undefined }));
    }
  };

  const handleTechKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      handleAddTech();
    }
  };

  const handleRemoveTech = (target: string) => {
    setValues((prev) => ({
      ...prev,
      techStack: prev.techStack.filter((item) => item !== target),
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const mergedTechStack = techDraft.trim()
      ? mergeUniqueTechTags(values.techStack, techDraft)
      : values.techStack;
    const nextValues: ProjectFormValues = {
      ...values,
      techStack: mergedTechStack,
    };

    if (techDraft.trim()) {
      setValues(nextValues);
      setTechDraft('');
    }

    const validationErrors = validateProjectForm(nextValues);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const payload = {
      title: nextValues.title.trim(),
      description: nextValues.description.trim(),
      techStack: nextValues.techStack,
      githubUrl: nextValues.githubUrl.trim() || null,
      liveUrl: nextValues.liveUrl.trim() || null,
    };

    try {
      if (project) {
        await updateMutation.mutateAsync({ projectId: project.id, input: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      onClose();
    } catch {
      // Exposed inline via activeMutation.error.
    }
  };

  const serverError = activeMutation.isError
    ? getApiErrorMessage(activeMutation.error, 'Could not save project.')
    : null;

  const inputClass = (hasError: boolean) =>
    `mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 transition-colors focus:outline-none ${
      hasError
        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
        : 'border-slate-300 bg-white focus:border-[#1E3A8A]'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !activeMutation.isPending) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-[#0F172A]">
              {project ? 'Edit Project' : 'Add New Project'}
            </h2>
            <p className="text-xs text-slate-500">
              Showcase technical architecture, stack, and live links.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={activeMutation.isPending}
            aria-label="Close project modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 p-4 sm:p-6">
          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {serverError}
            </div>
          )}

          <div>
            <label htmlFor="project-title" className="block text-sm font-medium text-slate-700">
              Project title <span className="text-rose-600">*</span>
            </label>
            <input
              id="project-title"
              type="text"
              placeholder="e.g. Distributed Rate Limiter"
              value={values.title}
              onChange={(event) => {
                setValues((prev) => ({ ...prev, title: event.target.value }));
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              disabled={activeMutation.isPending}
              aria-invalid={Boolean(errors.title)}
              maxLength={120}
              className={inputClass(Boolean(errors.title))}
            />
            {errors.title && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="project-description"
                className="block text-sm font-medium text-slate-700"
              >
                Description <span className="text-rose-600">*</span>
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                {values.description.trim().length}/2000
              </span>
            </div>
            <textarea
              id="project-description"
              rows={4}
              placeholder="Describe the problem solved, architecture decisions, and key outcomes…"
              value={values.description}
              onChange={(event) => {
                setValues((prev) => ({ ...prev, description: event.target.value }));
                if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
              }}
              disabled={activeMutation.isPending}
              aria-invalid={Boolean(errors.description)}
              maxLength={2000}
              className={inputClass(Boolean(errors.description))}
            />
            {errors.description && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.description}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="project-tech" className="block text-sm font-medium text-slate-700">
              Technology stack <span className="text-rose-600">*</span>
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="project-tech"
                type="text"
                placeholder="Type a technology and press Enter (e.g. React, Node.js)"
                value={techDraft}
                onChange={(event) => setTechDraft(event.target.value)}
                onKeyDown={handleTechKeyDown}
                disabled={activeMutation.isPending}
                aria-invalid={Boolean(errors.techStack)}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none ${
                  errors.techStack
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                    : 'border-slate-300 bg-white focus:border-[#1E3A8A]'
                }`}
              />
              <button
                type="button"
                onClick={handleAddTech}
                disabled={activeMutation.isPending}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
            {errors.techStack && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {errors.techStack}
              </p>
            )}
            {values.techStack.length > 0 && (
              <ul className="mt-2.5 flex flex-wrap gap-1.5">
                {values.techStack.map((tech) => (
                  <li
                    key={tech}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-800"
                  >
                    <span>{tech}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTech(tech)}
                      disabled={activeMutation.isPending}
                      aria-label={`Remove technology ${tech}`}
                      className="rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="project-github" className="block text-sm font-medium text-slate-700">
                GitHub repository URL
              </label>
              <input
                id="project-github"
                type="url"
                placeholder="https://github.com/user/repo"
                value={values.githubUrl}
                onChange={(event) => {
                  setValues((prev) => ({ ...prev, githubUrl: event.target.value }));
                  if (errors.githubUrl) setErrors((prev) => ({ ...prev, githubUrl: undefined }));
                }}
                disabled={activeMutation.isPending}
                aria-invalid={Boolean(errors.githubUrl)}
                className={inputClass(Boolean(errors.githubUrl))}
              />
              {errors.githubUrl && (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {errors.githubUrl}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="project-live" className="block text-sm font-medium text-slate-700">
                Live demo URL
              </label>
              <input
                id="project-live"
                type="url"
                placeholder="https://app.example.com"
                value={values.liveUrl}
                onChange={(event) => {
                  setValues((prev) => ({ ...prev, liveUrl: event.target.value }));
                  if (errors.liveUrl) setErrors((prev) => ({ ...prev, liveUrl: undefined }));
                }}
                disabled={activeMutation.isPending}
                aria-invalid={Boolean(errors.liveUrl)}
                className={inputClass(Boolean(errors.liveUrl))}
              />
              {errors.liveUrl && (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {errors.liveUrl}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={activeMutation.isPending}
              className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={activeMutation.isPending}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {activeMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {activeMutation.isPending ? 'Saving…' : project ? 'Save project' : 'Create project'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
