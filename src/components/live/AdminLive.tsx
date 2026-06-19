// Live status + in-app notifications for the admin shell (Phase 10).
//
// Subscribes to the demo event bus (events.ts). On any store change it
// invalidates the relevant React Query caches so open admin views (the Planner)
// update live with no manual refresh. On a completion notification it pops a
// toast and refreshes the notification feed that drives the bell.
//
// TODO(real backend): swap subscribe() for a Supabase Realtime channel
// (supabase.channel('visits').on('postgres_changes', …).subscribe()); the
// invalidation + toast logic below stays as-is.

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { subscribe } from '../../demo/events';
import type { StoreEvent } from '../../demo/events';
import type { AppNotification } from '../../lib/types';
import {
  useClearNotifications,
  useMarkNotificationsRead,
  useNotifications,
} from '../../api/notifications';
import { clockTime } from '../../lib/dates';
import styles from './AdminLive.module.css';

interface Toast {
  id: string;
  title: string;
  body: string;
}

/** Mount once in the admin shell. Renders the toast stack + notification bell. */
export function AdminLive() {
  const qc = useQueryClient();
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Wire the event bus → query invalidation + toasts.
  useEffect(() => {
    const off = subscribe((event: StoreEvent) => {
      if (event.type === 'visit-changed' || event.type === 'photos-changed') {
        void qc.invalidateQueries({ queryKey: ['run'] });
        void qc.invalidateQueries({ queryKey: ['visits-range'] });
        if (event.type === 'visit-changed') {
          void qc.invalidateQueries({ queryKey: ['visit', event.visitId] });
          void qc.invalidateQueries({ queryKey: ['analytics'] });
        }
      }
      if (event.type === 'notification') {
        void qc.invalidateQueries({ queryKey: ['notifications'] });
        const n: AppNotification = event.notification;
        const toast: Toast = { id: n.id, title: n.title, body: n.body };
        setToasts((t) => [...t, toast]);
        window.setTimeout(() => {
          setToasts((t) => t.filter((x) => x.id !== toast.id));
        }, 6000);
      }
    });
    return off;
  }, [qc]);

  function dismiss(id: string) {
    setToasts((t) => t.filter((x) => x.id !== id));
  }

  return (
    <>
      <NotificationBell />
      <div className={styles.toastStack} aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <button
            key={t.id}
            type="button"
            className={styles.toast}
            onClick={() => dismiss(t.id)}
            title="Dismiss"
          >
            <span className={styles.toastDot} aria-hidden />
            <span className={styles.toastText}>
              <strong>{t.title}</strong>
              <span>{t.body}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

/** Bell + dropdown feed of recent crew completions. */
function NotificationBell() {
  const feed = useNotifications();
  const markRead = useMarkNotificationsRead();
  const clear = useClearNotifications();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const items = feed.data ?? [];
  const unread = items.filter((n) => !n.read).length;

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) markRead.mutate();
  }

  return (
    <div className={styles.bellWrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.bellBtn}
        onClick={toggle}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
      >
        <span className={styles.bellIcon} aria-hidden>
          🔔
        </span>
        {unread > 0 && <span className={styles.badge}>{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className={styles.panel} role="menu">
          <div className={styles.panelHead}>
            <span>Notifications</span>
            {items.length > 0 && (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => clear.mutate()}
              >
                Clear all
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <div className={styles.empty}>No notifications yet.</div>
          ) : (
            <ul className={styles.list}>
              {items.map((n) => (
                <li key={n.id} className={styles.item}>
                  <span className={styles.itemDot} aria-hidden />
                  <div className={styles.itemBody}>
                    <div className={styles.itemTitle}>{n.body}</div>
                    <div className={styles.itemTime}>{clockTime(n.created_at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
