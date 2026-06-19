// Demo data layer — same function surface the real Supabase api/* hooks rely
// on, but backed by the in-memory store. This is the demo equivalent of the
// plan_visit / mark_visit RPCs plus the list queries and admin CRUD.

import type {
  Crew,
  Customer,
  DaySummary,
  OptimiseResult,
  PlanVisitResult,
  Site,
  SiteZone,
  Visit,
  VisitStatus,
  VisitWithSite,
} from '../lib/types';
import { getData, persist } from './store';
import { optimiseStops } from '../lib/optimise';

function uid(prefix: string): string {
  return prefix + '-' + Math.random().toString(36).slice(2, 10);
}

function daysBetween(a: string, b: string): number {
  const ms = Math.abs(new Date(a + 'T00:00:00').getTime() - new Date(b + 'T00:00:00').getTime());
  return Math.round(ms / 86_400_000);
}

// --- List queries ---------------------------------------------------------

export function listCrews(): Crew[] {
  return [...getData().crews].sort((a, b) => a.name.localeCompare(b.name));
}

export function listCustomers(): Customer[] {
  return [...getData().customers].sort((a, b) => a.name.localeCompare(b.name));
}

export function listSites(): Site[] {
  return [...getData().sites].sort((a, b) => a.name.localeCompare(b.name));
}

export function listZonesForSite(siteId: string): SiteZone[] {
  return getData().site_zones.filter((z) => z.site_id === siteId);
}

function joinSite(v: Visit): VisitWithSite {
  const { sites, customers } = getData();
  const s = sites.find((x) => x.id === v.site_id) ?? null;
  const cust = s ? customers.find((c) => c.id === s.customer_id) : null;
  return {
    ...v,
    site: s
      ? {
          id: s.id,
          name: s.name,
          address: s.address,
          lat: s.lat,
          lng: s.lng,
          customer_id: s.customer_id,
          customer_name: cust?.name ?? null,
        }
      : null,
  };
}

/** Visits for one crew on one date, ordered by sequence, joined with site. */
export function listRun(crewId: string, date: string): VisitWithSite[] {
  return getData()
    .visits.filter((v) => v.crew_id === crewId && v.date === date)
    .sort((a, b) => a.sequence - b.sequence)
    .map(joinSite);
}

/** All visits within a date range (inclusive), joined with site — week board. */
export function listVisitsInRange(startDate: string, endDate: string): VisitWithSite[] {
  return getData()
    .visits.filter((v) => v.date >= startDate && v.date <= endDate)
    .sort((a, b) => a.sequence - b.sequence)
    .map(joinSite);
}

export function getVisit(visitId: string): VisitWithSite | null {
  const v = getData().visits.find((x) => x.id === visitId);
  return v ? joinSite(v) : null;
}

// --- Day summary (drives the day-total bar) -------------------------------

export function daySummary(crewId: string, date: string, driveMins = 0): DaySummary {
  const { visits, crews } = getData();
  const dayVisits = visits.filter((v) => v.crew_id === crewId && v.date === date);
  const jobMins = dayVisits.reduce((sum, v) => sum + v.est_duration_mins, 0);
  const crew = crews.find((c) => c.id === crewId);
  const workingDayMins = crew?.working_day_mins ?? 480;
  const totalMins = jobMins + driveMins;
  return {
    crewId,
    date,
    jobMins,
    driveMins,
    totalMins,
    count: dayVisits.length,
    workingDayMins,
    overloaded: totalMins > workingDayMins,
  };
}

// --- The conflict engine (all four rules) ---------------------------------

export interface DemoPlanVisitInput {
  siteId: string;
  crewId: string;
  date: string;
  durationMins?: number;
  /** Wave 2 adds real drive time; for now defaults to 0. TODO: drive time. */
  driveMins?: number;
  override?: boolean;
}

/**
 * Run all four SPEC §5 conflict checks, then insert on pass/override.
 *
 * - Rules 1 & 2 (BLOCK): same site already has a visit on that date.
 * - Rule 3 (WARN): same site visited within its frequency_days window.
 * - Rule 4 (WARN): crew's day job-mins + this job (+ drive) > working_day_mins.
 *   TODO(Wave 2): add real drive time to the Rule 4 total (driveMins param).
 */
