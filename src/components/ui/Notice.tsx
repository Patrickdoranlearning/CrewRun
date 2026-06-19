import type { ReactNode } from 'react';
import styles from './Notice.module.css';

type Tone = 'info' | 'ok' | 'warn' | 'block';

export function Notice({
  tone = 'info',
  title,
  children,
  actions,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className={`${styles.notice} ${styles[tone]}`} role="status">
      <div className={styles.body}>
        {title && <strong className={styles.title}>{title}</strong>}{' '}
        {children}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
