import { createContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { isDemoMode } from '../lib/demoMode';
import { getDemoProfile, signInDemo, signOutDemo } from '../demo/auth';
import type { Profile, Role } from '../lib/types';

export interface AuthState {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  /** Demo-only one-click sign in. No-op when a real backend is configured. */
  signInAsDemoRole: (role: Role) => void;
}

export const AuthContext = createContext<AuthState | undefined>(undefined);

// A throwaway object that satisfies the truthiness checks the guards do on
// `session`. In demo mode we never touch real Supabase session fields.
const FAKE_SESSION = { access_token: 'demo', user: { id: 'demo' } } as unknown as Session;

async function loadProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, email, role, crew_id, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    // eslint-disable-next-line no-console
    console.error('[CrewRun] failed to load profile', error.message);
    return null;
  }
  return (data as Profile) ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const demo = isDemoMode();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  // --- Demo mode: hydrate from localStorage, no Supabase at all. ----------
  useEffect(() => {
    if (!demo) return;
    const p = getDemoProfile();
    setProfile(p);
    setSession(p ? FAKE_SESSION : null);
    setLoading(false);
  }, [demo]);

  // --- Real mode: original Supabase session/profile sync. -----------------
  useEffect(() => {
    if (demo) return;
    let active = true;

    async function syncProfile(next: Session | null) {
      if (next?.user) {
        const p = await loadProfile(next.user.id);
        if (active) setProfile(p);
      } else if (active) {
        setProfile(null);
      }
    }

    // Initial session.
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await syncProfile(data.session);
      if (active) setLoading(false);
    });

    // Subscribe to changes.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      void syncProfile(next);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [demo]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      profile,
      loading,
      signInAsDemoRole: (role: Role) => {
        if (!demo) return;
        const p = signInDemo(role);
        setProfile(p);
        setSession(FAKE_SESSION);
      },
      signOut: async () => {
        if (demo) {
          signOutDemo();
          setProfile(null);
          setSession(null);
          return;
        }
        await supabase.auth.signOut();
        setProfile(null);
      },
    }),
    [session, profile, loading, demo],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
