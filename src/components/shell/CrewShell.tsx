import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { useInstallPrompt } from '../../offline/useInstallPrompt';
import { OfflineBar } from './OfflineBar';
import styles from './CrewShell.module.css';

export function CrewShell({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const { canInstall, promptInstall } = useInstallPrompt();

  return (
    <div className={styles.layout}>
      <header className={styles.topbar}>
        <span className={styles.brand}>CrewRun</span>
        <div className={styles.actions}>
          {canInstall && (
            <button
              className={styles.install}
              onClick={() => void promptInstall()}
              title="Install CrewRun on this device"
            >
              ⤓ Install app
            </button>
          )}
          <button className={styles.signout} onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </header>

      {/* Connectivity + pending-sync banner (offline run support). */}
      <OfflineBar />

      <main className={styles.main}>{children}</main>

      <nav className={styles.tabs}>
        <NavLink
          to="/run"
          end
          className={({ isActive }) =>
            isActive ? `${styles.tab} ${styles.active}` : styles.tab
          }
        >
          Today
        </NavLink>
      </nav>
    </div>
  );
}
