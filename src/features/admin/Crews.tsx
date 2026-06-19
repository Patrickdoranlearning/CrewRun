import { useState } from 'react';
import { useCrews, useDeleteCrew, useUpsertCrew } from '../../api/crews';
import type { Crew } from '../../lib/types';
import {
  Button,
  Dialog,
  Dot,
  EmptyState,
  Field,
  Input,
} from '../../components/ui';
import { fmtMins } from '../../lib/dates';
import styles from './admin.module.css';

const BLANK: Partial<Crew> = {
  name: '',
  colour: '#3F7FBE',
  working_day_mins: 480,
  depot_lat: 53.402,
  depot_lng: -6.671,
};

export function Crews() {
  const crews = useCrews();
  const upsert = useUpsertCrew();
  const del = useDeleteCrew();

  const [form, setForm] = useState<Partial<Crew> | null>(null);

  async function save() {
    if (!form?.name?.trim()) return;
    await upsert.mutateAsync({
      id: form.id,
      name: form.name.trim(),
      colour: form.colour ?? '#3F7FBE',
      working_day_mins: form.working_day_mins ?? 480,
      depot_lat: form.depot_lat ?? 53.402,
      depot_lng: form.depot_lng ?? -6.671,
    });
    setForm(null);
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1>Crews</h1>
          <p className={styles.lede}>Teams, their colour on the board, and their working day.</p>
        </div>
        <Button onClick={() => setForm({ ...BLANK })}>+ New crew</Button>
      </header>

      {crews.isLoading && <p className={styles.muted}>Loading…</p>}

      {crews.data && crews.data.length === 0 && (
        <EmptyState
          title="No crews yet"
          message="Add a crew so you can assign visits on the planner."
          action={<Button onClick={() => setForm({ ...BLANK })}>+ New crew</Button>}
        />
      )}

      <div className={styles.list}>
        {crews.data?.map((c) => (
          <div key={c.id} className={styles.row}>
            <div className={styles.rowMain}>
              <div className={styles.rowTitle}>
                <Dot colour={c.colour} /> {c.name}
              </div>
              <div className={styles.rowMeta}>
                Working day {fmtMins(c.working_day_mins)} · depot{' '}
                {c.depot_lat?.toFixed(3)}, {c.depot_lng?.toFixed(3)}
              </div>
            </div>
            <div className={styles.rowActions}>
              <Button variant="secondary" onClick={() => setForm(c)}>
                Edit
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  if (window.confirm(`Delete ${c.name}? Its visits go too.`)) del.mutate(c.id);
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.id ? 'Edit crew' : 'New crew'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setForm(null)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={!form?.name?.trim()}>
              Save
            </Button>
          </>
        }
      >
        {form && (
          <div className={styles.formGrid}>
            <div className={styles.formFull}>
              <Field label="Crew name">
                <Input
                  value={form.name ?? ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Crew A — Green"
                  autoFocus
                />
              </Field>
            </div>

            <Field label="Board colour">
              <div className={styles.colourRow}>
                <input
                  type="color"
                  value={form.colour ?? '#3F7FBE'}
                  onChange={(e) => setForm({ ...form, colour: e.target.value })}
                />
                <Input
                  value={form.colour ?? ''}
                  onChange={(e) => setForm({ ...form, colour: e.target.value })}
                />
              </div>
            </Field>

            <Field label="Working day (mins)" hint="Drives the overload warning">
              <Input
                type="number"
                min={60}
                step={30}
                value={form.working_day_mins ?? 480}
                onChange={(e) =>
                  setForm({ ...form, working_day_mins: Number(e.target.value) })
                }
              />
            </Field>

            <Field label="Depot latitude">
              <Input
                type="number"
                step="0.0001"
                value={form.depot_lat ?? 53.402}
                onChange={(e) => setForm({ ...form, depot_lat: Number(e.target.value) })}
              />
            </Field>
            <Field label="Depot longitude">
              <Input
                type="number"
                step="0.0001"
                value={form.depot_lng ?? -6.671}
                onChange={(e) => setForm({ ...form, depot_lng: Number(e.target.value) })}
              />
            </Field>
          </div>
        )}
      </Dialog>
    </div>
  );
}
