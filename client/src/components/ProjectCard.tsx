import { useState } from 'react';
import type { ProjectDto } from '@devconnect/shared';
import { ExternalLink, FolderGit2, Loader2, Pencil, Trash2 } from 'lucide-react';

interface ProjectCardProps {
  project: ProjectDto;
  isOwner: boolean;
  isDeleting?: boolean;
  onEdit?: (project: ProjectDto) => void;
  onDelete?: (projectId: string) => Promise<void> | void;
}

function formatMonthYear(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(parsed);
}

export function ProjectCard({
  project,
  isOwner,
  isDeleting = false,
  onEdit,
  onDelete,
}: ProjectCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handleConfirmDelete = async () => {
    await onDelete?.(project.id);
    setConfirmingDelete(false);
  };

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[#0F172A]">{project.title}</h3>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
              Updated {formatMonthYear(project.updatedAt)}
            </p>
          </div>

          {isOwner && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onEdit?.(project)}
                disabled={isDeleting}
                aria-label={`Edit project ${project.title}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#1E3A8A]"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete((prev) => !prev)}
                disabled={isDeleting}
                aria-label={`Delete project ${project.title}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
          {project.description}
        </p>

        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={`${project.title} tech stack`}>
          {project.techStack.map((tech) => (
            <li
              key={tech}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-700"
            >
              {tech}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-3.5">
        {confirmingDelete && isOwner ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
            <span className="text-xs font-medium text-rose-900">Delete this project?</span>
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
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
            {project.githubUrl && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-slate-700 transition-colors hover:text-[#1E3A8A]"
              >
                <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Repository</span>
              </a>
            )}
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#1E3A8A] transition-colors hover:text-blue-700"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Live demo</span>
              </a>
            )}
            {!project.githubUrl && !project.liveUrl && (
              <span className="text-slate-400">No external links added</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
