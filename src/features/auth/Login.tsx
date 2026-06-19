import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { isDemoMode } from '../../lib/demoMode';
import { useAuth } from '../../auth/useAuth';
import { Button } from '../../components/ui/Button';
import styles from './Login.module.css';

export function Login() {
  const { session, profile, loading, signInAsDemoRole } = useAuth();
  const demo = isDemoMode();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already signed in → bounce to role home.
  if (!loading && session && profile) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/run'} replace />;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSubmitting(false);
    if (signInError) {
      setError(signInError.message);
    }
    // On success, AuthProvider picks up the session and the guard redirects.
  }

  if (demo) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.brand}>CrewRun</div>
          <p className={styles.sub}>Demo mode — pick a role to explore. No password needed.</p>

          <Button onClick={() => signInAsDemoRole('admin')}>
            Sign in as Boss (admin)
          </Button>
          <Button variant="secondary" onClick={() => signInAsDemoRole('crew')}>
            Sign in as Crew
          </Button>

          <p className={styles.demoNote}>
            Data is stored locally in your browser — nothing is sent to a server.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <form className={styles.card} onSubmit={onSubmit}>
        <div className={styles.brand}>CrewRun</div>
        <p className={styles.sub}>Sign in to plan and run your day.</p>

        <label className={styles.label}>
          Email
          <input
            className={styles.input}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <label className={styles.label}>
          Password
          <input
            className={styles.input}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {error && <div className={styles.error}>{error}</div>}

        <Button type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </div>
  );
}
