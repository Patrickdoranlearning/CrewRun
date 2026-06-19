import type { HTMLAttributes, ReactNode } from 'react';
import styles from './Card.module.css';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Adds default body padding. Turn off for full-bleed content. */
  padded?: boolean;
}

export function Card({ padded = true, className, ...rest }: CardProps) {
  const cls = [styles.card, padded ? styles.padded : '', className]
    .filter(Boolean)
    .join(' ');
  return <div className={cls} {...rest} />;
}

export function CardHeader({
  title,
  actions,
  subtitle,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className={styles.header}>
      <div className={styles.headerText}>
        <div className={styles.title}>{title}</div>
        {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
