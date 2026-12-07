import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BlogCard } from '../components/BlogCard';
import { BlogEditorForm } from '../components/BlogEditorForm';
import { EditProfileModal } from '../components/EditProfileModal';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectModal } from '../components/ProjectModal';
import * as api from '../lib/api';
import { mockAuthUser, mockBlogPost, mockMyProfile, mockProject } from './fixtures';
import { TestProviders } from './TestProviders';

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>();
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
    updateMyProfile: vi.fn(),
    createProject: vi.fn(),
    updateProject: vi.fn(),
  };
});

describe('Profile, Project, and Blog Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.fetchCurrentUser).mockResolvedValue(mockAuthUser);
  });

  it('validates and updates developer profile inside EditProfileModal', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.mocked(api.updateMyProfile).mockResolvedValue({
      ...mockMyProfile,
      name: 'Adarsh Updated',
      location: 'San Francisco',
    });

    render(
      <TestProviders>
        <EditProfileModal profile={mockMyProfile} onClose={onClose} />
      </TestProviders>,
    );

    const nameInput = screen.getByLabelText(/Full name/);
    await user.clear(nameInput);
    await user.type(nameInput, 'Adarsh Updated');
    const locInput = screen.getByLabelText('Location');
    await user.clear(locInput);
    await user.type(locInput, 'San Francisco');

    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(vi.mocked(api.updateMyProfile).mock.calls[0]?.[0]).toEqual(
        expect.objectContaining({ name: 'Adarsh Updated', location: 'San Francisco' }),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('renders ProjectCard actions cleanly and validates ProjectModal creation', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    vi.mocked(api.createProject).mockResolvedValue(mockProject);

    const cardView = render(
      <TestProviders>
        <ProjectCard project={mockProject} isOwner onDelete={onDelete} />
      </TestProviders>,
    );

    expect(screen.getByText('Distributed Rate Limiter')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Delete project Distributed Rate Limiter' }),
    );
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(mockProject.id));
    cardView.unmount();

    render(
      <TestProviders>
        <ProjectModal project={null} onClose={onClose} />
      </TestProviders>,
    );

    await user.type(screen.getByLabelText(/Project title/), 'Realtime Metrics');
    await user.type(
      screen.getByLabelText(/Description/),
      'Streaming metrics collector written in TypeScript.',
    );
    await user.type(screen.getByLabelText(/Technology stack/), 'TypeScript');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: 'Create project' }));

    await waitFor(() => {
      expect(vi.mocked(api.createProject).mock.calls[0]?.[0]).toEqual(
        expect.objectContaining({
          title: 'Realtime Metrics',
          techStack: ['TypeScript'],
        }),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('renders BlogCard status and BlogEditorForm live preview with safe link sanitization', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onDelete = vi.fn().mockResolvedValue(undefined);

    const cardView = render(
      <TestProviders>
        <BlogCard post={mockBlogPost} canManage showStatus onDelete={onDelete} />
      </TestProviders>,
    );

    expect(screen.getByText('Published')).toBeInTheDocument();
    expect(screen.getByText('Zero-Downtime Migrations in Prisma')).toBeInTheDocument();
    cardView.unmount();

    render(
      <TestProviders>
        <BlogEditorForm
          mode="create"
          isSubmitting={false}
          submitError={null}
          cancelTo="/blogs"
          onSubmit={onSubmit}
        />
      </TestProviders>,
    );

    await user.type(screen.getByLabelText(/Article title/), 'Safe Markdown Guide');
    fireEvent.change(screen.getByLabelText(/Markdown Content/), {
      target: {
        value:
          '## Heading\n\nCheck [Unsafe](javascript:alert(1)) and [Safe](https://devconnect.dev).',
      },
    });
    await user.click(screen.getByRole('button', { name: 'Preview' }));

    expect(screen.getByRole('heading', { name: 'Heading' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Safe' })).toHaveAttribute(
      'href',
      'https://devconnect.dev',
    );
    expect(screen.queryByRole('link', { name: 'Unsafe' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Publish article' }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Safe Markdown Guide',
          published: true,
        }),
      );
    });
  });
});
