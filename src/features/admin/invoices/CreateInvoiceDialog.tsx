import { useEffect, useMemo, useState } from 'react';
import type { Customer, VisitWithSite } from '../../../lib/types';
import { Button, Dialog, EmptyState, Field, Notice, Select } from '../../../components/ui';
import { useBillableVisits, useGenerateInvoice } from '../../../api/invoices';
import { addDays, today } from '../../../lib/dates';
import { eur } from '../../../lib/money';
import styles from './CreateInvoiceDialog.module.css';

export function CreateInvoiceDialog({
  open,
  onClose,
  customers,
}: {
  open: boolean;
  onClose: () => void;
  customers: Customer[];
}) {
  const [customerId, setCustomerId] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  // Per-line edits keyed by visit id. Absent field = use the generated default.
  const [edits, setEdits] = useState<Record<string, { description?: string; amount?: string }>>(
    {},
  );
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCustomerId(customers[0]?.id ?? '');
    setStart(addDays(today(), -30));
    setEnd(today());
    setExcluded(new Set());
    setEdits({});
    setDone(false);
  }, [open, customers]);

  // A change of customer/range loads a different visit set — reset removals + edits.
  useEffect(() => {
    setExcluded(new Set());
    setEdits({});
  }, [customerId, start, end]);

  const billable = useBillableVisits(customerId || null, start, end);
  const generate = useGenerateInvoice();

  const rows = billable.data ?? [];
  const isExcluded = (id: string) => excluded.has(id);
  function toggleExcluded(id: string) {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Line-item defaults + effective (possibly edited) values.
  const defaultDescription = (v: VisitWithSite) =>
    `${v.site?.name ?? 'Site'} — visit ${v.date}`;
  const descOf = (v: VisitWithSite) => edits[v.id]?.description ?? defaultDescription(v);
  const amountStrOf = (v: VisitWithSite) =>
    edits[v.id]?.amount ?? String(v.charge_amount ?? 0);
  const amountOf = (v: VisitWithSite) => {
    const n = parseFloat(amountStrOf(v));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  function setEdit(id: string, patch: { description?: string; amount?: string }) {
    setEdits((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  const included = useMemo(() => rows.filter((v) => !excluded.has(v.id)), [rows, excluded]);
  const total = useMemo(
    () => included.reduce((sum, v) => sum + amountOf(v), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [included, edits],
  );
  const count = included.length;
  const removedCount = rows.length - count;
  const rangeValid = !!start && !!end && start <= end;

  async function submit() {
    if (!customerId || !rangeValid || count === 0) return;
    // Only send fields that actually differ from the generated defaults.
    const overrides: Record<string, { description?: string; amount?: number }> = {};
    for (const v of included) {
      const o: { description?: string; amount?: number } = {};
      const desc = descOf(v).trim();
      if (desc && desc !== defaultDescription(v)) o.description = desc;
      if (amountOf(v) !== (v.charge_amount ?? 0)) o.amount = amountOf(v);
      if (Object.keys(o).length) overrides[v.id] = o;
    }
    await generate.mutateAsync({
      customerId,
      start,
      end,
      excludeVisitIds: [...excluded],
      overrides,
    });
    setDone(true);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={42}
      title="Create invoice"
      footer={
        done ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={() => void submit()}
              disabled={count === 0 || generate.isPending || !rangeValid}
            >
              {generate.isPending ? 'Generating…' : `Generate invoice · ${eur(total)}`}
            </Button>
          </>
        )
      }
    >
      {done ? (
        <Notice tone="ok" title="Invoice created.">
          A draft invoice for {eur(total)} is now in the list — download the PDF or mark it
          sent.
        </Notice>
      ) : (
        <>
          <div className={styles.controls}>
            <Field label="Customer">
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="From">
              <input
                className={styles.date}
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </Field>
            <Field label="To">
              <input
                className={styles.date}
                type="date"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </Field>
          </div>

          {!rangeValid && (
            <Notice tone="warn">The “from” date must be on or before the “to” date.</Notice>
          )}

          {rangeValid && billable.isLoading && <p className={styles.muted}>Finding visits…</p>}

          {rangeValid && !billable.isLoading && rows.length === 0 && (
            <EmptyState
              title="No billable visits"
              message="No completed (and not-yet-invoiced) visits for this customer in that range."
              icon="🧾"
            />
          )}

          {rows.length > 0 && (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th className={styles.right}>Charge</th>
                      <th aria-label="Remove" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((v) => {
                      const off = isExcluded(v.id);
                      return (
                        <tr key={v.id} className={off ? styles.removed : undefined}>
                          <td>
                            <input
                              className={styles.lineInput}
                              type="text"
                              value={descOf(v)}
                              disabled={off}
                              onChange={(e) => setEdit(v.id, { description: e.target.value })}
                            />
                          </td>
                          <td className={styles.right}>
                            <div className={styles.amtCell}>
                              <span className={styles.amtPrefix}>€</span>
                              <input
                                className={styles.amtInput}
                                type="number"
                                min={0}
                                step="0.01"
                                inputMode="decimal"
                                value={amountStrOf(v)}
                                disabled={off}
                                onChange={(e) => setEdit(v.id, { amount: e.target.value })}
                              />
                            </div>
                          </td>
                          <td className={styles.right}>
                            <button
                              type="button"
                              className={styles.rowBtn}
                              onClick={() => toggleExcluded(v.id)}
                              title={off ? 'Add this visit back to the invoice' : 'Remove from this invoice (keeps it in the schedule)'}
                            >
                              {off ? 'Add back' : 'Remove'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>
                        {count} visit{count === 1 ? '' : 's'}
                        {removedCount > 0 && (
                          <span className={styles.muted}> · {removedCount} removed</span>
                        )}
                      </td>
                      <td className={styles.right}>{eur(total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {count === 0 && (
                <Notice tone="warn">
                  Every visit is removed — add at least one back to create an invoice.
                </Notice>
              )}

              <p className={styles.note}>
                Editing a description or charge changes this invoice only — removing a line
                just leaves it off. Either way the visit stays in the schedule and can be
                billed later.
              </p>
            </>
          )}
        </>
      )}
    </Dialog>
  );
}
