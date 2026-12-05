import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Loader2, Upload, X } from 'lucide-react';
import { useUploadAvatarMutation } from '../hooks/useProfile';
import { getApiErrorMessage } from '../lib/api';
import { validateAvatarFile } from '../lib/validation';
import { AvatarDisplay } from './AvatarDisplay';

interface AvatarUploadControlProps {
  name: string;
  currentAvatarUrl: string | null;
  onUploadSuccess?: () => void;
}

export function AvatarUploadControl({
  name,
  currentAvatarUrl,
  onUploadSuccess,
}: AvatarUploadControlProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadMutation = useUploadAvatarMutation();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const clearSelectedFileState = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setUploadNotice(null);
    uploadMutation.reset();

    if (!file) {
      return;
    }

    const error = validateAvatarFile(file);
    if (error) {
      setValidationError(error);
      clearSelectedFileState();
      return;
    }

    setValidationError(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearSelection = () => {
    clearSelectedFileState();
    setValidationError(null);
    uploadMutation.reset();
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      return;
    }

    setValidationError(null);
    setUploadNotice(null);

    try {
      await uploadMutation.mutateAsync(selectedFile);
      clearSelectedFileState();
      setUploadNotice('Profile avatar updated.');
      onUploadSuccess?.();
    } catch {
      // Mutation error renders inline cleanly.
    }
  };

  const activeError =
    validationError ??
    (uploadMutation.isError
      ? getApiErrorMessage(uploadMutation.error, 'Unable to upload avatar right now.')
      : null);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center gap-4">
        <AvatarDisplay
          name={name}
          avatarUrl={previewUrl ?? currentAvatarUrl}
          size="lg"
          className="ring-2 ring-white"
        />

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#0F172A]">Profile Photo</p>
          <p className="mt-0.5 text-xs text-slate-600">
            JPEG, PNG, or WebP up to 2 MB. Optimized automatically on upload.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
            <label
              htmlFor={inputId}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{selectedFile ? 'Choose another image' : 'Select image'}</span>
            </label>

            {selectedFile && (
              <>
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={uploadMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {uploadMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{uploadMutation.isPending ? 'Uploading…' : 'Upload avatar'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  disabled={uploadMutation.isPending}
                  aria-label="Cancel selected image"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </>
            )}
          </div>

          {selectedFile && (
            <p className="mt-2 truncate font-mono text-[11px] text-slate-500">
              Selected: {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
            </p>
          )}
        </div>
      </div>

      {activeError && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {activeError}
        </div>
      )}

      {uploadNotice && !activeError && (
        <div
          role="status"
          className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
        >
          {uploadNotice}
        </div>
      )}
    </div>
  );
}
