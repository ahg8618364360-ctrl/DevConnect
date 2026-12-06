const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/;

export interface LoginFormValues {
  email: string;
  password: string;
}

export type LoginFormErrors = Partial<Record<keyof LoginFormValues, string>>;

export function validateLoginForm(values: LoginFormValues): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = 'Email is required. Enter your account email.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Email is invalid. Use format: name@domain.com.';
  }

  if (!values.password) {
    errors.password = 'Password is required.';
  }

  return errors;
}

export interface RegisterFormValues {
  name: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  termsAccepted: boolean;
}

export type RegisterFormErrors = Partial<Record<keyof RegisterFormValues, string>>;

export function validateRegisterForm(values: RegisterFormValues): RegisterFormErrors {
  const errors: RegisterFormErrors = {};
  const name = values.name.trim();
  const username = values.username.trim();
  const email = values.email.trim();

  if (!name) {
    errors.name = 'Full name is required.';
  } else if (name.length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  } else if (name.length > 80) {
    errors.name = 'Full name must be at most 80 characters.';
  }

  if (!username) {
    errors.username = 'Username is required.';
  } else if (username.length < 3) {
    errors.username = 'Username must be at least 3 characters.';
  } else if (username.length > 30) {
    errors.username = 'Username must be at most 30 characters.';
  } else if (!USERNAME_REGEX.test(username)) {
    errors.username = 'Use only letters, numbers, and underscores.';
  }

  if (!email) {
    errors.email = 'Email is required.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Email is invalid. Use format: name@domain.com.';
  }

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (values.password.length > 128) {
    errors.password = 'Password must be at most 128 characters.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (!values.termsAccepted) {
    errors.termsAccepted = 'Please acknowledge the terms to create an account.';
  }

  return errors;
}

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const ALLOWED_AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0
    );
  } catch {
    return false;
  }
}

export function validateAvatarFile(file: File): string | null {
  if (
    !ALLOWED_AVATAR_MIME_TYPES.includes(file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number])
  ) {
    return 'Please select a JPEG, PNG, or WebP image file.';
  }
  if (file.size <= 0) {
    return 'Selected image file is empty.';
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return 'Image size must be 2 MB or smaller.';
  }
  return null;
}

export interface ProfileFormValues {
  name: string;
  bio: string;
  location: string;
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
}

export type ProfileFormErrors = Partial<Record<keyof ProfileFormValues, string>>;

function validateOptionalUrl(rawValue: string, fieldLabel: string): string | undefined {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return undefined;
  }
  if (!isValidHttpUrl(trimmed)) {
    return `${fieldLabel} must start with http:// or https://.`;
  }
  return undefined;
}

export function validateProfileForm(values: ProfileFormValues): ProfileFormErrors {
  const errors: ProfileFormErrors = {};
  const name = values.name.trim();
  const bio = values.bio.trim();
  const location = values.location.trim();

  if (!name) {
    errors.name = 'Name is required.';
  } else if (name.length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  } else if (name.length > 80) {
    errors.name = 'Name must be at most 80 characters.';
  }

  if (bio.length > 500) {
    errors.bio = 'Bio must be at most 500 characters.';
  }

  if (location.length > 100) {
    errors.location = 'Location must be at most 100 characters.';
  }

  const githubErr = validateOptionalUrl(values.githubUrl, 'GitHub URL');
  if (githubErr) errors.githubUrl = githubErr;

  const linkedinErr = validateOptionalUrl(values.linkedinUrl, 'LinkedIn URL');
  if (linkedinErr) errors.linkedinUrl = linkedinErr;

  const portfolioErr = validateOptionalUrl(values.portfolioUrl, 'Portfolio URL');
  if (portfolioErr) errors.portfolioUrl = portfolioErr;

  return errors;
}

export function validateSkillName(rawName: string): string | null {
  const trimmed = rawName.trim();
  if (!trimmed) {
    return 'Enter a skill name.';
  }
  if (trimmed.length > 50) {
    return 'Skill name must be at most 50 characters.';
  }
  return null;
}

export interface ProjectFormValues {
  title: string;
  description: string;
  techStack: string[];
  githubUrl: string;
  liveUrl: string;
}

export type ProjectFormErrors = Partial<Record<keyof ProjectFormValues, string>>;

export function validateProjectForm(values: ProjectFormValues): ProjectFormErrors {
  const errors: ProjectFormErrors = {};
  const title = values.title.trim();
  const description = values.description.trim();

  if (!title) {
    errors.title = 'Project title is required.';
  } else if (title.length < 2) {
    errors.title = 'Project title must be at least 2 characters.';
  } else if (title.length > 120) {
    errors.title = 'Project title must be at most 120 characters.';
  }

  if (!description) {
    errors.description = 'Project description is required.';
  } else if (description.length < 10) {
    errors.description = 'Project description must be at least 10 characters.';
  } else if (description.length > 2000) {
    errors.description = 'Project description must be at most 2000 characters.';
  }

  if (values.techStack.length === 0) {
    errors.techStack = 'Add at least one technology tag.';
  } else if (values.techStack.length > 20) {
    errors.techStack = 'Add at most 20 technologies.';
  } else if (values.techStack.some((item) => item.trim().length === 0 || item.trim().length > 40)) {
    errors.techStack = 'Each technology must be 1 to 40 characters.';
  }

  const githubErr = validateOptionalUrl(values.githubUrl, 'GitHub repository URL');
  if (githubErr) errors.githubUrl = githubErr;

  const liveErr = validateOptionalUrl(values.liveUrl, 'Live demo URL');
  if (liveErr) errors.liveUrl = liveErr;

  return errors;
}

export interface BlogFormValues {
  title: string;
  excerpt: string;
  content: string;
  published: boolean;
}

export type BlogFormErrors = Partial<Record<'title' | 'excerpt' | 'content', string>>;

export function validateBlogForm(values: BlogFormValues): BlogFormErrors {
  const errors: BlogFormErrors = {};
  const title = values.title.trim();
  const excerpt = values.excerpt.trim();
  const content = values.content.trim();

  if (!title) {
    errors.title = 'Article title is required.';
  } else if (title.length < 3) {
    errors.title = 'Article title must be at least 3 characters.';
  } else if (title.length > 160) {
    errors.title = 'Article title must be at most 160 characters.';
  }

  if (excerpt.length > 320) {
    errors.excerpt = 'Excerpt must be at most 320 characters.';
  }

  if (!content) {
    errors.content = 'Article Markdown content is required.';
  } else if (content.length < 20) {
    errors.content = 'Article content must be at least 20 characters.';
  } else if (content.length > 50000) {
    errors.content = 'Article content must be at most 50,000 characters.';
  }

  return errors;
}
