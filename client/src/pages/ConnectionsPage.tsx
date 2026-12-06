import { useState } from 'react';
import type { ConnectionDto } from '@devconnect/shared';
import {
  Check,
  Clock,
  Inbox,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { AvatarDisplay } from '../components/AvatarDisplay';
import {
  useAcceptConnectionMutation,
  useAcceptedConnections,
  useCancelConnectionMutation,
  useMutualConnections,
  useReceivedRequests,
  useRejectConnectionMutation,
  useRemoveConnectionMutation,
  useSentRequests,
} from '../hooks/useConnections';
import { getApiErrorMessage } from '../lib/api';

type ConnectionsTab = 'all' | 'connections' | 'received' | 'sent';

function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

function MutualConnectionsDrawer({
  targetUserId,
  targetName,
}: {
  targetUserId: string;
  targetName: string;
}) {
  const mutualQuery = useMutualConnections(targetUserId, true);

  if (mutualQuery.isLoading) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1E3A8A]" aria-hidden="true" />
        <span>Loading mutual connections…</span>
      </div>
    );
  }

  if (mutualQuery.isError) {
    return (
      <p role="alert" className="mt-3 text-xs text-rose-700">
        {getApiErrorMessage(mutualQuery.error, 'Could not load mutual connections.')}
      </p>
    );
  }

  const mutuals = mutualQuery.data?.mutualConnections ?? [];

  if (mutuals.length === 0) {
    return (
      <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
        No mutual connections with {targetName} yet.
      </p>
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
      <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
        {mutuals.length} Mutual {mutuals.length === 1 ? 'Connection' : 'Connections'}
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {mutuals.map((peer) => (
          <li key={peer.id}>
            <Link
              to={`/developers/${encodeURIComponent(peer.username)}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#1E3A8A]/40 hover:text-[#1E3A8A]"
            >
              <AvatarDisplay
                name={peer.name}
                avatarUrl={peer.avatar}
                size="sm"
                className="h-5 w-5 text-[10px]"
              />
              <span>{peer.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ConnectionsPage() {
  const [activeTab, setActiveTab] = useState<ConnectionsTab>('all');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [expandedMutualUserId, setExpandedMutualUserId] = useState<string | null>(null);

  const acceptedQuery = useAcceptedConnections(true);
  const receivedQuery = useReceivedRequests(true);
  const sentQuery = useSentRequests(true);

  const acceptMutation = useAcceptConnectionMutation();
  const rejectMutation = useRejectConnectionMutation();
  const cancelMutation = useCancelConnectionMutation();
  const removeMutation = useRemoveConnectionMutation();

  const accepted = acceptedQuery.data ?? [];
  const received = receivedQuery.data ?? [];
  const sent = sentQuery.data ?? [];

  const isLoading = acceptedQuery.isLoading || receivedQuery.isLoading || sentQuery.isLoading;
  const hasError = acceptedQuery.isError || receivedQuery.isError || sentQuery.isError;

  const runAction = async (
    connectionId: string,
    fn: () => Promise<unknown>,
    successMsg: string,
    fallbackErr: string,
  ) => {
    setFeedback(null);
    setBusyId(connectionId);
    try {
      await fn();
      setConfirmRemoveId(null);
      setFeedback({ kind: 'success', message: successMsg });
    } catch (error) {
      setFeedback({ kind: 'error', message: getApiErrorMessage(error, fallbackErr) });
    } finally {
      setBusyId(null);
    }
  };

  const renderPersonMeta = (item: ConnectionDto) => (
    <div className="flex min-w-0 items-start gap-3.5">
      <Link to={`/developers/${encodeURIComponent(item.user.username)}`} className="shrink-0">
        <AvatarDisplay name={item.user.name} avatarUrl={item.user.avatar} size="md" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/developers/${encodeURIComponent(item.user.username)}`}
            className="truncate text-sm font-bold text-[#0F172A] transition-colors hover:text-[#1E3A8A]"
          >
            {item.user.name}
          </Link>
          <span className="font-mono text-xs text-slate-500">@{item.user.username}</span>
        </div>
        {item.user.location && (
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
            <MapPin className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span>{item.user.location}</span>
          </p>
        )}
        {item.user.bio && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
            {item.user.bio}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <p className="font-mono text-xs font-semibold tracking-wider text-[#1E3A8A] uppercase">
              Developer Network
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              My Connections
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage accepted developer connections, incoming requests, and pending invitations.
            </p>
          </div>

          <Link
            to="/developers"
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Discover Developers</span>
          </Link>
        </section>

        {/* Network Counters & Tabs */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div
            role="tablist"
            aria-label="Connections view filter"
            className="flex flex-wrap gap-1.5"
          >
            {(
              [
                { id: 'all', label: 'All Activity' },
                { id: 'connections', label: `Connections (${accepted.length})` },
                { id: 'received', label: `Received (${received.length})` },
                { id: 'sent', label: `Sent (${sent.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#0A192F] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        {feedback && (
          <div
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border px-4 py-3 text-sm ${
              feedback.kind === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-emerald-200 bg-emerald-50 font-medium text-emerald-800'
            }`}
          >
            {feedback.message}
          </div>
        )}

        {isLoading ? (
          <div
            className="flex min-h-[16rem] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="h-7 w-7 animate-spin text-[#1E3A8A]" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-600">Loading your network…</p>
          </div>
        ) : hasError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs"
          >
            <h2 className="text-base font-semibold text-[#0F172A]">Unable to load connections</h2>
            <p className="mt-1 text-sm text-rose-700">
              {getApiErrorMessage(
                acceptedQuery.error ?? receivedQuery.error ?? sentQuery.error,
                'Could not fetch your connection data right now.',
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                void acceptedQuery.refetch();
                void receivedQuery.refetch();
                void sentQuery.refetch();
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Received Requests */}
            {(activeTab === 'all' || activeTab === 'received') && (
              <section
                aria-labelledby="received-requests-heading"
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Inbox className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
                    <h2
                      id="received-requests-heading"
                      className="text-lg font-semibold text-[#0F172A]"
                    >
                      Received Requests
                    </h2>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 font-mono text-xs font-medium text-slate-600">
                    {received.length} pending
                  </span>
                </div>

                {received.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500">
                    No pending incoming connection requests.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100">
                    {received.map((item) => {
                      const isRowBusy = busyId === item.id;
                      return (
                        <li
                          key={item.id}
                          className="flex flex-col justify-between gap-4 py-4 first:pt-2 last:pb-0 sm:flex-row sm:items-center"
                        >
                          {renderPersonMeta(item)}

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() =>
                                runAction(
                                  item.id,
                                  () => acceptMutation.mutateAsync(item.id),
                                  `You are now connected with ${item.user.name}.`,
                                  'Unable to accept connection request.',
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
                            >
                              {isRowBusy && acceptMutation.isPending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>Accept</span>
                            </button>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() =>
                                runAction(
                                  item.id,
                                  () => rejectMutation.mutateAsync(item.id),
                                  `Declined connection request from ${item.user.name}.`,
                                  'Unable to decline connection request.',
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                            >
                              {isRowBusy && rejectMutation.isPending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>Reject</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            {/* Accepted Connections */}
            {(activeTab === 'all' || activeTab === 'connections') && (
              <section
                aria-labelledby="accepted-connections-heading"
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
                    <h2
                      id="accepted-connections-heading"
                      className="text-lg font-semibold text-[#0F172A]"
                    >
                      Connected Developers
                    </h2>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 font-mono text-xs font-medium text-slate-600">
                    {accepted.length} {accepted.length === 1 ? 'connection' : 'connections'}
                  </span>
                </div>

                {accepted.length === 0 ? (
                  <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-8 text-center">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      No accepted connections yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Browse the developer directory to send your first connection request.
                    </p>
                    <Link
                      to="/developers"
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      <span>Explore Developers</span>
                    </Link>
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100">
                    {accepted.map((item) => {
                      const isRowBusy = busyId === item.id;
                      const isConfirming = confirmRemoveId === item.id;
                      const isMutualExpanded = expandedMutualUserId === item.user.id;

                      return (
                        <li key={item.id} className="py-4 first:pt-2 last:pb-0">
                          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            {renderPersonMeta(item)}

                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedMutualUserId((prev) =>
                                    prev === item.user.id ? null : item.user.id,
                                  )
                                }
                                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                {isMutualExpanded ? 'Hide mutuals' : 'Mutual connections'}
                              </button>

                              <Link
                                to={`/developers/${encodeURIComponent(item.user.username)}`}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                              >
                                View profile
                              </Link>

                              {isConfirming ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isRowBusy}
                                    onClick={() => setConfirmRemoveId(null)}
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isRowBusy}
                                    onClick={() =>
                                      runAction(
                                        item.id,
                                        () => removeMutation.mutateAsync(item.id),
                                        `Removed ${item.user.name} from your connections.`,
                                        'Unable to remove connection.',
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                                  >
                                    {isRowBusy && (
                                      <Loader2
                                        className="h-3 w-3 animate-spin"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span>Confirm remove</span>
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => setConfirmRemoveId(item.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Remove</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {isMutualExpanded && (
                            <MutualConnectionsDrawer
                              targetUserId={item.user.id}
                              targetName={item.user.name}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            {/* Sent Requests */}
            {(activeTab === 'all' || activeTab === 'sent') && (
              <section
                aria-labelledby="sent-requests-heading"
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Send className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
                    <h2 id="sent-requests-heading" className="text-lg font-semibold text-[#0F172A]">
                      Sent Requests
                    </h2>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 font-mono text-xs font-medium text-slate-600">
                    {sent.length} awaiting reply
                  </span>
                </div>

                {sent.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500">
                    You have no outgoing pending requests.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100">
                    {sent.map((item) => {
                      const isRowBusy = busyId === item.id;
                      return (
                        <li
                          key={item.id}
                          className="flex flex-col justify-between gap-4 py-4 first:pt-2 last:pb-0 sm:flex-row sm:items-center"
                        >
                          {renderPersonMeta(item)}

                          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[11px] font-medium text-amber-800">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              <span>Pending • {formatShortDate(item.createdAt)}</span>
                            </span>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() =>
                                runAction(
                                  item.id,
                                  () => cancelMutation.mutateAsync(item.id),
                                  `Canceled connection request to ${item.user.name}.`,
                                  'Unable to cancel pending request.',
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              {isRowBusy && cancelMutation.isPending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>Cancel request</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
