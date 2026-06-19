import { Suspense, lazy } from 'react';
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

// Report + history pages pull the PDF renderer lazily — keep them out of the
// initial chunk.
const JobReport = lazy(() =>
  import('./features/run/JobReport').then((m) => ({ default: m.JobReport })),
);
const SiteHistory = lazy(() =>
  import('./features/admin/SiteHistory').then((m) => ({ default: m.SiteHistory })),
);
const VisitReportPage = lazy(() =>
  import('./features/admin/VisitReportPage').then((m) => ({ default: m.VisitReportPage })),
);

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
          <Route
            path="sites/:siteId/history"
            element={
              <Suspense fallback={<div className="centered-message">Loading…</div>}>
                <SiteHistory />
              </Suspense>
            }
          />
          <Route path="crews" element={<Crews />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="invoices" element={<Invoices />} />
          <Route
            path="visit/:visitId/report"
            element={
              <Suspense fallback={<div className="centered-message">Loading…</div>}>
                <VisitReportPage />
              </Suspense>
            }
          />
        </Route>

        {/* Crew area — mobile shell */}
        <Route path="/run" element={<CrewLayout />}>
          <Route index element={<TodayRun />} />
          <Route path="job/:visitId" element={<JobDetail />} />
          <Route
            path="job/:visitId/report"
            element={
              <Suspense fallback={<div className="centered-message">Loading…</div>}>
                <JobReport />
              </Suspense>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
