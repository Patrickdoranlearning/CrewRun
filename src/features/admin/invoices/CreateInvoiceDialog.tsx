import { useEffect, useMemo, useState } from 'react';
import type { Customer } from '../../../lib/types';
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
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCustomerId(customers[0]?.id ?? '');
    setStart(addDays(today(), -30));
    setEnd(today());
    setDone(false);
  }, [open, customers]);

  const billable = useBillableVisits(customerId || null, start, end);
  const generate = useGenerateInvoice();

  const total = useMemo(
    () => (billable.data ?? []).reduce((sum, v) => sum + (v.charge_amount ?? 0), 0),
    [billable.data],
  );
  const count = billable.data?.length ?? 0;
  const rangeValid = !!start && !!end && start <= end;

  async function submit() {
    if (!customerId || !rangeValid || count === 0) return;
    await generate.mutateAsync({ customerId, start, end });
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

          {rangeValid && !billable.isLoading && count === 0 && (
            <EmptyState
              title="No billable visits"
              message="No completed (and not-yet-invoiced) visits for this customer in that range."
              icon="🧾"
            />
          )}

          {count > 0 && (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Site</th>
                      <th>Date</th>
                      <th className={styles.right}>Charge</th>
                    </tr>
                  </thead>
                  <tbody>
                    {billable.data!.map((v) => (
                      <tr key={v.id}>
                        <td>{v.site?.name ?? 'Site'}</td>
                        <td>{v.date}</td>
                        <td className={styles.right}>{eur(v.charge_amount ?? 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={2}>
                        {count} visit{count === 1 ? '' : 's'}
                      </td>
                      <td className={styles.right}>{eur(total)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </Dialog>
  );
}
