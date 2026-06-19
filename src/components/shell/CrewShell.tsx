import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import styles from './CrewShell.module.css';

export function CrewShell({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();

  return (
    <div className={styles.layout}>
      <header className={styles.topbar}>
        <span className={styles.brand}>CrewRun</span>
        <button className={styles.signout} onClick={() => void signOut()}>
          Sign out
        </button>
      </header>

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
