import { useEffect, useState } from 'react';
import type { Customer, Site } from '../../lib/types';
import { Button, Dialog, Field, Input, Notice, Select } from '../../components/ui';
import { SiteMiniMap } from '../../components/map';
import { useUpsertSite } from '../../api/sites';
import { geocode } from '../../lib/geocode';
import styles from './admin.module.css';

/** Default lat/lng — near Maynooth, Co. Kildare. */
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
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setGeoMsg(null);
    setForm(
      initial ?? {
        customer_id: lockedCustomerId ?? customers[0]?.id ?? '',
        name: '',
        address: '',
        eircode: '',
        w3w: '',
        lat: DEFAULT_LAT,
        lng: DEFAULT_LNG,
        frequency_days: 14,
        default_duration_mins: 60,
        price_per_visit: 50,
      },
    );
  }, [open, initial, lockedCustomerId, customers]);

  async function findOnMap() {
    const q = (form.address ?? '').trim();
    if (!q) {
      setGeoMsg('Type an address first, then search.');
      return;
    }
    setGeoBusy(true);
    setGeoMsg(null);
    const hits = await geocode(q, 1);
    setGeoBusy(false);
    if (hits.length === 0) {
      setGeoMsg('No match found — drag the pin to set the location by hand.');
      return;
    }
    const hit = hits[0];
    setForm((f) => ({ ...f, lat: hit.lat, lng: hit.lng }));
    setGeoMsg(`Located: ${hit.label}`);
  }

  const customerId = lockedCustomerId ?? form.customer_id;
  const valid = !!form.name?.trim() && !!customerId;

  async function save() {
    if (!valid) return;
    await upsert.mutateAsync({
      id: form.id,
      customer_id: customerId as string,
      name: (form.name ?? '').trim(),
      address: form.address ?? null,
      eircode: (form.eircode ?? '').trim() || null,
      w3w: (form.w3w ?? '').trim().replace(/^\/+/, '') || null,
      lat: form.lat ?? DEFAULT_LAT,
      lng: form.lng ?? DEFAULT_LNG,
      frequency_days: form.frequency_days ?? 14,
      default_duration_mins: form.default_duration_mins ?? 60,
      price_per_visit: form.price_per_visit ?? 0,
    });
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={40}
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
          <Field label="Address / Eircode">
            <div className={styles.addressRow}>
              <Input
                value={form.address ?? ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Street, town, county (or Eircode)"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void findOnMap();
                  }
                }}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => void findOnMap()}
                disabled={geoBusy}
              >
                {geoBusy ? 'Finding…' : 'Find on map'}
              </Button>
            </div>
          </Field>
        </div>

        {geoMsg && (
          <div className={styles.formFull}>
            <Notice tone="info">{geoMsg}</Notice>
          </div>
        )}

        <Field label="Eircode">
          <Input
            value={form.eircode ?? ''}
            onChange={(e) => setForm({ ...form, eircode: e.target.value })}
            placeholder="e.g. W23 F2H6"
          />
        </Field>
        <Field
          label="what3words"
          hint={
            (form.w3w ?? '').trim() ? (
              <a
                href={`https://what3words.com/${(form.w3w ?? '').trim().replace(/^\/+/, '')}`}
                target="_blank"
                rel="noreferrer"
              >
                Open ///{(form.w3w ?? '').trim().replace(/^\/+/, '')}
              </a>
            ) : (
              'e.g. filled.count.soap'
            )
          }
        >
          <Input
            value={form.w3w ?? ''}
            onChange={(e) => setForm({ ...form, w3w: e.target.value })}
            placeholder="word.word.word"
          />
        </Field>

        <div className={styles.formFull}>
          <Field label="Location" hint="Drag the pin or click the map to fine-tune">
            <SiteMiniMap
              lat={form.lat ?? DEFAULT_LAT}
              lng={form.lng ?? DEFAULT_LNG}
              onMove={(lat, lng) => setForm((f) => ({ ...f, lat, lng }))}
            />
          </Field>
        </div>

        <Field label="Latitude">
          <Input
            type="number"
            step="0.0001"
            value={form.lat ?? DEFAULT_LAT}
            onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })}
          />
        </Field>
        <Field label="Longitude">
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

        <Field label="Price per visit (€)" hint="Defaults the charge on each visit">
          <Input
            type="number"
            min={0}
            step={5}
            value={form.price_per_visit ?? 0}
            onChange={(e) => setForm({ ...form, price_per_visit: Number(e.target.value) })}
          />
        </Field>
      </div>
    </Dialog>
  );
}
