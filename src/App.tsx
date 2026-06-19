import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/useAuth';
import { RequireRole } from './auth/RequireRole';
import { AdminShell } from './components/shell/AdminShell';
import { CrewShell } from './components/shell/CrewShell';
import { DemoBanner } from './demo/DemoBanner';
import { Login } from './features/auth/Login';
import { Planner } from './features/planner/Planner';
import { TodayRun } from './features/run/TodayRun';

/** Sends a logged-in user to their role home; otherwise to login. */
function RootRedirect() {
  const { session, profile, loading } = useAuth();
  if (loading) return <div className="centered-message">Loading…</div>;
  if (!session || !profile) return <Navigate to="/login" replace />;
  return <Navigate to={profile.role === 'admin' ? '/admin' : '/run'} replace />;
}

export default function App() {
  return (
    <>
      <DemoBanner />
      <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<Login />} />

      {/* Admin area — desktop shell */}
      <Route
        path="/admin"
        element={
          <RequireRole role="admin">
            <AdminShell>
              <Planner />
            </AdminShell>
          </RequireRole>
        }
      />

      {/* Crew area — mobile shell */}
      <Route
        path="/run"
        element={
          <RequireRole role="crew">
            <CrewShell>
              <TodayRun />
            </CrewShell>
          </RequireRole>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
