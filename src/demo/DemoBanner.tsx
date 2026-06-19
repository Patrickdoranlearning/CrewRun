import { isDemoMode } from '../lib/demoMode';
import { resetDemoData } from './store';
import { signOutDemo } from './auth';
import styles from './DemoBanner.module.css';

/**
 * Fixed banner shown only in demo mode. Makes it obvious there's no backend and
 * offers a one-click "Reset demo data" that wipes localStorage and reloads.
 */
export function DemoBanner() {
  if (!isDemoMode()) return null;

  function reset() {
    resetDemoData();
    // Keep the current signed-in role; just clear seeded/visit data.
    window.location.reload();
  }

  function resetAll() {
    resetDemoData();
    signOutDemo();
    window.location.href = '/login';
  }

  return (
    <>
      <div className={styles.banner} role="status">
        <span className={styles.label}>
          <span className={styles.dot} />
          DEMO MODE — no backend, data is local
        </span>
        <button className={styles.reset} onClick={reset} title="Wipe planned visits back to the seed">
          Reset demo data
        </button>
        <button className={styles.reset} onClick={resetAll} title="Reset data and sign out">
          Reset &amp; sign out
        </button>
      </div>
      <div className={styles.spacer} />
    </>
  );
}
