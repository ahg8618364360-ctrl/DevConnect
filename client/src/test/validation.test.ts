import { describe, expect, it } from 'vitest';
import {
  validateAvatarFile,
  validateBlogForm,
  validateLoginForm,
  validateProfileForm,
  validateProjectForm,
  validateRegisterForm,
  validateSkillName,
} from '../lib/validation';

describe('Client Form Validation Rules', () => {
  it('validates login email and password fields', () => {
    expect(validateLoginForm({ email: '', password: '' })).toEqual({
      email: 'Email is required. Enter your account email.',
      password: 'Password is required.',
    });
    expect(validateLoginForm({ email: 'bad-email', password: 'secret' })).toEqual({
      email: 'Email is invalid. Use format: name@domain.com.',
    });
    expect(validateLoginForm({ email: 'dev@example.com', password: 'StrongPassword123!' })).toEqual(
      {},
    );
  });

  it('validates registration fields including password complexity and terms acceptance', () => {
    const errors = validateRegisterForm({
      name: 'A',
      username: 'ab',
      email: 'bad',
      password: 'weak',
      confirmPassword: 'different',
      termsAccepted: false,
    });
    expect(errors.name).toBeDefined();
    expect(errors.username).toBeDefined();
    expect(errors.email).toBeDefined();
    expect(errors.password).toBeDefined();
    expect(errors.confirmPassword).toBe('Passwords do not match.');
    expect(errors.termsAccepted).toBeDefined();

    expect(
      validateRegisterForm({
        name: 'Adarsh Gowda',
        username: 'adarsh_dev',
        email: 'adarsh@example.com',
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
        termsAccepted: true,
      }),
    ).toEqual({});
  });

  it('validates profile URLs, skill names, project forms, blog forms, and avatar files', () => {
    const profileErrs = validateProfileForm({
      name: 'Adarsh',
      bio: '',
      location: '',
      githubUrl: 'javascript:alert(1)',
      linkedinUrl: 'ftp://bad.example.com',
      portfolioUrl: 'https://adarsh.dev',
    });
    expect(profileErrs.githubUrl).toBeDefined();
    expect(profileErrs.linkedinUrl).toBeDefined();
    expect(profileErrs.portfolioUrl).toBeUndefined();

    expect(validateSkillName('')).toBe('Enter a skill name.');
    expect(validateSkillName('TypeScript')).toBeNull();

    const projectErrs = validateProjectForm({
      title: 'A',
      description: 'short',
      techStack: [],
      githubUrl: 'not-a-url',
      liveUrl: '',
    });
    expect(projectErrs.title).toBeDefined();
    expect(projectErrs.description).toBeDefined();
    expect(projectErrs.techStack).toBeDefined();
    expect(projectErrs.githubUrl).toBeDefined();

    const blogErrs = validateBlogForm({
      title: 'Hi',
      excerpt: 'ok',
      content: 'Too short',
      published: true,
    });
    expect(blogErrs.title).toBeDefined();
    expect(blogErrs.content).toBeDefined();

    const badFile = new File(['abc'], 'shell.svg', { type: 'image/svg+xml' });
    expect(validateAvatarFile(badFile)).toBe('Please select a JPEG, PNG, or WebP image file.');
    const goodFile = new File(['abc'], 'avatar.png', { type: 'image/png' });
    expect(validateAvatarFile(goodFile)).toBeNull();
  });
});
