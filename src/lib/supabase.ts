import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  // Don't throw — the app must still compile/run with placeholder env so the
  // login screen can render. Auth calls will fail clearly until real creds exist.
  // eslint-disable-next-line no-console
  console.warn(
    '[CrewRun] Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. ' +
      'Copy .env.example to .env.local and add your Supabase credentials.',
  );
}

/** Singleton Supabase client for the whole app. */
export const supabase = createClient(
  url || 'http://localhost:54321',
  anonKey || 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);
