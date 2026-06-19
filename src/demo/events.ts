// Lightweight pub/sub over the demo store (Phase 10 — live status).
//
// When a crew marks a visit done (or any write that changes shared state), the
// demo api publishes an event here. Open admin views subscribe and invalidate
// their React Query caches so the Planner board flips live with no manual
// refresh — the demo stand-in for cross-device realtime.
//
// TODO(real backend): replace this in-process bus with a Supabase Realtime
// channel, e.g.
//   const channel = supabase
//     .channel('visits')
//     .on('postgres_changes',
//         { event: 'UPDATE', schema: 'public', table: 'visits' },
//         (payload) => qc.invalidateQueries({ queryKey: ['run'] }))
//     .subscribe();
// The subscriber shape (one callback per event) is intentionally identical so
// the wiring in StoreLive.tsx barely changes when the channel is added.

import type { AppNotification } from '../lib/types';

export type StoreEvent =
  | { type: 'visit-changed'; visitId: string }
  | { type: 'photos-changed'; visitId: string }
  | { type: 'notification'; notification: AppNotification };

type Listener = (event: StoreEvent) => void;

const listeners = new Set<Listener>();

/** Subscribe to store events. Returns an unsubscribe function. */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Publish an event to all subscribers (synchronous, best-effort). */
export function publish(event: StoreEvent): void {
  for (const l of [...listeners]) {
    try {
      l(event);
    } catch {
      /* a broken subscriber must not block the others */
    }
  }
}
