import { useState } from 'react';
import type { RelationshipState } from '@devconnect/shared';
import { Check, Clock, Loader2, UserCheck, UserMinus, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCurrentUser } from '../hooks/useAuth';
import {
  useAcceptConnectionMutation,
  useCancelConnectionMutation,
  useRejectConnectionMutation,
  useRemoveConnectionMutation,
  useSendConnectionMutation,
} from '../hooks/useConnections';
import { getApiErrorMessage } from '../lib/api';

interface ConnectionActionButtonProps {
  targetUserId: string;
  relationship: RelationshipState;
  connectionId: string | null;
  compact?: boolean;
  loading?: boolean;
  disabled?: boolean;
  onStatusFeedback?: (notice: { kind: 'success' | 'error'; message: string }) => void;
}

export function ConnectionActionButton({
  targetUserId,
  relationship,
  connectionId,
  compact = false,
  loading = false,
  disabled = false,
  onStatusFeedback,
}: ConnectionActionButtonProps) {
  const { data: currentUser } = useCurrentUser();
  const sendMutation = useSendConnectionMutation();
  const acceptMutation = useAcceptConnectionMutation();
  const rejectMutation = useRejectConnectionMutation();
  const cancelMutation = useCancelConnectionMutation();
  const removeMutation = useRemoveConnectionMutation();

  const [confirmingRemove, setConfirmingRemove] = useState(false);

  if (!currentUser) {
    return (
      <Link
        to="/login"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 transition-colors hover:bg-slate-50 ${
          compact ? 'px-3 py-2 text-xs' : 'px-4 py-2 text-sm'
        }`}
      >
        <UserPlus className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
        <span>Connect</span>
      </Link>
    );
  }

  if (relationship === 'SELF') {
    return null;
  }

  const isBusy =
    sendMutation.isPending ||
    acceptMutation.isPending ||
    rejectMutation.isPending ||
    cancelMutation.isPending ||
    removeMutation.isPending;

  const notifySuccess = (message: string) => {
    onStatusFeedback?.({ kind: 'success', message });
  };

  const notifyError = (error: unknown, fallback: string) => {
    onStatusFeedback?.({ kind: 'error', message: getApiErrorMessage(error, fallback) });
  };

  const handleSend = async () => {
    try {
      await sendMutation.mutateAsync({ receiverId: targetUserId });
      notifySuccess('Connection request sent.');
    } catch (error) {
      notifyError(error, 'Unable to send connection request.');
    }
  };

  const handleAccept = async () => {
    if (!connectionId) return;
    try {
      await acceptMutation.mutateAsync(connectionId);
      notifySuccess('Connection request accepted.');
    } catch (error) {
      notifyError(error, 'Unable to accept connection request.');
    }
  };

  const handleReject = async () => {
    if (!connectionId) return;
    try {
      await rejectMutation.mutateAsync(connectionId);
      notifySuccess('Connection request declined.');
    } catch (error) {
      notifyError(error, 'Unable to decline connection request.');
    }
  };

  const handleCancel = async () => {
    if (!connectionId) return;
    try {
      await cancelMutation.mutateAsync(connectionId);
      notifySuccess('Pending request canceled.');
    } catch (error) {
      notifyError(error, 'Unable to cancel connection request.');
    }
  };

  const handleRemove = async () => {
    if (!connectionId) return;
    try {
      await removeMutation.mutateAsync(connectionId);
      setConfirmingRemove(false);
      notifySuccess('Connection removed.');
    } catch (error) {
      notifyError(error, 'Unable to remove connection.');
    }
  };

  const sizeClasses = compact ? 'px-3 py-2 text-xs' : 'px-4 py-2 text-sm';

  if (loading) {
    return (
      <button
        type="button"
        disabled
        aria-label="Loading connection status"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-500 opacity-80 ${sizeClasses}`}
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        <span>Loading…</span>
      </button>
    );
  }

  const isDisabled = isBusy || disabled;

  if (relationship === 'NONE') {
    return (
      <button
        type="button"
        onClick={handleSend}
        disabled={isDisabled}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E3A8A] font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 ${sizeClasses}`}
      >
        {sendMutation.isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>Connect</span>
      </button>
    );
  }

  if (relationship === 'PENDING_SENT') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 font-semibold text-amber-800 ${sizeClasses}`}
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Pending</span>
        </span>
        <button
          type="button"
          onClick={handleCancel}
          disabled={isBusy}
          className={`inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 ${sizeClasses}`}
        >
          {cancelMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Cancel</span>
        </button>
      </div>
    );
  }

  if (relationship === 'PENDING_RECEIVED') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleAccept}
          disabled={isBusy}
          className={`inline-flex items-center gap-1 rounded-lg bg-emerald-700 font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 ${sizeClasses}`}
        >
          {acceptMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Accept</span>
        </button>
        <button
          type="button"
          onClick={handleReject}
          disabled={isBusy}
          className={`inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 ${sizeClasses}`}
        >
          {rejectMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Reject</span>
        </button>
      </div>
    );
  }

  // relationship === 'ACCEPTED'
  if (confirmingRemove) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setConfirmingRemove(false)}
          disabled={isBusy}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleRemove}
          disabled={isBusy}
          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
        >
          {removeMutation.isPending && (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          )}
          <span>Confirm remove</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 font-semibold text-emerald-800 ${sizeClasses}`}
      >
        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Connected</span>
      </span>
      <button
        type="button"
        onClick={() => setConfirmingRemove(true)}
        disabled={isBusy}
        aria-label="Remove connection"
        className={`inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 ${sizeClasses}`}
      >
        <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Remove</span>
      </button>
    </div>
  );
}
