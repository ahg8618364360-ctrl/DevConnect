import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectionActionButton } from '../components/ConnectionActionButton';
import { NotificationBell } from '../components/NotificationBell';
import { SkillsSection } from '../components/SkillsSection';
import * as api from '../lib/api';
import { BlogListPage } from '../pages/BlogListPage';
import { ConnectionsPage } from '../pages/ConnectionsPage';
import { DevelopersPage } from '../pages/DevelopersPage';
import { NotificationsPage } from '../pages/NotificationsPage';
import {
  mockAuthUser,
  mockBlogPost,
  mockConnectionItem,
  mockDiscoveryDeveloper,
  mockEndorsementsPayload,
  mockNotification,
} from './fixtures';
import { TestProviders } from './TestProviders';

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>();
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
    fetchDiscoverUsers: vi.fn(),
    fetchPopularSkills: vi.fn(),
    fetchAcceptedConnections: vi.fn(),
    fetchReceivedRequests: vi.fn(),
    fetchSentRequests: vi.fn(),
    sendConnectionRequest: vi.fn(),
    acceptConnectionRequest: vi.fn(),
    rejectConnectionRequest: vi.fn(),
    cancelConnectionRequest: vi.fn(),
    removeConnection: vi.fn(),
    endorseSkill: vi.fn(),
    removeEndorsement: vi.fn(),
    fetchPublishedBlogs: vi.fn(),
    fetchMyBlogs: vi.fn(),
    fetchUnreadNotificationCount: vi.fn(),
    fetchNotifications: vi.fn(),
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
  };
});

