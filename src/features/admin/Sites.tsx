import { useMemo, useState } from 'react';
import { useCustomers } from '../../api/customers';
import { useDeleteSite, useSites } from '../../api/sites';
import type { Site } from '../../lib/types';
import { Button, EmptyState, Notice } from '../../components/ui';
import { SiteFormDialog } from './SiteFormDialog';
import { SiteRow } from './SiteRow';
import styles from './admin.module.css';

export function Sites() {
  const sites = useSites();
  const customers = useCustomers();
  const del = useDeleteSite();

  const [editing, setEditing] = useState<Partial<Site> | null>(null);
  const [open, setOpen] = useState(false);
  const [zonesStub, setZonesStub] = useState<string | null>(null);

  const customerName = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of customers.data ?? []) m.set(c.id, c.name);
    return m;
  }, [customers.data]);

  function openNew() {
    setEditing(null);
    setOpen(true);
  }
  function openEdit(s: Site) {
    setEditing(s);
    setOpen(true);
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1>Sites</h1>
          <p className={styles.lede}>Every location you maintain, with its visit cycle.</p>
        </div>
        <Button onClick={openNew} disabled={(customers.data ?? []).length === 0}>
          + New site
        </Button>
      </header>

      {customers.data && customers.data.length === 0 && (
        <Notice tone="info" title="Add a customer first.">
          Sites belong to a customer — create one on the Customers page.
        </Notice>
      )}

      {sites.isLoading && <p className={styles.muted}>Loading…</p>}

      {sites.data && sites.data.length === 0 && customers.data && customers.data.length > 0 && (
        <EmptyState
          title="No sites yet"
          message="Add the locations your crews will visit."
          action={<Button onClick={openNew}>+ New site</Button>}
        />
      )}

      {zonesStub && (
        <div className={styles.stub}>
          <Notice tone="info" title="Zones — coming in Wave 2.">
            Drawing mow / no-go / feature zones over satellite for{' '}
            <strong>{sites.data?.find((s) => s.id === zonesStub)?.name}</strong> lands in the
            next wave. The data shape is already in place.
          </Notice>
        </div>
      )}

      <div className={styles.list}>
        {sites.data?.map((s) => (
          <SiteRow
            key={s.id}
            site={s}
            customerName={customerName.get(s.customer_id)}
            onEdit={() => openEdit(s)}
            onZones={() => setZonesStub(s.id)}
            onDelete={() => {
              if (window.confirm(`Delete ${s.name}? Its visits go too.`)) del.mutate(s.id);
            }}
          />
        ))}
      </div>

      <SiteFormDialog
        open={open}
        onClose={() => setOpen(false)}
        customers={customers.data ?? []}
        initial={editing}
      />
    </div>
  );
}
