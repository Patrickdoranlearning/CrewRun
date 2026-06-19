import { useMemo, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { useCrews } from '../../api/crews';
import { useSites } from '../../api/sites';
import {
  useMoveVisit,
  useReorderVisit,
  useVisitsInRange,
} from '../../api/visits';
import type { PlanVisitResult, VisitWithSite } from '../../lib/types';
import { Button, Dialog, Notice } from '../../components/ui';
import {
  addDays,
  dayLabel,
  mondayOf,
  today,
  weekDays,
  weekRangeLabel,
} from '../../lib/dates';
import { CrewLane } from './CrewLane';
import { AddVisitDialog } from './AddVisitDialog';
import styles from './Planner.module.css';

interface PendingMove {
  visitId: string;
  toCrewId: string;
  toDate: string;
  result: PlanVisitResult;
}

export function Planner() {
  const crews = useCrews();
  const sites = useSites();

  const [monday, setMonday] = useState<string>(() => mondayOf(today()));
  const days = useMemo(() => weekDays(monday), [monday]);
  const range = useVisitsInRange(days[0], days[days.length - 1]);

  const reorder = useReorderVisit();
  const move = useMoveVisit();

  const [addCtx, setAddCtx] = useState<{ crewId?: string; date?: string } | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [query, setQuery] = useState('');

  // Phase 11: free-text filter by client name, site name, or Eircode/postcode.
  const q = query.trim().toLowerCase();
  function matchesQuery(v: VisitWithSite): boolean {
    if (!q) return true;
    const hay = [
      v.site?.name,
      v.site?.customer_name,
      v.site?.eircode,
      v.site?.address,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  }
  const matchCount = (range.data ?? []).filter(matchesQuery).length;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  // Index visits by crew+date for quick lane lookups.
  const byLane = useMemo(() => {
    const map = new Map<string, VisitWithSite[]>();
    for (const v of range.data ?? []) {
      const key = `${v.crew_id}|${v.date}`;
      const arr = map.get(key) ?? [];
      arr.push(v);
      map.set(key, arr);
    }
    for (const arr of map.values()) arr.sort((a, b) => a.sequence - b.sequence);
    return map;
  }, [range.data]);

  function laneVisits(crewId: string, date: string): VisitWithSite[] {
    const all = byLane.get(`${crewId}|${date}`) ?? [];
    return q ? all.filter(matchesQuery) : all;
  }

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over) return;
    const dragged = active.data.current?.visit as VisitWithSite | undefined;
    if (!dragged) return;

    const overData = over.data.current as
      | { type: 'visit'; visit: VisitWithSite }
      | { type: 'lane'; crewId: string; date: string }
      | undefined;

    // Determine destination lane + an optional target visit to insert before.
    let toCrewId = dragged.crew_id;
    let toDate = dragged.date;
    let targetVisitId: string | null = null;

    if (overData?.type === 'visit') {
      toCrewId = overData.visit.crew_id;
      toDate = overData.visit.date;
      targetVisitId = overData.visit.id;
    } else if (overData?.type === 'lane') {
      toCrewId = overData.crewId;
      toDate = overData.date;
      targetVisitId = null;
    } else {
      return;
    }

    const sameLane = toCrewId === dragged.crew_id && toDate === dragged.date;

    if (sameLane) {
      if (targetVisitId === dragged.id) return;
      reorder.mutate({ visitId: dragged.id, targetVisitId });
      return;
    }

    // Cross-lane: re-run conflict checks via moveVisit.
    move
      .mutateAsync({ visitId: dragged.id, toCrewId, toDate })
      .then((result) => {
        if (!result.ok) {
          setPendingMove({ visitId: dragged.id, toCrewId, toDate, result });
        }
      });
  }

  function confirmMove() {
    if (!pendingMove) return;
    move
      .mutateAsync({
        visitId: pendingMove.visitId,
        toCrewId: pendingMove.toCrewId,
        toDate: pendingMove.toDate,
        override: true,
      })
      .finally(() => setPendingMove(null));
  }

  const isThisWeek = monday === mondayOf(today());
  const loading = crews.isLoading || sites.isLoading || range.isLoading;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1>Planner</h1>
          <p className={styles.lede}>{weekRangeLabel(monday)}</p>
        </div>
        <div className={styles.weekNav}>
          <Button variant="secondary" onClick={() => setMonday(addDays(monday, -7))}>
            ‹ Prev
          </Button>
          <Button
            variant={isThisWeek ? 'primary' : 'secondary'}
            onClick={() => setMonday(mondayOf(today()))}
          >
            This week
          </Button>
          <Button variant="secondary" onClick={() => setMonday(addDays(monday, 7))}>
            Next ›
          </Button>
          <Button onClick={() => setAddCtx({})}>+ Add visit</Button>
        </div>
      </header>

      <div className={styles.searchBar}>
        <input
          className={styles.search}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter visits by client, site or Eircode…"
          aria-label="Filter visits"
        />
        {q && (
          <span className={styles.searchCount}>
            {matchCount} match{matchCount === 1 ? '' : 'es'}
            <button
              type="button"
              className={styles.searchClear}
              onClick={() => setQuery('')}
              aria-label="Clear filter"
            >
              Clear
            </button>
          </span>
        )}
      </div>

      {loading && <p className={styles.muted}>Loading the week…</p>}

      {!loading && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <div className={styles.board}>
            {days.map((date) => {
              const { name, num } = dayLabel(date);
              const isToday = date === today();
              return (
                <section
                  key={date}
                  className={`${styles.dayCol} ${isToday ? styles.dayToday : ''}`}
                >
                  <div className={styles.dayHead}>
                    <span className={styles.dayName}>{name}</span>
                    <span className={styles.dayNum}>{num}</span>
                  </div>
                  <div className={styles.lanes}>
                    {crews.data?.map((crew) => (
                      <CrewLane
                        key={crew.id}
                        crew={crew}
                        date={date}
                        visits={laneVisits(crew.id, date)}
                        onAdd={() => setAddCtx({ crewId: crew.id, date })}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </DndContext>
      )}

      <AddVisitDialog
        open={addCtx !== null}
        onClose={() => setAddCtx(null)}
        crews={crews.data ?? []}
        sites={sites.data ?? []}
        initialCrewId={addCtx?.crewId}
        initialDate={addCtx?.date}
      />

      <Dialog
        open={pendingMove !== null}
        onClose={() => setPendingMove(null)}
        title={
          pendingMove && !pendingMove.result.ok && pendingMove.result.kind === 'block'
            ? 'Move blocked'
            : 'Confirm move'
        }
        footer={
          pendingMove && !pendingMove.result.ok && pendingMove.result.kind === 'warn' ? (
            <>
              <Button variant="secondary" onClick={() => setPendingMove(null)}>
                Cancel
              </Button>
              <Button onClick={confirmMove}>Move anyway</Button>
            </>
          ) : (
            <Button onClick={() => setPendingMove(null)}>OK</Button>
          )
        }
      >
        {pendingMove && !pendingMove.result.ok && (
          <Notice
            tone={pendingMove.result.kind === 'block' ? 'block' : 'warn'}
            title={pendingMove.result.kind === 'block' ? 'Blocked.' : 'Heads up.'}
          >
            {pendingMove.result.message}
          </Notice>
        )}
      </Dialog>
    </div>
  );
}
