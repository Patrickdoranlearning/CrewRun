import { useAuth } from '../../auth/useAuth';
import { useMarkVisit, useRun } from '../../api/visits';
import { Button } from '../../components/ui/Button';
import styles from './TodayRun.module.css';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function TodayRun() {
  const { profile } = useAuth();
  const date = today();
  const crewId = profile?.crew_id ?? null;

  const run = useRun(crewId, date);
  const markVisit = useMarkVisit();

  if (!crewId) {
    return (
      <div className={styles.empty}>
        Your account isn’t assigned to a crew yet. Ask an admin to set your crew.
      </div>
    );
  }

  return (
    <div>
      <header className={styles.head}>
        <h1>Today’s run</h1>
        <p className={styles.date}>{date}</p>
      </header>

      {run.isLoading && <p className={styles.muted}>Loading…</p>}
      {run.isError && <p className={styles.muted}>Couldn’t load your run.</p>}
      {run.data && run.data.length === 0 && (
        <div className={styles.empty}>Nothing planned for today. Enjoy the quiet.</div>
      )}

      <ol className={styles.list}>
        {run.data?.map((v) => {
          const done = v.status === 'done';
          return (
            <li key={v.id} className={`${styles.stop} ${done ? styles.stopDone : ''}`}>
              <div className={styles.stopTop}>
                <span className={styles.seq}>{v.sequence}</span>
                <div className={styles.info}>
                  <div className={styles.name}>{v.site?.name ?? 'Site'}</div>
                  {v.site?.address && <div className={styles.addr}>{v.site.address}</div>}
                </div>
                <span className={`${styles.badge} ${done ? styles.badgeDone : ''}`}>
                  {v.status}
                </span>
              </div>
              <div className={styles.stopActions}>
                <Button
                  variant={done ? 'secondary' : 'primary'}
                  disabled={markVisit.isPending}
                  onClick={() =>
                    markVisit.mutate({
                      visitId: v.id,
                      status: done ? 'planned' : 'done',
                      crewId: crewId,
                      date,
                    })
                  }
                >
                  {done ? 'Undo' : 'Mark done'}
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
