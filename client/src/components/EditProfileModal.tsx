import { useEffect, useId, useState, type FormEvent } from 'react';
import type { MyProfile } from '@devconnect/shared';
import { Loader2, X } from 'lucide-react';
import { useUpdateProfileMutation } from '../hooks/useProfile';
import { getApiErrorMessage } from '../lib/api';
import {
  validateProfileForm,
  type ProfileFormErrors,
  type ProfileFormValues,
} from '../lib/validation';
import { AvatarUploadControl } from './AvatarUploadControl';

interface EditProfileModalProps {
  profile: MyProfile;
  onClose: () => void;
}

function toInitialValues(profile: MyProfile): ProfileFormValues {
  return {
    name: profile.name,
    bio: profile.bio ?? '',
    location: profile.location ?? '',
    githubUrl: profile.githubUrl ?? '',
    linkedinUrl: profile.linkedinUrl ?? '',
    portfolioUrl: profile.portfolioUrl ?? '',
  };
}

export function EditProfileModal({ profile, onClose }: EditProfileModalProps) {
  const titleId = useId();
  const updateProfileMutation = useUpdateProfileMutation();

  const [values, setValues] = useState<ProfileFormValues>(() => toInitialValues(profile));
  const [errors, setErrors] = useState<ProfileFormErrors>({});

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !updateProfileMutation.isPending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, updateProfileMutation.isPending]);

  const updateField = (field: keyof ProfileFormValues, nextValue: string) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateProfileForm(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    try {
      await updateProfileMutation.mutateAsync({
        name: values.name.trim(),
        bio: values.bio.trim() || null,
        location: values.location.trim() || null,
        githubUrl: values.githubUrl.trim() || null,
        linkedinUrl: values.linkedinUrl.trim() || null,
        portfolioUrl: values.portfolioUrl.trim() || null,
      });
      onClose();
    } catch {
      // Exposed inline below via updateProfileMutation.error.
    }
  };

  const serverError = updateProfileMutation.isError
    ? getApiErrorMessage(updateProfileMutation.error, 'Could not update profile.')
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
        if (event.target === event.currentTarget && !updateProfileMutation.isPending) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-[#0F172A]">
              Edit Developer Profile
            </h2>
            <p className="text-xs text-slate-500">
              Update your photo, bio, location, and developer links.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={updateProfileMutation.isPending}
            aria-label="Close edit profile modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-6 p-4 sm:p-6">
          <AvatarUploadControl name={profile.name} currentAvatarUrl={profile.avatar} />

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {serverError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
              >
                {serverError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="block text-sm font-medium text-slate-700">
                  Full name <span className="text-rose-600">*</span>
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={values.name}
                  onChange={(event) => updateField('name', event.target.value)}
                  disabled={updateProfileMutation.isPending}
                  aria-invalid={Boolean(errors.name)}
                  maxLength={80}
                  className={inputClass(Boolean(errors.name))}
                />
                {errors.name && (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-location"
                  className="block text-sm font-medium text-slate-700"
                >
                  Location
                </label>
                <input
                  id="profile-location"
                  type="text"
                  placeholder="e.g. Bengaluru, India"
                  value={values.location}
                  onChange={(event) => updateField('location', event.target.value)}
                  disabled={updateProfileMutation.isPending}
                  aria-invalid={Boolean(errors.location)}
                  maxLength={100}
                  className={inputClass(Boolean(errors.location))}
                />
                {errors.location && (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {errors.location}
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="profile-bio" className="block text-sm font-medium text-slate-700">
                  Professional bio
                </label>
                <span className="font-mono text-[11px] text-slate-500">
                  {values.bio.trim().length}/500
                </span>
              </div>
              <textarea
                id="profile-bio"
                rows={4}
                placeholder="Share your engineering focus, architecture interests, or what you're building…"
                value={values.bio}
                onChange={(event) => updateField('bio', event.target.value)}
                disabled={updateProfileMutation.isPending}
                aria-invalid={Boolean(errors.bio)}
                maxLength={500}
                className={inputClass(Boolean(errors.bio))}
              />
              {errors.bio && (
                <p role="alert" className="mt-1 text-xs text-rose-600">
                  {errors.bio}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="profile-github"
                  className="block text-sm font-medium text-slate-700"
                >
                  GitHub URL
                </label>
                <input
                  id="profile-github"
                  type="url"
                  placeholder="https://github.com/username"
                  value={values.githubUrl}
                  onChange={(event) => updateField('githubUrl', event.target.value)}
                  disabled={updateProfileMutation.isPending}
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
                <label
                  htmlFor="profile-linkedin"
                  className="block text-sm font-medium text-slate-700"
                >
                  LinkedIn URL
                </label>
                <input
                  id="profile-linkedin"
                  type="url"
                  placeholder="https://linkedin.com/in/username"
                  value={values.linkedinUrl}
                  onChange={(event) => updateField('linkedinUrl', event.target.value)}
                  disabled={updateProfileMutation.isPending}
                  aria-invalid={Boolean(errors.linkedinUrl)}
                  className={inputClass(Boolean(errors.linkedinUrl))}
                />
                {errors.linkedinUrl && (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {errors.linkedinUrl}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-portfolio"
                  className="block text-sm font-medium text-slate-700"
                >
                  Portfolio URL
                </label>
                <input
                  id="profile-portfolio"
                  type="url"
                  placeholder="https://yourdomain.dev"
                  value={values.portfolioUrl}
                  onChange={(event) => updateField('portfolioUrl', event.target.value)}
                  disabled={updateProfileMutation.isPending}
                  aria-invalid={Boolean(errors.portfolioUrl)}
                  className={inputClass(Boolean(errors.portfolioUrl))}
                />
                {errors.portfolioUrl && (
                  <p role="alert" className="mt-1 text-xs text-rose-600">
                    {errors.portfolioUrl}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={updateProfileMutation.isPending}
                className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateProfileMutation.isPending}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {updateProfileMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>{updateProfileMutation.isPending ? 'Saving…' : 'Save changes'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
