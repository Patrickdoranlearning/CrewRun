// Site history (Phase 9): past visits for a site with status, time on site,
// charge, photos, and a link to each visit's completion report.

import { Link, useParams } from 'react-router-dom';
import { useSites } from '../../api/sites';
import { useSiteHistory } from '../../api/history';
import { Badge, EmptyState } from '../../components/ui';
import { clockTime, fmtMins, longDate } from '../../lib/dates';
import { eur } from '../../lib/money';
import styles from './SiteHistory.module.css';

const STATUS_TONE = {
  planned: 'neutral',
  done: 'green',
  skipped: 'amber',
} as const;

export function SiteHistory() {
  const { siteId = '' } = useParams();
  const sites = useSites();
  const historyQ = useSiteHistory(siteId);

  const site = sites.data?.find((s) => s.id === siteId);
  const rows = historyQ.data ?? [];
  const completed = rows.filter((r) => r.visit.status === 'done').length;

  return (
    <div className={styles.page}>
      <p className={styles.crumbs}>
        <Link to="/admin/sites">‹ Sites</Link>
      </p>
      <header className={styles.head}>
        <div>
          <h1>{site?.name ?? 'Site'} — history</h1>
          <p className={styles.lede}>
            {rows.length} visit{rows.length === 1 ? '' : 's'} · {completed} completed
          </p>
        </div>
      </header>

      {historyQ.isLoading && <p className={styles.muted}>Loading…</p>}

      {!historyQ.isLoading && rows.length === 0 && (
        <EmptyState title="No visits yet" message="This site has no visits on record." />
      )}

      {rows.length > 0 && (
        <div className={styles.table}>
          <div className={`${styles.row} ${styles.headerRow}`}>
            <span>Date</span>
            <span>Crew</span>
            <span>Status</span>
            <span>Time on site</span>
            <span>Charge</span>
            <span>Photos</span>
            <span>Report</span>
          </div>
          {rows.map((r) => (
            <div key={r.visit.id} className={styles.row}>
              <span className={styles.date}>{longDate(r.visit.date)}</span>
              <span className={styles.muted}>{r.crewName ?? '—'}</span>
              <span>
                <Badge tone={STATUS_TONE[r.visit.status]}>{r.visit.status}</Badge>
              </span>
              <span className={styles.muted}>
                {r.actualMins != null
                  ? `${fmtMins(r.actualMins)}${
                      r.visit.actual_start_at
                        ? ` · ${clockTime(r.visit.actual_start_at)}`
                        : ''
                    }`
                  : '—'}
              </span>
              <span>{r.visit.charge_amount > 0 ? eur(r.visit.charge_amount) : '—'}</span>
              <span className={styles.muted}>{r.photoCount > 0 ? `📷 ${r.photoCount}` : '—'}</span>
              <span>
                <Link className={styles.reportLink} to={`/admin/visit/${r.visit.id}/report`}>
                  View{r.reportSent ? ' ✓' : ''}
                </Link>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
