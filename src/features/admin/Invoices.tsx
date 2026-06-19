import { useMemo, useState } from 'react';
import { useCustomers } from '../../api/customers';
import {
  useDeleteInvoice,
  useInvoices,
  useSetInvoiceStatus,
} from '../../api/invoices';
import type { InvoiceStatus, InvoiceWithLines } from '../../lib/types';
import { Badge, Button, EmptyState, Notice } from '../../components/ui';
import { eur } from '../../lib/money';
import { longDate } from '../../lib/dates';
import { downloadInvoicePdf } from '../../lib/invoicePdf';
import { CreateInvoiceDialog } from './invoices/CreateInvoiceDialog';
import styles from './Invoices.module.css';

const STATUS_TONE: Record<InvoiceStatus, 'neutral' | 'blue' | 'green'> = {
  draft: 'neutral',
  sent: 'blue',
  paid: 'green',
};

type Filter = 'all' | 'unpaid' | 'paid';

export function Invoices() {
  const customers = useCustomers();
  const invoices = useInvoices();
  const setStatus = useSetInvoiceStatus();
  const del = useDeleteInvoice();

  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [pdfBusy, setPdfBusy] = useState<string | null>(null);

  const all = invoices.data ?? [];
  const outstanding = useMemo(
    () => all.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.total, 0),
    [all],
  );
  const paidTotal = useMemo(
    () => all.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total, 0),
    [all],
  );

  const shown = all.filter((i) =>
    filter === 'all' ? true : filter === 'paid' ? i.status === 'paid' : i.status !== 'paid',
  );

  async function download(inv: InvoiceWithLines) {
    setPdfBusy(inv.id);
    try {
      await downloadInvoicePdf(inv);
    } finally {
      setPdfBusy(null);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1>Invoices</h1>
          <p className={styles.lede}>Bill completed visits and track what’s outstanding.</p>
        </div>
        <Button
          onClick={() => setCreating(true)}
          disabled={(customers.data ?? []).length === 0}
        >
          + Create invoice
        </Button>
      </header>

      <div className={styles.summary}>
        <div className={styles.summaryItem}>
          <span className={styles.summaryVal}>{eur(outstanding)}</span>
          <span className={styles.summaryLabel}>Outstanding</span>
        </div>
        <div className={styles.summaryItem}>
          <span className={`${styles.summaryVal} ${styles.paid}`}>{eur(paidTotal)}</span>
          <span className={styles.summaryLabel}>Paid</span>
        </div>
        <div className={styles.filters}>
          {(['all', 'unpaid', 'paid'] as Filter[]).map((f) => (
            <button
              key={f}
              className={`${styles.filterBtn} ${filter === f ? styles.filterActive : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? 'All' : f === 'unpaid' ? 'Unpaid' : 'Paid'}
            </button>
          ))}
        </div>
      </div>

      {invoices.isLoading && <p className={styles.muted}>Loading…</p>}

      {!invoices.isLoading && all.length === 0 && (
        <EmptyState
          title="No invoices yet"
          message="Create an invoice from a customer’s completed visits."
          icon="🧾"
          action={<Button onClick={() => setCreating(true)}>+ Create invoice</Button>}
        />
      )}

      {!invoices.isLoading && all.length > 0 && shown.length === 0 && (
        <Notice tone="info">No {filter} invoices.</Notice>
      )}

      <div className={styles.list}>
        {shown.map((inv) => (
          <div key={inv.id} className={styles.row}>
            <div className={styles.rowMain}>
              <div className={styles.rowTitle}>
                {inv.customer_name ?? 'Customer'}{' '}
                <Badge tone={STATUS_TONE[inv.status]}>{inv.status}</Badge>
              </div>
              <div className={styles.rowMeta}>
                {longDate(inv.period_start)} – {longDate(inv.period_end)} ·{' '}
                {inv.lines.length} visit{inv.lines.length === 1 ? '' : 's'} · INV-
                {inv.id.slice(-6).toUpperCase()}
              </div>
            </div>
            <div className={styles.rowTotal}>{eur(inv.total)}</div>
            <div className={styles.rowActions}>
              <Button
                variant="secondary"
                onClick={() => void download(inv)}
                disabled={pdfBusy === inv.id}
              >
                {pdfBusy === inv.id ? 'Building…' : 'Download PDF'}
              </Button>
              {inv.status === 'draft' && (
                <Button
                  variant="secondary"
                  onClick={() => setStatus.mutate({ id: inv.id, status: 'sent' })}
                >
                  Mark sent
                </Button>
              )}
              {inv.status !== 'paid' && (
                <Button onClick={() => setStatus.mutate({ id: inv.id, status: 'paid' })}>
                  Mark paid
                </Button>
              )}
              {inv.status === 'paid' && (
                <Button
                  variant="secondary"
                  onClick={() => setStatus.mutate({ id: inv.id, status: 'sent' })}
                >
                  Mark unpaid
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={() => {
                  if (window.confirm('Delete this invoice? Its visits become billable again.'))
                    del.mutate(inv.id);
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>

      <CreateInvoiceDialog
        open={creating}
        onClose={() => setCreating(false)}
        customers={customers.data ?? []}
      />
    </div>
  );
}
