// Demo mode detection.
//
// Demo mode is ON whenever there is no real Supabase env configured — i.e. the
// URL is missing, empty, or still the placeholder from .env.example. This lets
// the whole app be clicked through locally with no backend.
//
// When a real VITE_SUPABASE_URL is present, demo mode is OFF and every code
// path falls back to the existing Supabase behaviour, unchanged.

const PLACEHOLDER_URL = 'https://your-project-ref.supabase.co';

/** True when no real Supabase backend is configured. */
export function isDemoMode(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  if (!url) return true;
  if (url === PLACEHOLDER_URL) return true;
  return false;
}
