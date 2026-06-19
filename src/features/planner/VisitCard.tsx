import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { VisitWithSite } from '../../lib/types';
import { Badge } from '../../components/ui';
import { fmtMins } from '../../lib/dates';
import { eur } from '../../lib/money';
import { isDemoMode } from '../../lib/demoMode';
import { photoCounts } from '../../demo/api';
import {
  useChangeVisitCharge,
  useChangeVisitDuration,
  useDeleteVisit,
  useMarkVisit,
} from '../../api/visits';
import styles from './Planner.module.css';

const STATUS_TONE = {
  planned: 'neutral',
  done: 'green',
  skipped: 'amber',
} as const;

export function VisitCard({
  visit,
  crewColour,
}: {
  visit: VisitWithSite;
  crewColour: string | null;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: visit.id, data: { type: 'visit', visit } });

  const [menuOpen, setMenuOpen] = useState(false);
  const changeDuration = useChangeVisitDuration();
  const changeCharge = useChangeVisitCharge();
  const del = useDeleteVisit();
  const mark = useMarkVisit();

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    borderLeftColor: crewColour ?? 'var(--green)',
  };

  const photoCount = isDemoMode() ? photoCounts(visit.id).total : 0;

  function editDuration() {
    setMenuOpen(false);
    const next = window.prompt('Estimated duration (minutes):', String(visit.est_duration_mins));
    if (next == null) return;
    const mins = Number(next);
    if (Number.isFinite(mins) && mins > 0) {
      changeDuration.mutate({ visitId: visit.id, mins });
    }
  }

  function editCharge() {
    setMenuOpen(false);
    const next = window.prompt('Charge for this visit (€):', String(visit.charge_amount ?? 0));
    if (next == null) return;
    const amount = Number(next);
    if (Number.isFinite(amount) && amount >= 0) {
      changeCharge.mutate({ visitId: visit.id, amount });
    }
  }

  return (
    <div ref={setNodeRef} style={style} className={styles.visitCard}>
      <span
        className={styles.dragHandle}
        {...attributes}
        {...listeners}
        title="Drag to reorder or move"
        aria-label="Drag visit"
      >
        <span className={styles.seq}>{visit.sequence}</span>
      </span>

      <div className={styles.visitBody}>
        <div className={styles.visitName}>{visit.site?.name ?? 'Site'}</div>
        <div className={styles.visitMeta}>
          {fmtMins(visit.est_duration_mins)}
          {visit.charge_amount > 0 && <> · {eur(visit.charge_amount)}</>}
          {/* Phase 8: photo count badge. Demo reads the store; real path joins a
              visit_photos count into the board query. */}
          {photoCount > 0 && (
            <span className={styles.photoTag} title={`${photoCount} photo${photoCount === 1 ? '' : 's'}`}>
              {' · '}📷 {photoCount}
            </span>
          )}
          {visit.status !== 'planned' && (
            <>
              {' · '}
              <Badge tone={STATUS_TONE[visit.status]}>{visit.status}</Badge>
            </>
          )}
        </div>
      </div>

      <div className={styles.menuWrap}>
        <button
          className={styles.menuBtn}
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Visit actions"
        >
          ⋯
        </button>
        {menuOpen && (
          <>
            <div className={styles.menuBackdrop} onClick={() => setMenuOpen(false)} />
            <div className={styles.menu} role="menu">
              <button onClick={editDuration}>Change duration…</button>
              <button onClick={editCharge}>Change charge…</button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  mark.mutate({ visitId: visit.id, status: 'done' });
                }}
              >
                Mark done
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  mark.mutate({ visitId: visit.id, status: 'skipped' });
                }}
              >
                Mark skipped
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  mark.mutate({ visitId: visit.id, status: 'planned' });
                }}
              >
                Mark planned
              </button>
              <button
                className={styles.menuDanger}
                onClick={() => {
                  setMenuOpen(false);
                  del.mutate({ visitId: visit.id });
                }}
              >
                Remove from board
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
