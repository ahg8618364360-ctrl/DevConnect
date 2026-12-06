import { useState } from 'react';
import type { RelationshipState, UserDiscoveryItemDto } from '@devconnect/shared';
import { ArrowRight, FolderGit2, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AvatarDisplay } from './AvatarDisplay';
import { ConnectionActionButton } from './ConnectionActionButton';

interface DeveloperCardProps {
  developer: UserDiscoveryItemDto;
  relationship?: RelationshipState;
  connectionId?: string | null;
  isRelationshipLoading?: boolean;
  onSelectSkill?: (skillName: string) => void;
}

export function DeveloperCard({
  developer,
  relationship = 'NONE',
  connectionId = null,
  isRelationshipLoading = false,
  onSelectSkill,
}: DeveloperCardProps) {
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const visibleSkills = developer.skills.slice(0, 5);
  const remainingSkills = Math.max(0, developer.skills.length - visibleSkills.length);

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300">
      <div>
        <div className="flex items-start gap-3.5">
          <Link to={`/developers/${encodeURIComponent(developer.username)}`} className="shrink-0">
            <AvatarDisplay name={developer.name} avatarUrl={developer.avatar} size="md" />
          </Link>

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-bold text-[#0F172A]">
              <Link
                to={`/developers/${encodeURIComponent(developer.username)}`}
                className="transition-colors hover:text-[#1E3A8A]"
              >
                {developer.name}
              </Link>
            </h2>
            <p className="truncate font-mono text-xs text-slate-500">@{developer.username}</p>

            {developer.location ? (
              <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-600">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="truncate">{developer.location}</span>
              </p>
            ) : (
              <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-400">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Location not listed</span>
              </p>
            )}
          </div>
        </div>

        <p className="mt-3.5 line-clamp-2 min-h-[2.5rem] text-sm leading-relaxed text-slate-600">
          {developer.bio?.trim() || 'Developer profile on DevConnect.'}
        </p>

        <div className="mt-4">
          {visibleSkills.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label={`${developer.name} skills`}>
              {visibleSkills.map((skill) => (
                <li key={skill.id}>
                  <button
                    type="button"
                    onClick={() => onSelectSkill?.(skill.name)}
                    title={`Filter developers by ${skill.name}`}
                    className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 transition-colors hover:border-[#1E3A8A]/40 hover:bg-blue-50 hover:text-[#1E3A8A]"
                  >
                    {skill.name}
                  </button>
                </li>
              ))}
              {remainingSkills > 0 && (
                <li className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-500">
                  +{remainingSkills} more
                </li>
              )}
            </ul>
          ) : (
            <p className="text-xs text-slate-400 italic">No skills listed yet</p>
          )}
        </div>
      </div>

      <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-3.5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 font-mono">
            <FolderGit2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>
              {developer.projectCount} {developer.projectCount === 1 ? 'project' : 'projects'}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/developers/${encodeURIComponent(developer.username)}`}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
          >
            <span>View profile</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          <ConnectionActionButton
            targetUserId={developer.id}
            relationship={relationship}
            connectionId={connectionId}
            compact
            loading={isRelationshipLoading}
            onStatusFeedback={setFeedback}
          />
        </div>

        {feedback && (
          <p
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
              feedback.kind === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {feedback.message}
          </p>
        )}
      </div>
    </article>
  );
}
