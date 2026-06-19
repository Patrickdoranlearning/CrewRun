// In-app notifications (Phase 10).
//
// Demo: persisted in the store, raised over the in-process event bus for toasts.
// Production: a `notifications` table fed by the mark_visit RPC and delivered
// over Supabase Realtime; web push / admin email via an edge function.
//
// TODO(real backend): subscribe to a Supabase Realtime channel on the
// notifications table and SELECT for the feed; trigger web push from an edge fn.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isDemoMode } from '../lib/demoMode';
import {
  clearNotifications,
  listNotifications,
  markNotificationsRead,
} from '../demo/api';
import type { AppNotification } from '../lib/types';

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async (): Promise<AppNotification[]> => {
      if (isDemoMode()) return listNotifications();
      throw new Error('Notifications are demo-only until Realtime is wired.');
    },
  });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (isDemoMode()) return markNotificationsRead();
      throw new Error('Notifications are demo-only until Realtime is wired.');
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useClearNotifications() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (isDemoMode()) return clearNotifications();
      throw new Error('Notifications are demo-only until Realtime is wired.');
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
