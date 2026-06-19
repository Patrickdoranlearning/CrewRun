import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/useAuth';
import { RequireRole } from './auth/RequireRole';
import { AdminShell } from './components/shell/AdminShell';
import { CrewShell } from './components/shell/CrewShell';
import { DemoBanner } from './demo/DemoBanner';
import { Login } from './features/auth/Login';
import { Planner } from './features/planner/Planner';
import { Customers } from './features/admin/Customers';
import { CustomerDetail } from './features/admin/CustomerDetail';
import { Sites } from './features/admin/Sites';
import { Crews } from './features/admin/Crews';
import { Analytics } from './features/admin/Analytics';
import { Invoices } from './features/admin/Invoices';
import { TodayRun } from './features/run/TodayRun';
import { JobDetail } from './features/run/JobDetail';

/** Sends a logged-in user to their role home; otherwise to login. */
function RootRedirect() {
  const { session, profile, loading } = useAuth();
  if (loading) return <div className="centered-message">Loading…</div>;
  if (!session || !profile) return <Navigate to="/login" replace />;
  return <Navigate to={profile.role === 'admin' ? '/admin' : '/run'} replace />;
}

/** Admin layout route — keeps the charcoal shell mounted across admin pages. */
function AdminLayout() {
  return (
    <RequireRole role="admin">
      <AdminShell>
        <Outlet />
      </AdminShell>
    </RequireRole>
  );
}

/** Crew layout route — keeps the mobile bottom-tab shell mounted. */
function CrewLayout() {
  return (
    <RequireRole role="crew">
      <CrewShell>
        <Outlet />
      </CrewShell>
    </RequireRole>
  );
}

export default function App() {
  return (
    <>
      <DemoBanner />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<Login />} />

        {/* Admin area — desktop shell */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Planner />} />
          <Route path="customers" element={<Customers />} />
          <Route path="customers/:customerId" element={<CustomerDetail />} />
          <Route path="sites" element={<Sites />} />
          <Route path="crews" element={<Crews />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="invoices" element={<Invoices />} />
        </Route>

        {/* Crew area — mobile shell */}
        <Route path="/run" element={<CrewLayout />}>
          <Route index element={<TodayRun />} />
          <Route path="job/:visitId" element={<JobDetail />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
