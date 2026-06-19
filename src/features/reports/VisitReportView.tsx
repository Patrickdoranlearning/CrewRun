// Completion report — branded preview with Print / Download PDF / Send (Phase 9).
//
// Reused by the crew route (/run/job/:visitId/report) and the admin site-history
// link. "Send report" is demo-only: it shows the assembled report and a clear
// "Would email to <customer.email>" confirmation, then marks the report sent.
// NO real send — Resend needs a key. Browser Print (Ctrl/Cmd+P) → PDF works too.

import { useState } from 'react';
import type { ReactNode } from 'react';
import { useVisitReport, useSendReport } from '../../api/reports';
import { Badge, Button, EmptyState, Notice } from '../../components/ui';
import { downloadReportPdf } from '../../lib/reportPdf';
import { clockTime, fmtMins, longDate, minutesBetween } from '../../lib/dates';
import { eur } from '../../lib/money';
import styles from './VisitReportView.module.css';

export function VisitReportView({
  visitId,
  back,
}: {
  visitId: string;
  /** Optional back link (crew vs admin context). */
  back?: ReactNode;
}) {
  const reportQ = useVisitReport(visitId);
  const send = useSendReport();
  const [downloading, setDownloading] = useState(false);

  const report = reportQ.data;

  if (reportQ.isLoading) return <p className={styles.muted}>Loading report…</p>;
  if (!report) {
    return (
      <div>
        {back}
        <EmptyState title="No report" message="This visit could not be found." />
      </div>
    );
  }

  const { visit, crewName, customerName, customerEmail, photos, sentAt } = report;
  const site = visit.site;
  const before = photos.filter((p) => p.kind === 'before');
  const after = photos.filter((p) => p.kind === 'after');
  const actualMins =
    visit.actual_start_at && visit.actual_end_at
      ? minutesBetween(visit.actual_start_at, visit.actual_end_at)
      : null;

  async function onDownload() {
    setDownloading(true);
    try {
      await downloadReportPdf(report!);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div>
      <div className={styles.noPrint}>{back}</div>

      <div className={styles.noPrint}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarTitle}>Completion report</div>
        <div className={styles.toolbarActions}>
          <Button variant="secondary" onClick={() => window.print()}>
            Print
          </Button>
          <Button variant="secondary" disabled={downloading} onClick={onDownload}>
            {downloading ? 'Preparing…' : 'Download PDF'}
          </Button>
          <Button
            disabled={send.isPending || !customerEmail}
            onClick={() => send.mutate({ visitId })}
            title={customerEmail ? `Email to ${customerEmail}` : 'No customer email on file'}
          >
            {send.isPending ? 'Sending…' : 'Send report'}
          </Button>
        </div>
      </div>

      {send.isSuccess && (
        <Notice tone="ok" title="Report sent (demo).">
          Would email this report to <strong>{customerEmail}</strong>. No real email is sent
          in demo mode — wire Resend to go live.
        </Notice>
      )}
      {sentAt && !send.isSuccess && (
        <Notice tone="info">
          Previously sent {longDate(sentAt.slice(0, 10))} at {clockTime(sentAt)}.
        </Notice>
      )}
      {!customerEmail && (
        <Notice tone="warn">
          No email on file for this customer — add one to enable sending.
        </Notice>
      )}
      </div>

      {/* --- Printable / branded report sheet --- */}
      <article className={styles.sheet}>
        <header className={styles.sheetHead}>
          <div>
            <div className={styles.brand}>Curtin Edge Lawns</div>
            <div className={styles.tagline}>Grounds maintenance · Co. Kildare</div>
          </div>
          <div className={styles.sheetMeta}>
            <div>accounts@curtinedgelawns.ie</div>
            <div>045 123 456</div>
          </div>
        </header>

        <h1 className={styles.sheetTitle}>Completion report</h1>

        <dl className={styles.details}>
          <Row label="Site" value={site?.name ?? '—'} />
          <Row label="Customer" value={customerName ?? '—'} />
          {site?.address && <Row label="Address" value={site.address} />}
          <Row label="Date" value={longDate(visit.date)} />
          <Row label="Crew" value={crewName ?? '—'} />
          <Row
            label="Time on site"
            value={
              visit.actual_start_at && visit.actual_end_at ? (
                <>
                  {clockTime(visit.actual_start_at)} – {clockTime(visit.actual_end_at)}{' '}
                  <strong>({actualMins != null ? fmtMins(actualMins) : '—'})</strong>{' '}
                  <span className={styles.estNote}>
                    · est. {fmtMins(visit.est_duration_mins)}
                  </span>
                </>
              ) : (
                <span className={styles.muted}>
                  Not clocked — estimated {fmtMins(visit.est_duration_mins)}
                </span>
              )
            }
          />
          {visit.charge_amount > 0 && <Row label="Charge" value={eur(visit.charge_amount)} />}
          <Row
            label="Status"
            value={
              <Badge tone={visit.status === 'done' ? 'green' : 'neutral'}>{visit.status}</Badge>
            }
          />
        </dl>

        {visit.notes && (
          <section className={styles.notes}>
            <div className={styles.sectionLabel}>Notes</div>
            <p>{visit.notes}</p>
          </section>
        )}

        <section className={styles.photos}>
          <div className={styles.sectionLabel}>Before / after</div>
          {photos.length === 0 ? (
            <p className={styles.muted}>No photos attached.</p>
          ) : (
            <div className={styles.photoCols}>
              <PhotoBlock label="Before" list={before} />
              <PhotoBlock label="After" list={after} />
            </div>
          )}
        </section>

        <footer className={styles.sheetFoot}>
          Thank you for your business. Generated by CrewRun.
        </footer>
      </article>
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={styles.row}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function PhotoBlock({
  label,
  list,
}: {
  label: string;
  list: { id: string; data_url: string; kind: string }[];
}) {
  return (
    <div className={styles.photoCol}>
      <div className={styles.photoColLabel}>{label}</div>
      {list.length === 0 ? (
        <div className={styles.photoEmpty}>None</div>
      ) : (
        <div className={styles.photoGrid}>
          {list.map((p) => (
            <img key={p.id} src={p.data_url} alt={`${label} photo`} />
          ))}
        </div>
      )}
    </div>
  );
}
