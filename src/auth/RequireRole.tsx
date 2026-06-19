import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './useAuth';
import type { Role } from '../lib/types';

/** Route guard: requires a logged-in user, optionally with a specific role. */
export function RequireRole({
  role,
  children,
}: {
  role?: Role;
  children: ReactNode;
}) {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return <div className="centered-message">Loading…</div>;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  // Logged in but profile not yet provisioned with a role.
  if (!profile) {
    return (
      <div className="centered-message">
        Your account has no profile yet. Ask an admin to finish setup.
      </div>
    );
  }

  if (role && profile.role !== role) {
    // Send users to their own home rather than a dead end.
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/run'} replace />;
  }

  return <>{children}</>;
}
