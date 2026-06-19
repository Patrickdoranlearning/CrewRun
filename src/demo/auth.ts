// Fake auth for demo mode — no Supabase, no passwords. Stores a chosen role in
// localStorage so a refresh keeps you signed in, and exposes the matching demo
// profile (with crew_id) the role/viewport split needs.

import type { Profile, Role } from '../lib/types';

const KEY = 'crewrun.demo.role';

const ADMIN_PROFILE: Profile = {
  id: 'demo-admin',
  name: 'Demo Boss',
  email: 'boss@demo.crewrun',
  role: 'admin',
  crew_id: null,
  created_at: '2026-01-01T09:00:00.000Z',
};

const CREW_PROFILE: Profile = {
  id: 'demo-crew',
  name: 'Demo Crew',
  email: 'crew@demo.crewrun',
  role: 'crew',
  crew_id: 'crew-a', // matches the seeded Crew A in demo/store.ts
  created_at: '2026-01-01T09:00:00.000Z',
};

export function getDemoProfile(): Profile | null {
  if (typeof localStorage === 'undefined') return null;
  const role = localStorage.getItem(KEY) as Role | null;
  if (role === 'admin') return ADMIN_PROFILE;
  if (role === 'crew') return CREW_PROFILE;
  return null;
}

export function signInDemo(role: Role): Profile {
  if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, role);
  return role === 'admin' ? ADMIN_PROFILE : CREW_PROFILE;
}

export function signOutDemo(): void {
  if (typeof localStorage !== 'undefined') localStorage.removeItem(KEY);
}
