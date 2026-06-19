import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { useRun } from '../../api/visits';
import { Badge, EmptyState } from '../../components/ui';
import { addDays, fmtMins, longDate, today } from '../../lib/dates';
import styles from './TodayRun.module.css';

const STATUS_TONE = {
  planned: 'neutral',
  done: 'green',
  skipped: 'amber',
} as const;

export function TodayRun() {
  const { profile } = useAuth();
  const crewId = profile?.crew_id ?? null;
  const [date, setDate] = useState<string>(today());

  const run = useRun(crewId, date);
  const isToday = date === today();

  if (!crewId) {
    return (
      <div className={styles.padded}>
        <EmptyState
          title="No crew assigned"
          message="Your account isn’t linked to a crew yet. Ask an admin to set it up."
          icon="👷"
        />
      </div>
    );
  }

  const totalMins = (run.data ?? []).reduce((s, v) => s + v.est_duration_mins, 0);
  const doneCount = (run.data ?? []).filter((v) => v.status === 'done').length;

  return (
    <div>
      <header className={styles.head}>
        <h1>{isToday ? 'Today’s run' : 'Run'}</h1>
        <div className={styles.stepper}>
          <button
            className={styles.stepBtn}
            onClick={() => setDate(addDays(date, -1))}
            aria-label="Previous day"
          >
            ‹
          </button>
          <span className={styles.stepDate}>{longDate(date)}</span>
          <button
            className={styles.stepBtn}
            onClick={() => setDate(addDays(date, 1))}
            aria-label="Next day"
          >
            ›
          </button>
        </div>
        {!isToday && (
          <button className={styles.todayLink} onClick={() => setDate(today())}>
            Jump to today
          </button>
        )}
      </header>

      {run.data && run.data.length > 0 && (
        <div className={styles.summary}>
          {run.data.length} stop{run.data.length === 1 ? '' : 's'} · {fmtMins(totalMins)} ·{' '}
          {doneCount}/{run.data.length} done
        </div>
      )}

      {run.isLoading && <p className={styles.muted}>Loading…</p>}
      {run.isError && <p className={styles.muted}>Couldn’t load your run.</p>}

      {run.data && run.data.length === 0 && (
        <div className={styles.padded}>
          <EmptyState
            title="Nothing planned"
            message={isToday ? 'Enjoy the quiet — no stops today.' : 'No stops for this day.'}
            icon="☕"
          />
        </div>
      )}

      <ol className={styles.list}>
        {run.data?.map((v) => {
          const done = v.status === 'done';
          return (
            <li key={v.id}>
              <Link
                to={`/run/job/${v.id}`}
                className={`${styles.stop} ${done ? styles.stopDone : ''}`}
              >
                <span className={styles.seq}>{v.sequence}</span>
                <div className={styles.info}>
                  <div className={styles.name}>{v.site?.name ?? 'Site'}</div>
                  {v.site?.address && <div className={styles.addr}>{v.site.address}</div>}
                  <div className={styles.dur}>{fmtMins(v.est_duration_mins)}</div>
                </div>
                <Badge tone={STATUS_TONE[v.status]}>{v.status}</Badge>
                <span className={styles.chev} aria-hidden>
                  ›
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
