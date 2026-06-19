import { useEffect, useState } from 'react';
import type { Crew, PlanVisitResult, Site } from '../../lib/types';
import { Button, Dialog, Field, Notice, Select } from '../../components/ui';
import { usePlanVisit } from '../../api/visits';
import { longDate } from '../../lib/dates';
import styles from './Planner.module.css';

interface Props {
  open: boolean;
  onClose: () => void;
  crews: Crew[];
  sites: Site[];
  /** Pre-selected crew + day when launched from a lane's "+". */
  initialCrewId?: string;
  initialDate?: string;
}

export function AddVisitDialog({
  open,
  onClose,
  crews,
  sites,
  initialCrewId,
  initialDate,
}: Props) {
  const plan = usePlanVisit();
  const [crewId, setCrewId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [date, setDate] = useState('');
  const [duration, setDuration] = useState(60);
  const [charge, setCharge] = useState(0);
  const [result, setResult] = useState<PlanVisitResult | null>(null);

  // Reset form each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setCrewId(initialCrewId ?? crews[0]?.id ?? '');
    setSiteId(sites[0]?.id ?? '');
    setDate(initialDate ?? new Date().toISOString().slice(0, 10));
    setResult(null);
  }, [open, initialCrewId, initialDate, crews, sites]);

  // Default duration + charge follow the chosen site.
  useEffect(() => {
    const s = sites.find((x) => x.id === siteId);
    if (s) {
      setDuration(s.default_duration_mins);
      setCharge(s.price_per_visit);
    }
  }, [siteId, sites]);

  async function submit(override: boolean) {
    if (!crewId || !siteId || !date) return;
    const r = await plan.mutateAsync({
      siteId,
      crewId,
      date,
      durationMins: duration,
      chargeAmount: charge,
      override,
    });
    setResult(r);
    if (r.ok) {
      // Brief success, then close.
      setTimeout(onClose, 600);
    }
  }

  const isBlock = result && !result.ok && result.kind === 'block';
  const isWarn = result && !result.ok && result.kind === 'warn';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add visit"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void submit(false)} disabled={plan.isPending}>
            {plan.isPending ? 'Checking…' : 'Plan visit'}
          </Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <Field label="Crew">
          <Select value={crewId} onChange={(e) => setCrewId(e.target.value)}>
            {crews.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Day">
          <input
            className={styles.dateInput}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>

        <Field label="Site">
          <Select value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Duration (mins)" hint="Defaults from the site">
          <input
            className={styles.dateInput}
            type="number"
            min={5}
            step={5}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
          />
        </Field>

        <Field label="Charge (€)" hint="Defaults from the site price">
          <input
            className={styles.dateInput}
            type="number"
            min={0}
            step={5}
            value={charge}
            onChange={(e) => setCharge(Number(e.target.value))}
          />
        </Field>
      </div>

      {date && (
        <p className={styles.formNote}>
          Planning for <strong>{longDate(date)}</strong>.
        </p>
      )}

      {isBlock && result && !result.ok && (
        <div className={styles.resultRow}>
          <Notice tone="block" title="Blocked.">
            {result.message}
          </Notice>
        </div>
      )}

      {isWarn && result && !result.ok && (
        <div className={styles.resultRow}>
          <Notice
            tone="warn"
            title="Heads up."
            actions={
              <Button variant="secondary" onClick={() => void submit(true)}>
                Override &amp; plan anyway
              </Button>
            }
          >
            {result.message}
          </Notice>
        </div>
      )}

      {result && result.ok && (
        <div className={styles.resultRow}>
          <Notice tone="ok" title="Added.">
            Visit added to the run.
          </Notice>
        </div>
      )}
    </Dialog>
  );
}
