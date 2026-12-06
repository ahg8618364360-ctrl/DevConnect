import { useState } from 'react';

interface AvatarDisplayProps {
  name: string;
  avatarUrl: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarDisplayProps['size']>, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-20 w-20 text-xl',
  xl: 'h-24 w-24 text-2xl sm:h-28 sm:w-28 sm:text-3xl',
};

const SIZE_PIXELS: Record<NonNullable<AvatarDisplayProps['size']>, number> = {
  sm: 32,
  md: 48,
  lg: 80,
  xl: 112,
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AvatarDisplay({
  name,
  avatarUrl,
  size = 'md',
  className = '',
}: AvatarDisplayProps) {
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const showImage = Boolean(avatarUrl) && failedAvatarUrl !== avatarUrl;

  if (showImage && avatarUrl) {
    const dimension = SIZE_PIXELS[size];
    return (
      <img
        src={avatarUrl}
        alt={`${name}'s profile avatar`}
        width={dimension}
        height={dimension}
        loading="lazy"
        decoding="async"
        onError={() => setFailedAvatarUrl(avatarUrl)}
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-full border border-slate-200 bg-white object-cover ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`${name} avatar initials`}
      className={`${SIZE_CLASSES[size]} flex shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] font-semibold tracking-tight text-white ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
