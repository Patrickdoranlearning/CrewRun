// On-site time tracking for a visit (Phase 8) — crew mobile.
//
// "Start job" stamps actual_start_at; "Finish job" stamps actual_end_at. While
// clocked in (started, not finished) a live elapsed timer ticks. Shows actual
// vs estimated once finished.

import { useEffect, useState } from 'react';
import type { VisitWithSite } from '../../lib/types';
import { useClockVisit } from '../../api/visits';
import { Button } from '../../components/ui';
import { clockTime, fmtElapsed, fmtMins, minutesBetween } from '../../lib/dates';
import styles from './TimeTracker.module.css';

export function TimeTracker({ visit }: { visit: VisitWithSite }) {
  const clock = useClockVisit();
  const started = !!visit.actual_start_at;
  const finished = !!visit.actual_end_at;
  const running = started && !finished;

  // Live ticking clock while on site.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const elapsedMs = running ? Date.now() - new Date(visit.actual_start_at as string).getTime() : 0;
  const actualMins =
    started && finished
      ? minutesBetween(visit.actual_start_at as string, visit.actual_end_at as string)
      : null;
  const est = visit.est_duration_mins;
  const delta = actualMins != null ? actualMins - est : null;

  return (
    <div className={styles.wrap}>
      <div className={styles.title}>On-site time</div>

      <div className={styles.grid}>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Estimated</span>
          <span className={styles.statValue}>{fmtMins(est)}</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Started</span>
          <span className={styles.statValue}>
            {started ? clockTime(visit.actual_start_at as string) : '—'}
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Finished</span>
          <span className={styles.statValue}>
            {finished ? clockTime(visit.actual_end_at as string) : '—'}
          </span>
        </div>
      </div>

      {running && (
        <div className={styles.live} role="timer" aria-live="off">
          <span className={styles.liveDot} aria-hidden />
          <span className={styles.liveLabel}>On site</span>
          <span className={styles.liveClock}>{fmtElapsed(elapsedMs)}</span>
        </div>
      )}

      {actualMins != null && (
        <div className={styles.result}>
          <span className={styles.resultActual}>Actual {fmtMins(actualMins)}</span>
          {delta != null && delta !== 0 && (
            <span className={delta > 0 ? styles.over : styles.under}>
              {delta > 0 ? `+${fmtMins(delta)} over` : `${fmtMins(-delta)} under`} estimate
            </span>
          )}
          {delta === 0 && <span className={styles.under}>bang on estimate</span>}
        </div>
      )}

      <div className={styles.actions}>
        {!started && (
          <Button
            disabled={clock.isPending}
            onClick={() => clock.mutate({ visitId: visit.id, action: 'in' })}
          >
            ▶ Start job
          </Button>
        )}
        {running && (
          <Button
            disabled={clock.isPending}
            onClick={() => clock.mutate({ visitId: visit.id, action: 'out' })}
          >
            ■ Finish job
          </Button>
        )}
        {finished && <span className={styles.doneNote}>Time logged.</span>}
      </div>
    </div>
  );
}
