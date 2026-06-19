import { useEffect, useState } from 'react';
import type { Customer, Site } from '../../lib/types';
import { Button, Dialog, Field, Input, Select } from '../../components/ui';
import { useUpsertSite } from '../../api/sites';
import styles from './admin.module.css';

/** Default lat/lng — near Maynooth, Co. Kildare. Geocoding is Wave 2. */
const DEFAULT_LAT = 53.381;
const DEFAULT_LNG = -6.592;

export function SiteFormDialog({
  open,
  onClose,
  customers,
  initial,
  lockedCustomerId,
}: {
  open: boolean;
  onClose: () => void;
  customers: Customer[];
  initial: Partial<Site> | null;
  /** When set, the customer is fixed (drilling in from a customer page). */
  lockedCustomerId?: string;
}) {
  const upsert = useUpsertSite();
  const [form, setForm] = useState<Partial<Site>>({});

  useEffect(() => {
    if (!open) return;
    setForm(
      initial ?? {
        customer_id: lockedCustomerId ?? customers[0]?.id ?? '',
        name: '',
        address: '',
        lat: DEFAULT_LAT,
        lng: DEFAULT_LNG,
        frequency_days: 14,
        default_duration_mins: 60,
      },
    );
  }, [open, initial, lockedCustomerId, customers]);

  const customerId = lockedCustomerId ?? form.customer_id;
  const valid = !!form.name?.trim() && !!customerId;

  async function save() {
    if (!valid) return;
    await upsert.mutateAsync({
      id: form.id,
      customer_id: customerId as string,
      name: (form.name ?? '').trim(),
      address: form.address ?? null,
      lat: form.lat ?? DEFAULT_LAT,
      lng: form.lng ?? DEFAULT_LNG,
      frequency_days: form.frequency_days ?? 14,
      default_duration_mins: form.default_duration_mins ?? 60,
    });
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={34}
      title={form.id ? 'Edit site' : 'New site'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={!valid}>
            Save
          </Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <div className={styles.formFull}>
          <Field label="Site name">
            <Input
              value={form.name ?? ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Naas Town Park"
              autoFocus
            />
          </Field>
        </div>

        {!lockedCustomerId && (
          <div className={styles.formFull}>
            <Field label="Customer">
              <Select
                value={form.customer_id ?? ''}
                onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        <div className={styles.formFull}>
          <Field label="Address">
            <Input
              value={form.address ?? ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Street, town, county"
            />
          </Field>
        </div>

        <Field label="Latitude" hint="Geocoding arrives in Wave 2">
          <Input
            type="number"
            step="0.0001"
            value={form.lat ?? DEFAULT_LAT}
            onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })}
          />
        </Field>
        <Field label="Longitude" hint="Manual for now">
          <Input
            type="number"
            step="0.0001"
            value={form.lng ?? DEFAULT_LNG}
            onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })}
          />
        </Field>

        <Field label="Frequency (days)" hint="Drives the 'too soon' warning">
          <Input
            type="number"
            min={1}
            value={form.frequency_days ?? 14}
            onChange={(e) => setForm({ ...form, frequency_days: Number(e.target.value) })}
          />
        </Field>
        <Field label="Default duration (mins)">
          <Input
            type="number"
            min={5}
            step={5}
            value={form.default_duration_mins ?? 60}
            onChange={(e) =>
              setForm({ ...form, default_duration_mins: Number(e.target.value) })
            }
          />
        </Field>
      </div>
    </Dialog>
  );
}
