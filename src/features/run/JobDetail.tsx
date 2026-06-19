import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMarkVisit, useVisit } from '../../api/visits';
import { Badge, Button, EmptyState, Notice, Textarea } from '../../components/ui';
import { fmtMins, longDate } from '../../lib/dates';
import { navigateUrl } from '../../lib/navigate';
import styles from './JobDetail.module.css';

const STATUS_TONE = {
  planned: 'neutral',
  done: 'green',
  skipped: 'amber',
} as const;

export function JobDetail() {
  const { visitId = '' } = useParams();
  const visitQ = useVisit(visitId);
  const mark = useMarkVisit();
  const [note, setNote] = useState('');

  const visit = visitQ.data;

  // Hydrate the note field once the visit loads.
  useEffect(() => {
    if (visit) setNote(visit.notes ?? '');
  }, [visit?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (visitQ.isLoading) return <p className={styles.muted}>Loading…</p>;
  if (!visit) {
    return (
      <div>
        <Link className={styles.back} to="/run">
          ‹ Back to run
        </Link>
        <EmptyState title="Job not found" message="It may have been removed from the board." />
      </div>
    );
  }

  const site = visit.site;
  const canNavigate = site?.lat != null && site?.lng != null;
  const done = visit.status === 'done';
  const skipped = visit.status === 'skipped';

  function setStatus(status: 'done' | 'skipped' | 'planned') {
    mark.mutate({ visitId: visit!.id, status, note });
  }

  return (
    <div>
      <Link className={styles.back} to="/run">
        ‹ Back to run
      </Link>

      <header className={styles.head}>
        <h1>{site?.name ?? 'Site'}</h1>
        <div className={styles.sub}>
          <Badge tone={STATUS_TONE[visit.status]}>{visit.status}</Badge>
          <span>{longDate(visit.date)}</span>
          <span>· {fmtMins(visit.est_duration_mins)}</span>
        </div>
      </header>

      <div className={styles.metaCard}>
        {site?.customer_name && (
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Customer</span>
            <span>{site.customer_name}</span>
          </div>
        )}
        {site?.address && (
          <div className={styles.metaRow}>
            <span className={styles.metaLabel}>Address</span>
            <span>{site.address}</span>
          </div>
        )}
        <div className={styles.metaRow}>
          <span className={styles.metaLabel}>Stop</span>
          <span>#{visit.sequence} in the run</span>
        </div>
      </div>

      {canNavigate ? (
        <a
          className={styles.navBtn}
          href={navigateUrl(site!.lat as number, site!.lng as number, site?.name ?? undefined)}
          target="_blank"
          rel="noreferrer"
        >
          🧭 Navigate
        </a>
      ) : (
        <Notice tone="info">No location set for this site yet.</Notice>
      )}

      {/* Wave 2: read-only zone map embeds here. */}
      <div className={styles.mapStub}>
        <div className={styles.mapStubIcon}>🗺️</div>
        <div className={styles.mapStubTitle}>Site zones</div>
        <div className={styles.mapStubText}>
          The read-only mow / no-go / feature map arrives in Wave 2.
        </div>
      </div>

      <div className={styles.noteBlock}>
        <label className={styles.noteLabel}>Notes</label>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Anything the office should know…"
        />
      </div>

      <div className={styles.actions}>
        <Button
          variant={done ? 'secondary' : 'primary'}
          disabled={mark.isPending}
          onClick={() => setStatus(done ? 'planned' : 'done')}
        >
          {done ? 'Undo done' : 'Mark done'}
        </Button>
        <Button
          variant="secondary"
          disabled={mark.isPending}
          onClick={() => setStatus(skipped ? 'planned' : 'skipped')}
        >
          {skipped ? 'Un-skip' : 'Mark skipped'}
        </Button>
      </div>

      {mark.isSuccess && <Notice tone="ok">Saved.</Notice>}
    </div>
  );
}
