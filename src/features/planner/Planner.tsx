import { useEffect, useState } from 'react';
import { useCrews } from '../../api/crews';
import { useSites } from '../../api/sites';
import { usePlanVisit, useRun } from '../../api/visits';
import type { PlanVisitResult } from '../../lib/types';
import { Button } from '../../components/ui/Button';
import styles from './Planner.module.css';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function Planner() {
  const crews = useCrews();
  const sites = useSites();

  const [crewId, setCrewId] = useState<string>('');
  const [siteId, setSiteId] = useState<string>('');
  const [date, setDate] = useState<string>(today());
  const [duration, setDuration] = useState<number>(60);
  const [notice, setNotice] = useState<PlanVisitResult | null>(null);

  const run = useRun(crewId || null, date);
  const planVisit = usePlanVisit();

  // Default selections once data loads.
  useEffect(() => {
    if (!crewId && crews.data && crews.data.length > 0) setCrewId(crews.data[0].id);
  }, [crews.data, crewId]);
  useEffect(() => {
    if (!siteId && sites.data && sites.data.length > 0) setSiteId(sites.data[0].id);
  }, [sites.data, siteId]);

  async function submit(override: boolean) {
    if (!crewId || !siteId) return;
    setNotice(null);
    const result = await planVisit.mutateAsync({
      siteId,
      crewId,
      date,
      durationMins: duration,
      override,
    });
    setNotice(result);
  }

  const isBlock = notice && !notice.ok && 'block' in notice;
  const isWarn = notice && !notice.ok && 'warn' in notice;

  return (
    <div>
      <header className={styles.head}>
        <h1>Planner</h1>
        <p className={styles.lede}>Plan a visit and check for conflicts before it hits the board.</p>
      </header>

      <section className={styles.panel}>
        <div className={styles.row}>
          <label className={styles.field}>
            Crew
            <select value={crewId} onChange={(e) => setCrewId(e.target.value)}>
              {crews.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field}>
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>

          <label className={styles.field}>
            Site
            <select value={siteId} onChange={(e) => setSiteId(e.target.value)}>
              {sites.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.field}>
            Duration (mins)
            <input
              type="number"
              min={5}
              step={5}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
            />
          </label>

          <div className={styles.action}>
            <Button
              onClick={() => void submit(false)}
              disabled={planVisit.isPending || !crewId || !siteId}
            >
              {planVisit.isPending ? 'Checking…' : 'Plan visit'}
            </Button>
          </div>
        </div>

        {isBlock && notice && !notice.ok && (
          <div className={`${styles.notice} ${styles.block}`}>
            <strong>Blocked.</strong> {notice.message}
          </div>
        )}

        {isWarn && notice && !notice.ok && (
          <div className={`${styles.notice} ${styles.warn}`}>
            <strong>Heads up.</strong> {notice.message}
            <div className={styles.warnActions}>
              <Button variant="secondary" onClick={() => void submit(true)}>
                Override &amp; plan anyway
              </Button>
            </div>
          </div>
        )}

        {notice && notice.ok && (
          <div className={`${styles.notice} ${styles.ok}`}>Visit added to the run.</div>
        )}

        {planVisit.isError && (
          <div className={`${styles.notice} ${styles.block}`}>
            {(planVisit.error as Error).message}
          </div>
        )}
      </section>

      <section className={styles.panel}>
        <h2 className={styles.runTitle}>Run for this crew / day</h2>
        {run.isLoading && <p className={styles.muted}>Loading…</p>}
        {run.data && run.data.length === 0 && (
          <p className={styles.muted}>No visits planned yet.</p>
        )}
        <ol className={styles.run}>
          {run.data?.map((v) => (
            <li key={v.id} className={styles.stop}>
              <span className={styles.seq}>{v.sequence}</span>
              <span className={styles.stopName}>{v.site?.name ?? v.site_id}</span>
              <span className={styles.stopMeta}>
                {v.est_duration_mins} min · {v.status}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
