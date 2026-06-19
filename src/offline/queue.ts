// Offline write queue (Wave 5 — Phase 12).
//
// Crews work on poor-signal sites (SPEC Open Question #1). Reads already work
// offline because demo data lives in localStorage and, in production, React
// Query serves cached pages. WRITES are the gap: a mark-done / clock in-out /
// photo performed while offline must not be lost.
//
// This module is a small, durable, framework-free queue:
//   - enqueue(op)  records a pending write to localStorage immediately.
//   - flush()      applies every queued op (in order) when back online, then
//                  clears them. Called on the `online` event and on startup.
//   - subscribe()  lets the UI show a live "N changes pending sync" count.
//
// Offline writes are applied OPTIMISTICALLY to the local store the moment the
// crew taps (so the run view reflects them and they're durable in localStorage),
// AND recorded here so the change can be SYNCED to the real backend on reconnect.
//
// In DEMO mode there is no remote backend, so flush is a no-op confirmation: the
// op was already applied locally, we just clear it from the pending queue (which
// drives the "N changes pending sync" badge down to zero). The op shape and the
// flush seam are deliberately backend-shaped — see TODO(real backend) in
// applyOp() for exactly where each op would POST to a Supabase RPC / Storage.

import { isDemoMode } from '../lib/demoMode';

// --- Op model ---------------------------------------------------------------

export type QueuedOp =
  | { kind: 'mark-visit'; visitId: string; status: 'planned' | 'done' | 'skipped'; note?: string }
  | { kind: 'clock'; visitId: string; action: 'in' | 'out' }
  | { kind: 'add-photo'; visitId: string; photoKind: 'before' | 'after'; dataUrl: string }
  | { kind: 'delete-photo'; visitId: string; photoId: string };

export interface QueuedEntry {
  id: string;
  op: QueuedOp;
  /** When the crew performed the action (queued offline). */
  queuedAt: string;
  /** Bumped each failed flush attempt; lets us avoid hot-looping a bad op. */
  attempts: number;
}

const STORAGE_KEY = 'crewrun.offline.queue.v1';

// --- Durable storage --------------------------------------------------------

function load(): QueuedEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedEntry[]) : [];
  } catch {
    return [];
  }
}

function save(entries: QueuedEntry[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    /* storage full / unavailable — keep the in-memory copy */
  }
}

let queue: QueuedEntry[] = load();

// --- Subscribers (drive the pending-sync indicator) -------------------------

type Listener = (count: number) => void;
const listeners = new Set<Listener>();

function emit(): void {
  for (const l of [...listeners]) {
    try {
      l(queue.length);
    } catch {
      /* a broken subscriber must not block the others */
    }
  }
}

/** Subscribe to the pending-op count. Fires immediately with the current count. */
export function subscribePending(listener: Listener): () => void {
  listeners.add(listener);
  listener(queue.length);
  return () => listeners.delete(listener);
}

export function pendingCount(): number {
  return queue.length;
}

// --- Enqueue ----------------------------------------------------------------

function uid(): string {
  return 'q-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

/** Record a write to the durable queue. Returns the entry id. */
export function enqueue(op: QueuedOp): string {
  const entry: QueuedEntry = {
    id: uid(),
    op,
    queuedAt: new Date().toISOString(),
    attempts: 0,
  };
  queue = [...queue, entry];
  save(queue);
  emit();
  return entry.id;
}

// --- Apply / flush ----------------------------------------------------------

/**
 * Sync a single queued op to the real backend on reconnect.
 *
 * The op was already applied OPTIMISTICALLY to the local store when the crew
 * tapped offline (see the offline branch in the api/* mutation hooks). So:
 *
 * DEMO: no remote to write to — resolve immediately. The pending entry is then
 * cleared by flush(), dropping the "pending sync" badge to zero.
 *
 * TODO(real backend): replace the resolve below with the production write that
 * reconciles the local optimistic change to Supabase — e.g.
 *   mark-visit   → supabase.rpc('mark_visit',  { p_visit_id, p_status, p_note })
 *   clock        → supabase.rpc('clock_visit', { p_visit_id, p_action })
 *   add-photo    → supabase.storage.from('visit-photos').upload(path, blob)
 *                  then an insert RPC for the visit_photos row
 *   delete-photo → supabase.storage.from('visit-photos').remove([path])
 *                  then a delete RPC for the row
 * Each must throw on failure so flush() keeps the op queued and retries on the
 * next `online` event (ordering + at-least-once delivery preserved).
 */
async function applyOp(_op: QueuedOp): Promise<void> {
  if (isDemoMode()) return;
  // TODO(real backend): perform the Supabase write for `_op` here. Until wired,
  // throw so non-demo ops stay queued rather than being silently dropped.
  throw new Error('Offline sync not wired for real backend yet.');
}

let flushing = false;

/**
 * Flush the queue in FIFO order. Stops at the first op that fails (e.g. lost
 * connection mid-flush) so ordering is preserved and nothing is dropped.
 * Returns the number of ops successfully synced. Safe to call repeatedly.
 */
export async function flush(): Promise<number> {
  if (flushing) return 0;
  if (queue.length === 0) return 0;
  // In production, only flush when actually online; demo can always "sync".
  if (!isDemoMode() && typeof navigator !== 'undefined' && !navigator.onLine) return 0;

  flushing = true;
  let synced = 0;
  try {
    while (queue.length > 0) {
      const entry = queue[0];
      try {
        await applyOp(entry.op);
        queue = queue.slice(1);
        save(queue);
        emit();
        synced += 1;
      } catch {
        // Leave this op (and the rest) queued; bump attempts and bail so we
        // retry on the next online event rather than hot-looping.
        entry.attempts += 1;
        save(queue);
        break;
      }
    }
  } finally {
    flushing = false;
  }
  return synced;
}

/**
 * Wire the queue to the browser's connectivity events. Call once at startup.
 * Flushes immediately if we're already online with pending work.
 */
export function initOfflineSync(): void {
  if (typeof window === 'undefined') return;
  const onOnline = () => void flush();
  window.addEventListener('online', onOnline);
  // Best-effort flush on load (covers ops queued in a previous session).
  if (typeof navigator === 'undefined' || navigator.onLine) void flush();
}

/** True when the browser reports no connectivity. */
export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}
