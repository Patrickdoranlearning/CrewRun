import type { ReactNode } from 'react';
import styles from './Badge.module.css';

type Tone = 'neutral' | 'green' | 'amber' | 'red' | 'blue';

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}

/** Small colour chip (crew colours). */
export function Dot({ colour }: { colour: string | null }) {
  return <span className={styles.dot} style={{ background: colour ?? 'var(--muted)' }} />;
}
