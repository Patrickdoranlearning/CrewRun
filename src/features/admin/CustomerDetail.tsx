import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCustomers } from '../../api/customers';
import { useDeleteSite, useSites } from '../../api/sites';
import type { Site } from '../../lib/types';
import { Button, EmptyState, Notice } from '../../components/ui';
import { SiteFormDialog } from './SiteFormDialog';
import { SiteRow } from './SiteRow';
import styles from './admin.module.css';

export function CustomerDetail() {
  const { customerId = '' } = useParams();
  const customers = useCustomers();
  const sites = useSites();
  const del = useDeleteSite();

  const [editing, setEditing] = useState<Partial<Site> | null>(null);
  const [open, setOpen] = useState(false);
  const [zonesStub, setZonesStub] = useState<string | null>(null);

  const customer = useMemo(
    () => customers.data?.find((c) => c.id === customerId),
    [customers.data, customerId],
  );
  const ownSites = useMemo(
    () => (sites.data ?? []).filter((s) => s.customer_id === customerId),
    [sites.data, customerId],
  );

  if (customers.isLoading) return <p className={styles.muted}>Loading…</p>;
  if (!customer) {
    return (
      <div className={styles.page}>
        <p className={styles.crumbs}>
          <Link to="/admin/customers">‹ Customers</Link>
        </p>
        <EmptyState title="Customer not found" />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <p className={styles.crumbs}>
        <Link to="/admin/customers">‹ Customers</Link>
      </p>
      <header className={styles.head}>
        <div>
          <h1>{customer.name}</h1>
          <p className={styles.lede}>{customer.contact ?? 'No contact on file'}</p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          + New site
        </Button>
      </header>

      {ownSites.length === 0 ? (
        <EmptyState
          title="No sites for this customer"
          message="Add a site to start planning visits."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              + New site
            </Button>
          }
        />
      ) : (
        <div className={styles.list}>
          {ownSites.map((s) => (
            <SiteRow
              key={s.id}
              site={s}
              onEdit={() => {
                setEditing(s);
                setOpen(true);
              }}
              onZones={() => setZonesStub(s.id)}
              onDelete={() => {
                if (window.confirm(`Delete ${s.name}? Its visits go too.`)) del.mutate(s.id);
              }}
            />
          ))}
        </div>
      )}

      {zonesStub && (
        <div className={styles.stub}>
          <Notice tone="info" title="Zones — coming in Wave 2.">
            Map drawing for{' '}
            <strong>{ownSites.find((s) => s.id === zonesStub)?.name}</strong> lands next wave.
          </Notice>
        </div>
      )}

      <SiteFormDialog
        open={open}
        onClose={() => setOpen(false)}
        customers={customers.data ?? []}
        initial={editing}
        lockedCustomerId={customerId}
      />
    </div>
  );
}
