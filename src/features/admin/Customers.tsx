import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useCustomers,
  useDeleteCustomer,
  useUpsertCustomer,
} from '../../api/customers';
import { useSites } from '../../api/sites';
import type { Customer } from '../../lib/types';
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  Input,
} from '../../components/ui';
import styles from './admin.module.css';

export function Customers() {
  const customers = useCustomers();
  const sites = useSites();
  const upsert = useUpsertCustomer();
  const del = useDeleteCustomer();

  const [editing, setEditing] = useState<Partial<Customer> | null>(null);

  function siteCount(customerId: string): number {
    return (sites.data ?? []).filter((s) => s.customer_id === customerId).length;
  }

  async function save() {
    if (!editing?.name?.trim()) return;
    await upsert.mutateAsync({
      id: editing.id,
      name: editing.name.trim(),
      contact: editing.contact ?? null,
      email: (editing.email ?? '').trim() || null,
    });
    setEditing(null);
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1>Customers</h1>
          <p className={styles.lede}>The businesses you maintain sites for.</p>
        </div>
        <Button onClick={() => setEditing({ name: '', contact: '' })}>
          + New customer
        </Button>
      </header>

      {customers.isLoading && <p className={styles.muted}>Loading…</p>}

      {customers.data && customers.data.length === 0 && (
        <EmptyState
          title="No customers yet"
          message="Add your first customer to start grouping sites."
          action={
            <Button onClick={() => setEditing({ name: '', contact: '' })}>
              + New customer
            </Button>
          }
        />
      )}

      <div className={styles.list}>
        {customers.data?.map((c) => (
          <div key={c.id} className={styles.row}>
            <div className={styles.rowMain}>
              <div className={styles.rowTitle}>
                <Link to={`/admin/customers/${c.id}`}>{c.name}</Link>
              </div>
              <div className={styles.rowMeta}>
                {c.contact ?? 'No contact'} · {siteCount(c.id)} site
                {siteCount(c.id) === 1 ? '' : 's'}
              </div>
            </div>
            <div className={styles.rowActions}>
              <Button variant="secondary" onClick={() => setEditing(c)}>
                Edit
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  if (window.confirm(`Delete ${c.name}? Its sites and visits go too.`)) {
                    del.mutate(c.id);
                  }
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit customer' : 'New customer'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={!editing?.name?.trim()}>
              Save
            </Button>
          </>
        }
      >
        {editing && (
          <div className={styles.formGrid}>
            <div className={styles.formFull}>
              <Field label="Name">
                <Input
                  value={editing.name ?? ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="e.g. Kildare County Council"
                  autoFocus
                />
              </Field>
            </div>
            <div className={styles.formFull}>
              <Field label="Contact" hint="Name, phone or email">
                <Input
                  value={editing.contact ?? ''}
                  onChange={(e) => setEditing({ ...editing, contact: e.target.value })}
                  placeholder="e.g. Mary O’Connor · 086 123 4567"
                />
              </Field>
            </div>
            <div className={styles.formFull}>
              <Field label="Invoice email" hint="Where invoices and reports are sent">
                <Input
                  type="email"
                  value={editing.email ?? ''}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  placeholder="accounts@example.ie"
                />
              </Field>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
