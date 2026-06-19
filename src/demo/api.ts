// Demo data layer — same function surface the real Supabase api/* hooks rely
// on, but backed by the in-memory store. This is the demo equivalent of the
// plan_visit / mark_visit RPCs plus the list queries.

import type {
  Crew,
  PlanVisitResult,
  Site,
  Visit,
  VisitStatus,
  VisitWithSite,
} from '../lib/types';
import { getData, persist } from './store';

function uid(): string {
  return 'visit-' + Math.random().toString(36).slice(2, 10);
}

// --- List queries ---------------------------------------------------------

export function listCrews(): Crew[] {
  return [...getData().crews].sort((a, b) => a.name.localeCompare(b.name));
}

export function listSites(): Site[] {
  return [...getData().sites].sort((a, b) => a.name.localeCompare(b.name));
}

/** Visits for one crew on one date, ordered by sequence, joined with site. */
export function listRun(crewId: string, date: string): VisitWithSite[] {
  const { visits, sites } = getData();
  return visits
    .filter((v) => v.crew_id === crewId && v.date === date)
    .sort((a, b) => a.sequence - b.sequence)
    .map((v) => {
      const s = sites.find((x) => x.id === v.site_id) ?? null;
      return {
        ...v,
        site: s
          ? { id: s.id, name: s.name, address: s.address, lat: s.lat, lng: s.lng }
          : null,
      };
    });
}

// --- Mutations (the spine logic) ------------------------------------------

export interface DemoPlanVisitInput {
  siteId: string;
  crewId: string;
  date: string;
  durationMins?: number;
  override?: boolean;
}

/**
 * plan_visit — Rules 1 & 2 (hard block): if any visit already exists for this
 * site on this date (any crew), block. Otherwise append with next sequence.
 */
export function planVisit(input: DemoPlanVisitInput): PlanVisitResult {
  const data = getData();
  const { siteId, crewId, date } = input;

  // Rules 1 & 2: a site can be on the board only once per day.
  const clash = data.visits.find((v) => v.site_id === siteId && v.date === date);
  if (clash) {
    return {
      ok: false,
      block: 'site_already_scheduled',
      message: 'This site is already scheduled for this date.',
    };
  }

  const site = data.sites.find((s) => s.id === siteId);
  const duration =
    input.durationMins ?? site?.default_duration_mins ?? 60;

  const nextSeq =
    data.visits
      .filter((v) => v.crew_id === crewId && v.date === date)
      .reduce((max, v) => Math.max(max, v.sequence), 0) + 1;

  const visit: Visit = {
    id: uid(),
    site_id: siteId,
    crew_id: crewId,
    date,
    sequence: nextSeq,
    est_duration_mins: duration,
    status: 'planned',
    notes: null,
    created_at: new Date().toISOString(),
  };

  data.visits.push(visit);
  persist();
  return { ok: true, visit };
}

export function markVisit(
  visitId: string,
  status: VisitStatus,
  note?: string,
): { ok: true } {
  const data = getData();
  const visit = data.visits.find((v) => v.id === visitId);
  if (visit) {
    visit.status = status;
    if (note !== undefined) visit.notes = note;
    persist();
  }
  return { ok: true };
}
