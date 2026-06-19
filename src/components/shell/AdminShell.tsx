import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { Button } from '../ui/Button';
import { AdminLive } from '../live/AdminLive';
import styles from './AdminShell.module.css';

const NAV = [
  { to: '/admin', label: 'Planner', end: true },
  { to: '/admin/customers', label: 'Customers', end: false },
  { to: '/admin/sites', label: 'Sites', end: false },
  { to: '/admin/crews', label: 'Crews', end: false },
  { to: '/admin/analytics', label: 'Analytics', end: false },
  { to: '/admin/invoices', label: 'Invoices', end: false },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth();

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>CrewRun</div>
        <nav className={styles.nav}>
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                isActive ? `${styles.link} ${styles.active}` : styles.link
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.footer}>
          <div className={styles.who}>{profile?.email ?? 'admin'}</div>
          <Button variant="secondary" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </aside>
      <main className={styles.main}>
        <div className={styles.topbar}>
          <AdminLive />
        </div>
        {children}
      </main>
    </div>
  );
}