export function planVisit(input: DemoPlanVisitInput): PlanVisitResult {
  const data = getData();
  const { siteId, crewId, date, override = false, driveMins = 0 } = input;
  const site = data.sites.find((s) => s.id === siteId);
  const duration = input.durationMins ?? site?.default_duration_mins ?? 60;

  // Rules 1 & 2 — hard block. A site can be on the board only once per day.
  const clash = data.visits.find((v) => v.site_id === siteId && v.date === date);
  if (clash) {
    return {
      ok: false,
      kind: 'block',
      code: 'site_already_scheduled',
      message: `${site?.name ?? 'This site'} is already scheduled on ${date}. A site can only be on the board once per day.`,
    };
  }

  if (!override) {
    // Rule 3 — visited too soon (warn). Nearest other visit for this site.
    if (site) {
      const others = data.visits
        .filter((v) => v.site_id === siteId)
        .map((v) => ({ v, gap: daysBetween(v.date, date) }))
        .sort((a, b) => a.gap - b.gap);
      const tooSoon = others.find((o) => o.gap < site.frequency_days);
      if (tooSoon) {
        return {
          ok: false,
          kind: 'warn',
          code: 'visited_too_soon',
          message: `${site.name} was visited ${tooSoon.gap} day${tooSoon.gap === 1 ? '' : 's'} away — inside its ${site.frequency_days}-day cycle.`,
          detail: {
            otherDate: tooSoon.v.date,
            daysApart: tooSoon.gap,
            frequencyDays: site.frequency_days,
          },
        };
      }
    }

    // Rule 4 — day overloaded (warn).
    const summary = daySummary(crewId, date, driveMins);
    const projected = summary.jobMins + duration + driveMins;
    if (projected > summary.workingDayMins) {
      return {
        ok: false,
        kind: 'warn',
        code: 'day_overloaded',
        message: `This pushes the crew's day to ${projected} min, over its ${summary.workingDayMins}-min limit.`,
        detail: {
          bookedMins: summary.jobMins,
          jobMins: duration,
          driveMins,
          workingDayMins: summary.workingDayMins,
        },
      };
    }
  }

  // Pass / overridden — insert with next sequence in the crew's day.
  const nextSeq =
    data.visits
      .filter((v) => v.crew_id === crewId && v.date === date)
      .reduce((max, v) => Math.max(max, v.sequence), 0) + 1;

  const visit: Visit = {
    id: uid('visit'),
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

// --- Visit helpers: reorder, move, change duration, delete ----------------

/** Renumber a crew+day run 1..n by current sequence order. */
function resequence(crewId: string, date: string): void {
  const data = getData();
  data.visits
    .filter((v) => v.crew_id === crewId && v.date === date)
    .sort((a, b) => a.sequence - b.sequence)
    .forEach((v, i) => {
      v.sequence = i + 1;
    });
}

/**
 * Reorder within a crew/day: place the dragged visit immediately before the
 * target visit (or at the end when targetVisitId is null).
 */
export function reorderVisit(
  visitId: string,
  targetVisitId: string | null,
): { ok: true } {
  const data = getData();
  const moving = data.visits.find((v) => v.id === visitId);
  if (!moving) return { ok: true };

  const run = data.visits
    .filter((v) => v.crew_id === moving.crew_id && v.date === moving.date && v.id !== visitId)
    .sort((a, b) => a.sequence - b.sequence);

  const ordered: Visit[] = [];
  if (targetVisitId === null) {
    ordered.push(...run, moving);
  } else {
    for (const v of run) {
      if (v.id === targetVisitId) ordered.push(moving);
      ordered.push(v);
    }
    if (!ordered.includes(moving)) ordered.push(moving);
  }
  ordered.forEach((v, i) => {
    v.sequence = i + 1;
  });
  persist();
  return { ok: true };
}

/**
 * Move a visit to a different crew and/or date. Re-runs the conflict checks
 * against the destination (unless override). On success the visit lands at the
 * end of the destination run; the source run is resequenced.
 */
export function moveVisit(input: {
  visitId: string;
  toCrewId: string;
  toDate: string;
  override?: boolean;
}): PlanVisitResult {
  const data = getData();
  const visit = data.visits.find((v) => v.id === input.visitId);
  if (!visit) {
    return {
      ok: false,
      kind: 'block',
      code: 'site_already_scheduled',
      message: 'That visit no longer exists.',
    };
  }

  const fromCrew = visit.crew_id;
  const fromDate = visit.date;
  const noop = fromCrew === input.toCrewId && fromDate === input.toDate;
  if (noop) return { ok: true, visit };

  const site = data.sites.find((s) => s.id === visit.site_id);
  const { override = false } = input;

  // Rules 1 & 2 — block if the site is already on the destination date.
  const clash = data.visits.find(
    (v) => v.site_id === visit.site_id && v.date === input.toDate && v.id !== visit.id,
  );
  if (clash) {
    return {
      ok: false,
      kind: 'block',
      code: 'site_already_scheduled',
      message: `${site?.name ?? 'This site'} is already scheduled on ${input.toDate}.`,
    };
  }

  if (!override && site) {
    // Rule 3 — too soon, ignoring this visit's own current slot.
    const others = data.visits
      .filter((v) => v.site_id === visit.site_id && v.id !== visit.id)
      .map((v) => ({ v, gap: daysBetween(v.date, input.toDate) }))
      .sort((a, b) => a.gap - b.gap);
    const tooSoon = others.find((o) => o.gap < site.frequency_days);
    if (tooSoon) {
      return {
        ok: false,
        kind: 'warn',
        code: 'visited_too_soon',
        message: `${site.name} was visited ${tooSoon.gap} day${tooSoon.gap === 1 ? '' : 's'} away — inside its ${site.frequency_days}-day cycle.`,
        detail: {
          otherDate: tooSoon.v.date,
          daysApart: tooSoon.gap,
          frequencyDays: site.frequency_days,
        },
      };
    }

    // Rule 4 — destination day overloaded (excluding this visit).
    const crew = data.crews.find((c) => c.id === input.toCrewId);
    const workingDayMins = crew?.working_day_mins ?? 480;
    const booked = data.visits
      .filter((v) => v.crew_id === input.toCrewId && v.date === input.toDate && v.id !== visit.id)
      .reduce((sum, v) => sum + v.est_duration_mins, 0);
    const projected = booked + visit.est_duration_mins;
    if (projected > workingDayMins) {
      return {
        ok: false,
        kind: 'warn',
        code: 'day_overloaded',
        message: `This pushes the crew's day to ${projected} min, over its ${workingDayMins}-min limit.`,
        detail: {
          bookedMins: booked,
          jobMins: visit.est_duration_mins,
          driveMins: 0,
          workingDayMins,
        },
      };
    }
  }

  // Commit the move: land at end of destination run, resequence both runs.
  const destMax = data.visits
    .filter((v) => v.crew_id === input.toCrewId && v.date === input.toDate)
    .reduce((max, v) => Math.max(max, v.sequence), 0);
  visit.crew_id = input.toCrewId;
  visit.date = input.toDate;
  visit.sequence = destMax + 1;
  resequence(fromCrew, fromDate);
  resequence(input.toCrewId, input.toDate);
  persist();
  return { ok: true, visit };
}

export function changeVisitDuration(visitId: string, mins: number): { ok: true } {
  const data = getData();
  const v = data.visits.find((x) => x.id === visitId);
  if (v) {
    v.est_duration_mins = Math.max(5, Math.round(mins));
    persist();
  }
  return { ok: true };
}

export function deleteVisit(visitId: string): { ok: true } {
  const data = getData();
  const v = data.visits.find((x) => x.id === visitId);
  if (!v) return { ok: true };
  const { crew_id, date } = v;
  data.visits = data.visits.filter((x) => x.id !== visitId);
  resequence(crew_id, date);
  persist();
  return { ok: true };
}

// --- Zones (site map editor) ----------------------------------------------

/** All zones for a site. */
export function listZones(siteId: string): SiteZone[] {
  return getData()
    .site_zones.filter((z) => z.site_id === siteId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** Create or update a zone. Pass an `id` to update; omit to create. */
export function upsertZone(
  input: Partial<SiteZone> & { site_id: string; type: SiteZone['type']; geojson: string },
): SiteZone {
  const data = getData();
  if (input.id) {
    const z = data.site_zones.find((x) => x.id === input.id);
    if (z) {
      z.type = input.type;
      z.geojson = input.geojson;
      z.label = input.label ?? z.label;
      z.notes = input.notes ?? z.notes;
      persist();
      return z;
    }
  }
  const created: SiteZone = {
    id: uid('zone'),
    site_id: input.site_id,
    type: input.type,
    geojson: input.geojson,
    label: input.label ?? null,
    notes: input.notes ?? null,
    created_at: new Date().toISOString(),
  };
  data.site_zones.push(created);
  persist();
  return created;
}

export function deleteZone(id: string): { ok: true } {
  const data = getData();
  data.site_zones = data.site_zones.filter((z) => z.id !== id);
  persist();
  return { ok: true };
}

// --- Route optimisation ---------------------------------------------------

/**
 * Optimise a crew's run for one date: round-trip from the depot through that
 * day's visit sites and back. Reorders `sequence` to the optimised order and
 * persists. Uses OSRM (with a nearest-neighbour fallback) under the hood — see
 * lib/optimise.ts. Returns the new order + total drive minutes.
 */
export async function optimiseRun(crewId: string, date: string): Promise<OptimiseResult> {
  const data = getData();
  const crew = data.crews.find((c) => c.id === crewId);
  const run = data.visits
    .filter((v) => v.crew_id === crewId && v.date === date)
    .sort((a, b) => a.sequence - b.sequence);

  // Stops that actually have coordinates (others keep their relative order).
  const stops = run
    .map((v) => {
      const site = data.sites.find((s) => s.id === v.site_id);
      return site && site.lat != null && site.lng != null
        ? { id: v.id, lat: site.lat, lng: site.lng }
        : null;
    })
    .filter((x): x is { id: string; lat: number; lng: number } => x !== null);

  const depot =
    crew?.depot_lat != null && crew?.depot_lng != null
      ? { lat: crew.depot_lat, lng: crew.depot_lng }
      : null;

  // Nothing to optimise — return the run as-is, zero drive.
  if (stops.length === 0 || !depot) {
    return {
      crewId,
      date,
      orderedVisitIds: run.map((v) => v.id),
      driveMins: 0,
      source: 'fallback',
    };
  }

  const { orderedIds, driveMins, source, routeCoords } = await optimiseStops(depot, stops);

  // Apply the new sequence: optimised stops first (in order), then any
  // coordinate-less visits appended after, preserving their old order.
  const optimisedSet = new Set(orderedIds);
  const tail = run.filter((v) => !optimisedSet.has(v.id)).map((v) => v.id);
  const finalOrder = [...orderedIds, ...tail];

  finalOrder.forEach((id, i) => {
    const v = data.visits.find((x) => x.id === id);
    if (v) v.sequence = i + 1;
  });
  persist();

  return { crewId, date, orderedVisitIds: finalOrder, driveMins, source, routeCoords };
}

// --- Admin CRUD (reference data; in-memory for the demo) ------------------

export function upsertCustomer(input: Partial<Customer> & { name: string }): Customer {
  const data = getData();
  if (input.id) {
    const c = data.customers.find((x) => x.id === input.id);
    if (c) {
      c.name = input.name;
      c.contact = input.contact ?? c.contact;
      return c;
    }
  }
  const created: Customer = {
    id: uid('cust'),
    name: input.name,
    contact: input.contact ?? null,
    created_at: new Date().toISOString(),
  };
  data.customers.push(created);
  return created;
}

export function deleteCustomer(id: string): { ok: true } {
  const data = getData();
  data.customers = data.customers.filter((c) => c.id !== id);
  // Orphaned sites/visits go too, to keep the demo coherent.
  const siteIds = data.sites.filter((s) => s.customer_id === id).map((s) => s.id);
  data.sites = data.sites.filter((s) => s.customer_id !== id);
  data.visits = data.visits.filter((v) => !siteIds.includes(v.site_id));
  persist();
  return { ok: true };
}

export function upsertSite(input: Partial<Site> & { customer_id: string; name: string }): Site {
  const data = getData();
  if (input.id) {
    const s = data.sites.find((x) => x.id === input.id);
    if (s) {
      Object.assign(s, {
        customer_id: input.customer_id,
        name: input.name,
        address: input.address ?? s.address,
        lat: input.lat ?? s.lat,
        lng: input.lng ?? s.lng,
        frequency_days: input.frequency_days ?? s.frequency_days,
        default_duration_mins: input.default_duration_mins ?? s.default_duration_mins,
      });
      return s;
    }
  }
  const created: Site = {
    id: uid('site'),
    customer_id: input.customer_id,
    name: input.name,
    address: input.address ?? null,
    lat: input.lat ?? 53.34,
    lng: input.lng ?? -6.6,
    frequency_days: input.frequency_days ?? 14,
    default_duration_mins: input.default_duration_mins ?? 60,
    created_at: new Date().toISOString(),
  };
  data.sites.push(created);
  return created;
}

export function deleteSite(id: string): { ok: true } {
  const data = getData();
  data.sites = data.sites.filter((s) => s.id !== id);
  data.visits = data.visits.filter((v) => v.site_id !== id);
  persist();
  return { ok: true };
}

export function upsertCrew(input: Partial<Crew> & { name: string }): Crew {
  const data = getData();
  if (input.id) {
    const c = data.crews.find((x) => x.id === input.id);
    if (c) {
      Object.assign(c, {
        name: input.name,
        colour: input.colour ?? c.colour,
        depot_lat: input.depot_lat ?? c.depot_lat,
        depot_lng: input.depot_lng ?? c.depot_lng,
        working_day_mins: input.working_day_mins ?? c.working_day_mins,
      });
      return c;
    }
  }
  const created: Crew = {
    id: uid('crew'),
    name: input.name,
    colour: input.colour ?? '#3F7FBE',
    depot_lat: input.depot_lat ?? 53.402,
    depot_lng: input.depot_lng ?? -6.671,
    working_day_mins: input.working_day_mins ?? 480,
    created_at: new Date().toISOString(),
  };
  data.crews.push(created);
  return created;
}

export function deleteCrew(id: string): { ok: true } {
  const data = getData();
  data.crews = data.crews.filter((c) => c.id !== id);
  data.visits = data.visits.filter((v) => v.crew_id !== id);
  persist();
  return { ok: true };
}