describe('Search, Connections, Endorsements, and Notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.fetchCurrentUser).mockResolvedValue(mockAuthUser);
    vi.mocked(api.fetchUnreadNotificationCount).mockResolvedValue(1);
    vi.mocked(api.fetchNotifications).mockResolvedValue({
      notifications: [mockNotification],
      unreadCount: 1,
    });
    vi.mocked(api.fetchAcceptedConnections).mockResolvedValue([]);
    vi.mocked(api.fetchReceivedRequests).mockResolvedValue([mockConnectionItem]);
    vi.mocked(api.fetchSentRequests).mockResolvedValue([]);
    vi.mocked(api.fetchPopularSkills).mockResolvedValue({
      skills: [{ name: 'React', developerCount: 2, endorsementCount: 4 }],
    });
  });

  it('renders DevelopersPage search, filters, and popular skills', async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchDiscoverUsers).mockResolvedValue({
      users: [mockDiscoveryDeveloper],
      pagination: {
        page: 1,
        limit: 9,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
      filters: {
        availableSkills: ['React'],
        availableLocations: ['Singapore'],
      },
    });

    render(
      <TestProviders initialEntries={['/developers']}>
        <DevelopersPage />
      </TestProviders>,
    );

    expect(await screen.findByText('Priya Sharma')).toBeInTheDocument();
    expect(screen.getByText('Popular skills:')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search name or handle'), 'priya');
    await waitFor(
      () => {
        expect(api.fetchDiscoverUsers).toHaveBeenCalledWith(
          expect.objectContaining({ q: 'priya' }),
        );
      },
      { timeout: 1500 },
    );

    vi.mocked(api.fetchPublishedBlogs).mockResolvedValue([mockBlogPost]);
    render(
      <TestProviders initialEntries={['/blogs']}>
        <BlogListPage />
      </TestProviders>,
    );
    expect(await screen.findByText('Zero-Downtime Migrations in Prisma')).toBeInTheDocument();
  });

  it('handles ConnectionActionButton and ConnectionsPage incoming requests', async () => {
    const user = userEvent.setup();
    vi.mocked(api.sendConnectionRequest).mockResolvedValue({
      ...mockConnectionItem,
      status: 'PENDING',
    });
    vi.mocked(api.acceptConnectionRequest).mockResolvedValue({
      ...mockConnectionItem,
      status: 'ACCEPTED',
    });

    const onFeedback = vi.fn();
    const buttonView = render(
      <TestProviders>
        <ConnectionActionButton
          targetUserId={mockDiscoveryDeveloper.id}
          relationship="NONE"
          connectionId={null}
          onStatusFeedback={onFeedback}
        />
      </TestProviders>,
    );

    await user.click(await screen.findByRole('button', { name: 'Connect' }));
    await waitFor(() => {
      expect(vi.mocked(api.sendConnectionRequest).mock.calls[0]?.[0]).toEqual({
        receiverId: mockDiscoveryDeveloper.id,
      });
      expect(onFeedback).toHaveBeenCalledWith({
        kind: 'success',
        message: 'Connection request sent.',
      });
    });
    buttonView.unmount();

    render(
      <TestProviders initialEntries={['/connections']}>
        <ConnectionsPage />
      </TestProviders>,
    );

    expect(await screen.findByText('Priya Sharma')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Accept' }));
    await waitFor(() => {
      expect(vi.mocked(api.acceptConnectionRequest).mock.calls[0]?.[0]).toBe(mockConnectionItem.id);
    });
  });

  it('displays skill endorsements, top skills, already-endorsed status, and endorse mutation', async () => {
    const user = userEvent.setup();
    vi.mocked(api.endorseSkill).mockResolvedValue({
      endorsement: {
        id: '88888888-8888-4888-8888-888888888888',
        skillId: mockDiscoveryDeveloper.skills[0].id,
        skillName: 'React',
        endorsedByUserId: mockAuthUser.id,
        createdAt: new Date().toISOString(),
        endorsedBy: {
          id: mockAuthUser.id,
          name: mockAuthUser.name,
          username: mockAuthUser.username,
          avatar: null,
        },
      },
      endorsementCount: 5,
    });

    const { rerender } = render(
      <TestProviders>
        <SkillsSection
          skills={mockDiscoveryDeveloper.skills}
          isOwner={false}
          endorsementData={mockEndorsementsPayload}
          isViewerSignedIn
        />
      </TestProviders>,
    );

    expect(screen.getByText('4 endorsements')).toBeInTheDocument();
    expect(screen.getByText('Top skills:')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Endorse React' }));
    await waitFor(() => {
      expect(vi.mocked(api.endorseSkill).mock.calls[0]?.[0]).toEqual({
        skillId: mockDiscoveryDeveloper.skills[0].id,
      });
    });
    expect(screen.getByText('Endorsed React.')).toBeInTheDocument();

    rerender(
      <TestProviders>
        <SkillsSection
          skills={[{ ...mockDiscoveryDeveloper.skills[0], endorsementCount: 5 }]}
          isOwner={false}
          endorsementData={{
            ...mockEndorsementsPayload,
            totalEndorsements: 5,
            skills: [
              {
                ...mockEndorsementsPayload.skills[0],
                endorsementCount: 5,
                viewerHasEndorsed: true,
                viewerEndorsementId: '88888888-8888-4888-8888-888888888888',
              },
            ],
          }}
          isViewerSignedIn
        />
      </TestProviders>,
    );

    expect(screen.getByText('Endorsed')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remove endorsement for React' }),
    ).toBeInTheDocument();
  });

  it('renders NotificationBell unread count, dropdown actions, and NotificationsPage mark-as-read', async () => {
    const user = userEvent.setup();
    vi.mocked(api.markNotificationRead).mockResolvedValue({
      notification: { ...mockNotification, read: true },
      unreadCount: 0,
    });
    vi.mocked(api.markAllNotificationsRead).mockResolvedValue({
      updatedCount: 1,
      unreadCount: 0,
    });

    const bellView = render(
      <TestProviders>
        <NotificationBell />
      </TestProviders>,
    );

    const bell = await screen.findByRole('button', { name: 'Notifications (1 unread)' });
    await user.click(bell);
    expect(
      await screen.findByText('Priya Sharma endorsed your TypeScript skill.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() => expect(api.markAllNotificationsRead).toHaveBeenCalled());
    bellView.unmount();

    render(
      <TestProviders initialEntries={['/notifications']}>
        <NotificationsPage />
      </TestProviders>,
    );

    expect(
      await screen.findByText('Priya Sharma endorsed your TypeScript skill.'),
    ).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Mark as read' }));
    await waitFor(() =>
      expect(vi.mocked(api.markNotificationRead).mock.calls[0]?.[0]).toBe(mockNotification.id),
    );
  });
});
