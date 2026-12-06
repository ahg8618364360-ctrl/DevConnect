import { useMemo, useState, type FormEvent } from 'react';
import type {
  DeveloperEndorsementsPayload,
  DeveloperSkillEndorsementSummaryDto,
  SkillDto,
} from '@devconnect/shared';
import { Award, Check, Loader2, Pencil, Plus, Sparkles, Trash2, Users, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  useEndorseSkillMutation,
  useRemoveEndorsementMutation,
  useSkillEndorsements,
} from '../hooks/useEndorsements';
import {
  useAddSkillMutation,
  useDeleteSkillMutation,
  useUpdateSkillMutation,
} from '../hooks/useProfile';
import { getApiErrorMessage } from '../lib/api';
import { validateSkillName } from '../lib/validation';
import { AvatarDisplay } from './AvatarDisplay';

interface SkillsSectionProps {
  skills: SkillDto[];
  isOwner: boolean;
  endorsementData?: DeveloperEndorsementsPayload;
  isViewerSignedIn?: boolean;
}

export function SkillsSection({
  skills,
  isOwner,
  endorsementData,
  isViewerSignedIn = false,
}: SkillsSectionProps) {
  const addSkillMutation = useAddSkillMutation();
  const updateSkillMutation = useUpdateSkillMutation();
  const deleteSkillMutation = useDeleteSkillMutation();
  const endorseMutation = useEndorseSkillMutation();
  const removeEndorsementMutation = useRemoveEndorsementMutation();

  const [newSkillName, setNewSkillName] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [editingSkillName, setEditingSkillName] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [deletingSkillId, setDeletingSkillId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [endorsingSkillId, setEndorsingSkillId] = useState<string | null>(null);
  const [endorseFeedback, setEndorseFeedback] = useState<{
    developerId: string | undefined;
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [inspectedSkill, setInspectedSkill] = useState<{
    developerId: string | undefined;
    skillId: string;
  } | null>(null);

  const developerId = endorsementData?.developerId;
  const activeInspectSkillId =
    inspectedSkill && inspectedSkill.developerId === developerId
      ? inspectedSkill.skillId
      : undefined;
  const activeEndorseFeedback =
    endorseFeedback && endorseFeedback.developerId === developerId ? endorseFeedback : null;

  const skillDetailsQuery = useSkillEndorsements(
    activeInspectSkillId,
    Boolean(activeInspectSkillId),
  );

  const summaryBySkillId = useMemo(() => {
    const map = new Map<string, DeveloperSkillEndorsementSummaryDto>();
    for (const item of endorsementData?.skills ?? []) {
      map.set(item.skillId, item);
    }
    return map;
  }, [endorsementData?.skills]);

  const totalEndorsements =
    endorsementData?.totalEndorsements ??
    skills.reduce((sum, skill) => sum + skill.endorsementCount, 0);
  const topSkills = endorsementData?.topSkills ?? [];
  const canEndorse = endorsementData?.canEndorse ?? false;

  const handleEndorse = async (skill: SkillDto) => {
    setEndorseFeedback(null);
    setEndorsingSkillId(skill.id);
    try {
      await endorseMutation.mutateAsync({ skillId: skill.id });
      setEndorseFeedback({
        developerId,
        kind: 'success',
        message: `Endorsed ${skill.name}.`,
      });
    } catch (err) {
      setEndorseFeedback({
        developerId,
        kind: 'error',
        message: getApiErrorMessage(err, `Unable to endorse ${skill.name}.`),
      });
    } finally {
      setEndorsingSkillId(null);
    }
  };

  const handleUndoEndorsement = async (skill: SkillDto, endorsementId: string) => {
    setEndorseFeedback(null);
    setEndorsingSkillId(skill.id);
    try {
      await removeEndorsementMutation.mutateAsync(endorsementId);
      setEndorseFeedback({
        developerId,
        kind: 'success',
        message: `Removed endorsement for ${skill.name}.`,
      });
    } catch (err) {
      setEndorseFeedback({
        developerId,
        kind: 'error',
        message: getApiErrorMessage(err, `Unable to remove endorsement for ${skill.name}.`),
      });
    } finally {
      setEndorsingSkillId(null);
    }
  };

  const handleAddSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError(null);
    const error = validateSkillName(newSkillName);
    if (error) {
      setAddError(error);
      return;
    }

    setAddError(null);
    try {
      await addSkillMutation.mutateAsync({ name: newSkillName.trim() });
      setNewSkillName('');
    } catch (err) {
      setAddError(getApiErrorMessage(err, 'Unable to add skill.'));
    }
  };

  const handleStartEdit = (skill: SkillDto) => {
    setEditingSkillId(skill.id);
    setEditingSkillName(skill.name);
    setEditError(null);
    setActionError(null);
  };

  const handleCancelEdit = () => {
    setEditingSkillId(null);
    setEditingSkillName('');
    setEditError(null);
  };

  const handleSaveEdit = async (skillId: string) => {
    const error = validateSkillName(editingSkillName);
    if (error) {
      setEditError(error);
      return;
    }

    setEditError(null);
    try {
      await updateSkillMutation.mutateAsync({ skillId, name: editingSkillName.trim() });
      setEditingSkillId(null);
      setEditingSkillName('');
    } catch (err) {
      setEditError(getApiErrorMessage(err, 'Unable to update skill.'));
    }
  };

  const handleDelete = async (skillId: string) => {
    setActionError(null);
    setDeletingSkillId(skillId);
    try {
      await deleteSkillMutation.mutateAsync(skillId);
      if (editingSkillId === skillId) {
        handleCancelEdit();
      }
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to remove skill.'));
    } finally {
      setDeletingSkillId(null);
    }
  };

  return (
    <section
      aria-labelledby="skills-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="skills-heading" className="text-lg font-semibold text-[#0F172A]">
            Skills &amp; Technologies
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Core languages, frameworks, and endorsements from peers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-medium text-slate-600">
            {skills.length} {skills.length === 1 ? 'skill' : 'skills'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-mono text-xs font-semibold text-[#1E3A8A]">
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {totalEndorsements} {totalEndorsements === 1 ? 'endorsement' : 'endorsements'}
            </span>
          </span>
        </div>
      </div>

      {topSkills.length > 0 && (
        <div
          aria-label="Top endorsed skills"
          className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A192F]">
            <Sparkles className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
            <span>Top skills:</span>
          </span>
          {topSkills.map((top) => (
            <span
              key={top.skillId}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-[#0F172A]"
            >
              <span>{top.name}</span>
              <span className="font-mono text-[11px] text-[#1E3A8A]">{top.endorsementCount}</span>
            </span>
          ))}
        </div>
      )}

      {isOwner && (
        <form onSubmit={handleAddSubmit} noValidate className="mt-5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="new-skill-input" className="sr-only">
              Add a skill
            </label>
            <input
              id="new-skill-input"
              type="text"
              value={newSkillName}
              onChange={(event) => {
                setNewSkillName(event.target.value);
                if (addError) setAddError(null);
              }}
              placeholder="Add a skill (e.g. TypeScript, PostgreSQL, Docker)"
              maxLength={50}
              disabled={addSkillMutation.isPending}
              aria-invalid={Boolean(addError)}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none ${
                addError
                  ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                  : 'border-slate-300 bg-white focus:border-[#1E3A8A]'
              }`}
            />
            <button
              type="submit"
              disabled={addSkillMutation.isPending}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {addSkillMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Add skill</span>
            </button>
          </div>
          {addError && (
            <p role="alert" className="mt-1.5 text-xs text-rose-600">
              {addError}
            </p>
          )}
        </form>
      )}

      {actionError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {actionError}
        </div>
      )}

      {activeEndorseFeedback && (
        <div
          role={activeEndorseFeedback.kind === 'error' ? 'alert' : 'status'}
          className={`mt-4 rounded-lg border px-3 py-2 text-xs ${
            activeEndorseFeedback.kind === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 font-medium text-emerald-800'
          }`}
        >
          {activeEndorseFeedback.message}
        </div>
      )}

      {!isOwner && skills.length > 0 && isViewerSignedIn && endorsementData && !canEndorse && (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Connect with this developer to endorse their skills.
        </p>
      )}

      {!isOwner && skills.length > 0 && !isViewerSignedIn && (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <Link to="/login" className="font-semibold text-[#1E3A8A] hover:underline">
            Sign in
          </Link>{' '}
          and connect with this developer to endorse their skills.
        </p>
      )}

      {skills.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
          <p className="text-sm font-medium text-slate-700">No skills added yet</p>
          <p className="mt-1 text-xs text-slate-500">
            {isOwner
              ? 'Add your core languages, frameworks, and tools above so developers know your stack.'
              : 'This developer has not listed skills yet.'}
          </p>
        </div>
      ) : (
        <ul className="mt-5 flex flex-wrap gap-2.5" aria-label="Developer skills">
          {skills.map((skill) => {
            const isEditing = isOwner && editingSkillId === skill.id;
            const isDeleting = deletingSkillId === skill.id;

            if (isEditing) {
              return (
                <li
                  key={skill.id}
                  className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#1E3A8A] bg-blue-50/40 px-2.5 py-1.5"
                >
                  <input
                    type="text"
                    value={editingSkillName}
                    onChange={(event) => {
                      setEditingSkillName(event.target.value);
                      if (editError) setEditError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void handleSaveEdit(skill.id);
                      } else if (event.key === 'Escape') {
                        handleCancelEdit();
                      }
                    }}
                    aria-label={`Edit skill ${skill.name}`}
                    maxLength={50}
                    autoFocus
                    className="w-36 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveEdit(skill.id)}
                    disabled={updateSkillMutation.isPending}
                    aria-label="Save skill name"
                    className="rounded bg-[#1E3A8A] p-1 text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {updateSkillMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={updateSkillMutation.isPending}
                    aria-label="Cancel editing skill"
                    className="rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {editError && (
                    <span role="alert" className="w-full text-[11px] text-rose-600">
                      {editError}
                    </span>
                  )}
                </li>
              );
            }

            const summary = summaryBySkillId.get(skill.id);
            const endorsementCount = summary?.endorsementCount ?? skill.endorsementCount;
            const viewerHasEndorsed = summary?.viewerHasEndorsed ?? false;
            const viewerEndorsementId = summary?.viewerEndorsementId ?? null;
            const isMutatingThisSkill = endorsingSkillId === skill.id;
            const isInspectingThisSkill = activeInspectSkillId === skill.id;

            return (
              <li
                key={skill.id}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-sm transition-colors hover:border-slate-300"
              >
                <span className="font-medium text-[#0F172A]">{skill.name}</span>
                <button
                  type="button"
                  onClick={() =>
                    setInspectedSkill((prev) =>
                      prev?.skillId === skill.id ? null : { developerId, skillId: skill.id },
                    )
                  }
                  title={`${endorsementCount} ${
                    endorsementCount === 1 ? 'endorsement' : 'endorsements'
                  } — click to view`}
                  aria-label={`${skill.name} endorsement count ${endorsementCount}`}
                  aria-pressed={isInspectingThisSkill}
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                    isInspectingThisSkill
                      ? 'bg-[#1E3A8A] text-white'
                      : 'bg-slate-200/70 text-slate-700 hover:bg-blue-100 hover:text-[#1E3A8A]'
                  }`}
                >
                  <Award className="h-3 w-3" aria-hidden="true" />
                  <span>{endorsementCount}</span>
                </button>

                {!isOwner &&
                  isViewerSignedIn &&
                  (viewerHasEndorsed ? (
                    <span className="ml-0.5 inline-flex items-center gap-1 border-l border-slate-200 pl-2">
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>Endorsed</span>
                      </span>
                      {viewerEndorsementId && (
                        <button
                          type="button"
                          onClick={() => handleUndoEndorsement(skill, viewerEndorsementId)}
                          disabled={isMutatingThisSkill}
                          aria-label={`Remove endorsement for ${skill.name}`}
                          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                        >
                          {isMutatingThisSkill ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          ) : (
                            'Undo'
                          )}
                        </button>
                      )}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleEndorse(skill)}
                      disabled={!canEndorse || isMutatingThisSkill}
                      title={
                        canEndorse
                          ? `Endorse ${skill.name}`
                          : 'Only connected developers can endorse skills'
                      }
                      aria-label={`Endorse ${skill.name}`}
                      className="ml-0.5 inline-flex items-center gap-1 rounded-md border border-[#1E3A8A]/30 bg-white px-2 py-0.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A] hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      {isMutatingThisSkill ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <Award className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>Endorse</span>
                    </button>
                  ))}

                {isOwner && (
                  <span className="ml-0.5 inline-flex items-center gap-0.5 border-l border-slate-200 pl-1.5">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(skill)}
                      disabled={isDeleting}
                      aria-label={`Edit skill ${skill.name}`}
                      className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-[#1E3A8A]"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(skill.id)}
                      disabled={isDeleting}
                      aria-label={`Remove skill ${skill.name}`}
                      className="rounded p-1 text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-700 disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      )}
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {activeInspectSkillId && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <Users className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
              <span>
                Endorsements for {skillDetailsQuery.data?.skillName ?? 'selected skill'} (
                {skillDetailsQuery.data?.endorsementCount ?? 0})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setInspectedSkill(null)}
              aria-label="Close skill endorsers"
              className="rounded p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {skillDetailsQuery.isLoading ? (
            <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1E3A8A]" aria-hidden="true" />
              <span>Loading endorsers…</span>
            </div>
          ) : skillDetailsQuery.isError ? (
            <p role="alert" className="mt-2 text-xs text-rose-700">
              {getApiErrorMessage(skillDetailsQuery.error, 'Could not load skill endorsements.')}
            </p>
          ) : (skillDetailsQuery.data?.endorsements ?? []).length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No endorsements yet for this skill. Connected peers can endorse it.
            </p>
          ) : (
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {skillDetailsQuery.data!.endorsements.map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/developers/${encodeURIComponent(item.endorsedBy.username)}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#1E3A8A]/40 hover:text-[#1E3A8A]"
                  >
                    <AvatarDisplay
                      name={item.endorsedBy.name}
                      avatarUrl={item.endorsedBy.avatar}
                      size="sm"
                      className="h-5 w-5 text-[10px]"
                    />
                    <span>{item.endorsedBy.name}</span>
                    <span className="font-mono text-[11px] text-slate-500">
                      @{item.endorsedBy.username}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
