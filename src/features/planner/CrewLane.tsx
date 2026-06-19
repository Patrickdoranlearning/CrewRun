import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { Crew, VisitWithSite } from '../../lib/types';
import { Dot } from '../../components/ui';
import { fmtMins } from '../../lib/dates';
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

  const jobMins = visits.reduce((sum, v) => sum + v.est_duration_mins, 0);
  const cap = crew.working_day_mins;
  const pct = cap > 0 ? Math.min(100, Math.round((jobMins / cap) * 100)) : 0;
  const ratio = cap > 0 ? jobMins / cap : 0;
  const barTone =
    ratio > 1 ? styles.barRed : ratio > 0.85 ? styles.barAmber : styles.barGreen;

  return (
    <div className={styles.lane}>
      <div className={styles.laneHead}>
        <span className={styles.laneName}>
          <Dot colour={crew.colour} />
          {crew.name}
        </span>
        <button className={styles.addMini} onClick={onAdd} title="Add visit to this run">
          +
        </button>
      </div>

      <div className={styles.totalBar} title={`${jobMins} of ${cap} min booked`}>
        <div className={`${styles.totalFill} ${barTone}`} style={{ width: `${pct}%` }} />
        <span className={`${styles.totalLabel} ${ratio > 1 ? styles.overLabel : ''}`}>
          {fmtMins(jobMins)} / {fmtMins(cap)}
          {ratio > 1 ? ' · over' : ''}
        </span>
      </div>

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
