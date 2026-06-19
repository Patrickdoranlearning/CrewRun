// Connectivity + pending-sync banner for the crew shell (Wave 5 — Phase 12).
//
// - Offline: a charcoal/amber banner so the crew knows they're working locally
//   and that their taps are safe (queued).
// - Back online with queued writes: a transient "syncing N change(s)" state,
//   then it clears as flush() drains the queue.
// The badge count comes straight from the durable offline queue.

import { flush } from '../../offline/queue';
import { useOnlineStatus, usePendingSync } from '../../offline/useOffline';
import styles from './OfflineBar.module.css';

export function OfflineBar() {
  const online = useOnlineStatus();
  const pending = usePendingSync();

  // Nothing to say: online and fully synced.
  if (online && pending === 0) return null;

  if (!online) {
    return (
      <div className={`${styles.bar} ${styles.offline}`} role="status">
        <span className={styles.dot} aria-hidden />
        <span className={styles.text}>
          Offline — working locally.
          {pending > 0 && (
            <strong className={styles.count}>
              {' '}
              {pending} change{pending === 1 ? '' : 's'} pending sync
            </strong>
          )}
        </span>
      </div>
    );
  }

  // Online but still draining the queue.
  return (
    <button
      type="button"
      className={`${styles.bar} ${styles.syncing}`}
      onClick={() => void flush()}
      title="Sync now"
    >
      <span className={styles.spinner} aria-hidden />
      <span className={styles.text}>
        Syncing {pending} change{pending === 1 ? '' : 's'}…
      </span>
    </button>
  );
}
