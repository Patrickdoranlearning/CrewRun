import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { Crew, VisitWithSite } from '../../lib/types';
import { Dot } from '../../components/ui';
import { fmtMins } from '../../lib/dates';
import { useOptimiseRun } from '../../api/visits';
import { VisitCard } from './VisitCard';
import styles from './Planner.module.css';

export function CrewLane({
  crew,
  date,
  visits,
  onAdd,
}: {
  crew: Crew;
  date: string;
  visits: VisitWithSite[];
  onAdd: () => void;
}) {
  const droppableId = `lane:${crew.id}:${date}`;
  const { setNodeRef, isOver } = useDroppable({
    id: droppableId,
    data: { type: 'lane', crewId: crew.id, date },
  });

  const optimise = useOptimiseRun();
  // Drive minutes from the last optimisation of THIS lane (crew+date).
  const [driveMins, setDriveMins] = useState<number | null>(null);
  const [optSource, setOptSource] = useState<'osrm' | 'fallback' | null>(null);

  const jobMins = visits.reduce((sum, v) => sum + v.est_duration_mins, 0);
  // Rule 4: job time + drive time vs the working day.
  const totalMins = jobMins + (driveMins ?? 0);
  const cap = crew.working_day_mins;
  const pct = cap > 0 ? Math.min(100, Math.round((totalMins / cap) * 100)) : 0;
  const ratio = cap > 0 ? totalMins / cap : 0;
  const barTone =
    ratio > 1 ? styles.barRed : ratio > 0.85 ? styles.barAmber : styles.barGreen;

  const canOptimise = visits.length >= 2;

  function runOptimise() {
    optimise
      .mutateAsync({ crewId: crew.id, date })
      .then((res) => {
        setDriveMins(res.driveMins);
        setOptSource(res.source);
      })
      .catch(() => {
        // Never let a failed optimise break the lane.
        setDriveMins(null);
        setOptSource(null);
      });
  }

  const barTitle =
    driveMins != null
      ? `${jobMins} min jobs + ${driveMins} min drive = ${totalMins} of ${cap} min` +
        (optSource === 'fallback' ? ' (estimated drive)' : '')
      : `${jobMins} of ${cap} min booked · optimise to add drive time`;

  return (
    <div className={styles.lane}>
      <div className={styles.laneHead}>
        <span className={styles.laneName}>
          <Dot colour={crew.colour} />
          {crew.name}
        </span>
        <div className={styles.laneHeadActions}>
          <button
            className={styles.optimiseBtn}
            onClick={runOptimise}
            disabled={!canOptimise || optimise.isPending}
            title={
              canOptimise
                ? 'Optimise run — reorder stops to minimise driving'
                : 'Add at least two stops to optimise'
            }
          >
            {optimise.isPending ? '…' : '⤳ Optimise'}
          </button>
          <button className={styles.addMini} onClick={onAdd} title="Add visit to this run">
            +
          </button>
        </div>
      </div>

      <div className={styles.totalBar} title={barTitle}>
        <div className={`${styles.totalFill} ${barTone}`} style={{ width: `${pct}%` }} />
        <span className={`${styles.totalLabel} ${ratio > 1 ? styles.overLabel : ''}`}>
          {driveMins != null ? (
            <>
              {fmtMins(jobMins)} + {fmtMins(driveMins)} drive / {fmtMins(cap)}
            </>
          ) : (
            <>
              {fmtMins(jobMins)} / {fmtMins(cap)}
            </>
          )}
          {ratio > 1 ? ' · over' : ''}
        </span>
      </div>

      {driveMins != null && optSource === 'fallback' && (
        <div className={styles.driveNote} title="OSRM was unavailable — straight-line estimate used">
          drive time estimated
        </div>
      )}

      <SortableContext
        items={visits.map((v) => v.id)}
        strategy={verticalListSortingStrategy}
      >
        <div
          ref={setNodeRef}
          className={`${styles.laneDrop} ${isOver ? styles.laneOver : ''}`}
        >
          {visits.length === 0 ? (
            <div className={styles.laneEmpty}>Drop a visit here</div>
          ) : (
            visits.map((v) => (
              <VisitCard key={v.id} visit={v} crewColour={crew.colour} />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}
