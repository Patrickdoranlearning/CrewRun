// Demo data layer — same function surface the real Supabase api/* hooks rely
// on, but backed by the in-memory store. This is the demo equivalent of the
// plan_visit / mark_visit RPCs plus the list queries and admin CRUD.

import type {
  AnalyticsSummary,
  AppNotification,
  Crew,
  Customer,
  DaySummary,
  Invoice,
  InvoiceLine,
  InvoiceStatus,
  InvoiceWithLines,
  OptimiseResult,
  PhotoKind,
  PlanVisitResult,
  RevenuePoint,
  RevenueSlice,
  Site,
  SiteZone,
  Visit,
  VisitPhoto,
  VisitStatus,
  VisitWithSite,
} from '../lib/types';
import { getData, persist } from './store';
import { publish } from './events';
import { optimiseStops } from '../lib/optimise';
import { addDays, dayLabel, mondayOf, today } from '../lib/dates';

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
          eircode: s.eircode,
          w3w: s.w3w,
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
  /** Money layer: € charge for this visit. Defaults from site.price_per_visit. */
  chargeAmount?: number;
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
    charge_amount: input.chargeAmount ?? site?.price_per_visit ?? 0,
    actual_start_at: null,
    actual_end_at: null,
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
    const wasDone = visit.status === 'done';
    visit.status = status;
    if (note !== undefined) visit.notes = note;

    // Phase 8: marking done auto-stamps the clock-out if the crew never tapped
    // "Finish job". Re-opening (planned/skipped) clears the end stamp.
    if (status === 'done') {
      if (!visit.actual_end_at) visit.actual_end_at = new Date().toISOString();
    } else if (status === 'planned' || status === 'skipped') {
      visit.actual_end_at = null;
    }

    persist();

    // Phase 10: a fresh completion raises an in-app notification + live event.
    if (status === 'done' && !wasDone) {
      raiseCompletionNotification(visit);
    }
    publish({ type: 'visit-changed', visitId });
  }
  return { ok: true };
}

// --- Time tracking: clock in / out (Phase 8) -------------------------------
// The real path is a `clock_visit` RPC (crews never UPDATE visits directly);
// demo mutates the store. TODO(real backend): mark_visit-style RPC writing
// actual_start_at / actual_end_at under RLS.

/** Crew taps "Start job" → stamps actual_start_at (idempotent). */
export function clockInVisit(visitId: string): { ok: true } {
  const data = getData();
  const v = data.visits.find((x) => x.id === visitId);
  if (v && !v.actual_start_at) {
    v.actual_start_at = new Date().toISOString();
    persist();
    publish({ type: 'visit-changed', visitId });
  }
  return { ok: true };
}

/** Crew taps "Finish job" → stamps actual_end_at (idempotent). */
export function clockOutVisit(visitId: string): { ok: true } {
  const data = getData();
  const v = data.visits.find((x) => x.id === visitId);
  if (v) {
    if (!v.actual_start_at) v.actual_start_at = new Date().toISOString();
    v.actual_end_at = new Date().toISOString();
    persist();
    publish({ type: 'visit-changed', visitId });
  }
  return { ok: true };
}

// --- Visit photos (Phase 8) ------------------------------------------------
// Demo stores compressed base64 data URLs in the store. TODO(real backend):
// upload the compressed Blob to Supabase Storage (`visit-photos` bucket) and
// store a `storage_path`; the gallery reads time-limited signed URLs.

export function listPhotos(visitId: string): VisitPhoto[] {
  return getData()
    .visit_photos.filter((p) => p.visit_id === visitId)
    .sort((a, b) => a.taken_at.localeCompare(b.taken_at));
}

export function addPhoto(input: {
  visitId: string;
  kind: PhotoKind;
  dataUrl: string;
}): VisitPhoto {
  const data = getData();
  const now = new Date().toISOString();
  const photo: VisitPhoto = {
    id: uid('photo'),
    visit_id: input.visitId,
    kind: input.kind,
    data_url: input.dataUrl,
    taken_at: now,
    created_at: now,
  };
  data.visit_photos.push(photo);
  persist();
  publish({ type: 'photos-changed', visitId: input.visitId });
  return photo;
}

export function deletePhoto(photoId: string): { ok: true } {
  const data = getData();
  const p = data.visit_photos.find((x) => x.id === photoId);
  data.visit_photos = data.visit_photos.filter((x) => x.id !== photoId);
  persist();
  if (p) publish({ type: 'photos-changed', visitId: p.visit_id });
  return { ok: true };
}

/**
 * Phase 9: assemble everything a completion report needs for one visit —
 * site, customer, crew, actual time on site, notes, and before/after photos.
 * Pure read from the store; the real path would be a single SQL view / RPC.
 */
export interface VisitReport {
  visit: VisitWithSite;
  crewName: string | null;
  customerName: string | null;
  customerEmail: string | null;
  photos: VisitPhoto[];
  /** Whether a (demo) report email has been "sent" to the customer. */
  sentAt: string | null;
}

export function getVisitReport(visitId: string): VisitReport | null {
  const data = getData();
  const v = data.visits.find((x) => x.id === visitId);
  if (!v) return null;
  const joined = joinSite(v);
  const crew = data.crews.find((c) => c.id === v.crew_id);
  const site = data.sites.find((s) => s.id === v.site_id);
  const cust = site ? data.customers.find((c) => c.id === site.customer_id) : null;
  return {
    visit: joined,
    crewName: crew?.name ?? null,
    customerName: cust?.name ?? null,
    customerEmail: cust?.email ?? null,
    photos: listPhotos(visitId),
    sentAt: data.reportSentAt[visitId] ?? null,
  };
}

/**
 * "Send" a completion report (demo): just records that it was sent so the UI can
 * confirm. NO real email — Resend needs a key.
 * TODO(real backend): invoke a `send-report` edge function that renders the PDF
 * server-side and emails the customer via Resend (EU region).
 */
export function markReportSent(visitId: string): { ok: true; sentAt: string } {
  const data = getData();
  const sentAt = new Date().toISOString();
  data.reportSentAt[visitId] = sentAt;
  persist();
  return { ok: true, sentAt };
}

/**
 * Phase 9: a site's visit history — every visit for the site (newest first)
 * joined with crew name, actual time on site, charge, and photo count, plus a
 * flag for whether a report has been sent. Surfaces data that already exists.
 */
export interface SiteHistoryRow {
  visit: VisitWithSite;
  crewName: string | null;
  actualMins: number | null;
  photoCount: number;
  reportSent: boolean;
}

export function listSiteHistory(siteId: string): SiteHistoryRow[] {
  const data = getData();
  return data.visits
    .filter((v) => v.site_id === siteId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.sequence - a.sequence)
    .map((v) => {
      const crew = data.crews.find((c) => c.id === v.crew_id);
      const actualMins =
        v.actual_start_at && v.actual_end_at
          ? Math.max(
              0,
              Math.round(
                (new Date(v.actual_end_at).getTime() -
                  new Date(v.actual_start_at).getTime()) /
                  60_000,
              ),
            )
          : null;
      return {
        visit: joinSite(v),
        crewName: crew?.name ?? null,
        actualMins,
        photoCount: data.visit_photos.filter((p) => p.visit_id === v.id).length,
        reportSent: !!data.reportSentAt[v.id],
      };
    });
}

/** Photo counts for a visit (planner card badge). */
export function photoCounts(visitId: string): { before: number; after: number; total: number } {
  const photos = getData().visit_photos.filter((p) => p.visit_id === visitId);
  const before = photos.filter((p) => p.kind === 'before').length;
  const after = photos.filter((p) => p.kind === 'after').length;
  return { before, after, total: photos.length };
}

// --- Notifications (Phase 10) ----------------------------------------------
// In-app feed persisted in the store + raised over the event bus for toasts.
// TODO(real backend): a `notifications` table fed by the mark_visit RPC,
// delivered over Supabase Realtime; web push / admin email via an edge function.

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IE', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function raiseCompletionNotification(visit: Visit): void {
  const data = getData();
  const site = data.sites.find((s) => s.id === visit.site_id);
  const crew = data.crews.find((c) => c.id === visit.crew_id);
  const note: AppNotification = {
    id: uid('ntf'),
    kind: 'visit_done',
    visit_id: visit.id,
    title: 'Visit completed',
    body: `${crew?.name ?? 'A crew'} completed ${site?.name ?? 'a site'} · ${timeLabel(
      visit.actual_end_at ?? new Date().toISOString(),
    )}`,
    created_at: new Date().toISOString(),
    read: false,
  };
  data.notifications.unshift(note);
  // Keep the feed bounded.
  if (data.notifications.length > 50) data.notifications.length = 50;
  persist();
  publish({ type: 'notification', notification: note });
}

/** Recent notifications, newest first. */
export function listNotifications(): AppNotification[] {
  return [...getData().notifications].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function markNotificationsRead(): { ok: true } {
  const data = getData();
  for (const n of data.notifications) n.read = true;
  persist();
  return { ok: true };
}

export function clearNotifications(): { ok: true } {
  const data = getData();
  data.notifications = [];
  persist();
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

/** Money layer: change a visit's € charge (overrides the site default). */
export function changeVisitCharge(visitId: string, amount: number): { ok: true } {
  const data = getData();
  const v = data.visits.find((x) => x.id === visitId);
  if (v) {
    v.charge_amount = Math.max(0, Math.round(amount * 100) / 100);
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
      if (input.email !== undefined) c.email = input.email;
      return c;
    }
  }
  const created: Customer = {
    id: uid('cust'),
    name: input.name,
    contact: input.contact ?? null,
    email: input.email ?? null,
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
        price_per_visit: input.price_per_visit ?? s.price_per_visit,
        eircode: input.eircode !== undefined ? input.eircode : s.eircode,
        w3w: input.w3w !== undefined ? input.w3w : s.w3w,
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
    price_per_visit: input.price_per_visit ?? 0,
    eircode: input.eircode ?? null,
    w3w: input.w3w ?? null,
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

// --- Analytics (Phase 7) --------------------------------------------------
// All computed client-side from the store; the real path would be Postgres
// aggregates (a `revenue_summary` view / RPC). TODO(real backend): replace the
// in-memory rollups below with SQL aggregates so big histories stay fast.

/**
 * Roll up completed visits into the analytics dashboard's KPIs + chart data.
 * Revenue = sum of `charge_amount` over visits with status 'done'.
 */
export function analyticsSummary(): AnalyticsSummary {
  const { visits, sites, customers, crews } = getData();
  const done = visits.filter((v) => v.status === 'done');

  const todayISO = today();
  const weekStart = mondayOf(todayISO);
  const monthStart = todayISO.slice(0, 8) + '01';
  const yearStart = todayISO.slice(0, 4) + '-01-01';

  let revenueWeek = 0;
  let revenueMonth = 0;
  let revenueYear = 0;
  let total = 0;

  const crewMap = new Map<string, RevenueSlice>();
  const custMap = new Map<string, RevenueSlice>();
  const dayMap = new Map<string, { revenue: number; visits: number }>();

  const siteById = new Map(sites.map((s) => [s.id, s]));
  const custById = new Map(customers.map((c) => [c.id, c]));
  const crewById = new Map(crews.map((c) => [c.id, c]));

  for (const v of done) {
    const amt = v.charge_amount ?? 0;
    total += amt;
    if (v.date >= weekStart) revenueWeek += amt;
    if (v.date >= monthStart) revenueMonth += amt;
    if (v.date >= yearStart) revenueYear += amt;

    // By crew
    const crew = crewById.get(v.crew_id);
    const cKey = v.crew_id;
    const cSlice = crewMap.get(cKey) ?? {
      id: cKey,
      label: crew?.name ?? 'Unknown crew',
      colour: crew?.colour ?? null,
      revenue: 0,
      visits: 0,
    };
    cSlice.revenue += amt;
    cSlice.visits += 1;
    crewMap.set(cKey, cSlice);

    // By customer (via site)
    const site = siteById.get(v.site_id);
    const custId = site?.customer_id ?? 'unknown';
    const cust = custById.get(custId);
    const custSlice = custMap.get(custId) ?? {
      id: custId,
      label: cust?.name ?? 'Unknown customer',
      revenue: 0,
      visits: 0,
    };
    custSlice.revenue += amt;
    custSlice.visits += 1;
    custMap.set(custId, custSlice);

    // Daily series bucket
    const dKey = v.date;
    const bucket = dayMap.get(dKey) ?? { revenue: 0, visits: 0 };
    bucket.revenue += amt;
    bucket.visits += 1;
    dayMap.set(dKey, bucket);
  }

  // Build a continuous daily series for the last ~12 weeks (84 days) so the
  // chart has a clean x-axis even on empty days.
  const series: RevenuePoint[] = [];
  for (let i = 83; i >= 0; i--) {
    const date = addDays(todayISO, -i);
    const bucket = dayMap.get(date);
    const { name, num } = dayLabel(date);
    series.push({
      date,
      label: `${name} ${num}`,
      revenue: bucket?.revenue ?? 0,
      visits: bucket?.visits ?? 0,
    });
  }

  const byCrew = [...crewMap.values()].sort((a, b) => b.revenue - a.revenue);
  const byCustomer = [...custMap.values()].sort((a, b) => b.revenue - a.revenue);

  return {
    revenueWeek,
    revenueMonth,
    revenueYear,
    visitsCompleted: done.length,
    avgCharge: done.length ? total / done.length : 0,
    byCrew,
    byCustomer,
    series,
  };
}

// --- Invoicing (Phase 7) --------------------------------------------------
// Demo creates invoices + lines in the store. The real path would be an RPC
// (`generate_invoice`) + an edge function for server-side PDF render and a
// `pdf_path` in storage. TODO(real backend): persist via Supabase, render PDF
// server-side, email via Resend (PLAN-EXPANSION §"Hardest bits").

function joinInvoice(inv: Invoice): InvoiceWithLines {
  const data = getData();
  const cust = data.customers.find((c) => c.id === inv.customer_id) ?? null;
  const lines = data.invoice_lines.filter((l) => l.invoice_id === inv.id);
  return {
    ...inv,
    customer_name: cust?.name ?? null,
    customer_email: cust?.email ?? null,
    lines,
  };
}

/** All invoices, newest first, joined with customer + lines. */
export function listInvoices(): InvoiceWithLines[] {
  return [...getData().invoices]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(joinInvoice);
}

export function getInvoice(id: string): InvoiceWithLines | null {
  const inv = getData().invoices.find((i) => i.id === id);
  return inv ? joinInvoice(inv) : null;
}

/**
 * A customer's COMPLETED visits in [start, end] that aren't already on an
 * invoice — the billable lines for a new invoice. Joined with site for display.
 */
export function billableVisits(
  customerId: string,
  start: string,
  end: string,
): VisitWithSite[] {
  const data = getData();
  const billed = new Set(data.invoice_lines.map((l) => l.visit_id));
  const siteIds = new Set(
    data.sites.filter((s) => s.customer_id === customerId).map((s) => s.id),
  );
  return data.visits
    .filter(
      (v) =>
        v.status === 'done' &&
        siteIds.has(v.site_id) &&
        v.date >= start &&
        v.date <= end &&
        !billed.has(v.id),
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(joinSite);
}

/**
 * Generate an invoice + one line per billable visit. Returns the joined invoice.
 * `excludeVisitIds` drops those visits from the invoice only, and `overrides`
 * tweaks a line's description/amount for this invoice only — the visits stay
 * `done` in the schedule and (if excluded) remain billable on a future invoice.
 */
export function generateInvoice(input: {
  customerId: string;
  start: string;
  end: string;
  excludeVisitIds?: string[];
  overrides?: Record<string, { description?: string; amount?: number }>;
}): InvoiceWithLines {
  const data = getData();
  const excluded = new Set(input.excludeVisitIds ?? []);
  const overrides = input.overrides ?? {};
  const lines = billableVisits(input.customerId, input.start, input.end).filter(
    (v) => !excluded.has(v.id),
  );
  const invId = uid('inv');
  const amountFor = (v: VisitWithSite) => overrides[v.id]?.amount ?? v.charge_amount ?? 0;
  const total = lines.reduce((sum, v) => sum + amountFor(v), 0);

  const invoice: Invoice = {
    id: invId,
    customer_id: input.customerId,
    period_start: input.start,
    period_end: input.end,
    total,
    status: 'draft',
    created_at: new Date().toISOString(),
    sent_at: null,
  };
  const invLines: InvoiceLine[] = lines.map((v) => ({
    id: uid('il'),
    invoice_id: invId,
    visit_id: v.id,
    description:
      overrides[v.id]?.description?.trim() || `${v.site?.name ?? 'Site'} — visit ${v.date}`,
    amount: amountFor(v),
  }));

  data.invoices.push(invoice);
  data.invoice_lines.push(...invLines);
  persist();
  return joinInvoice(invoice);
}

/** Mark an invoice draft / sent / paid (stamps sent_at when moving to sent). */
export function setInvoiceStatus(id: string, status: InvoiceStatus): { ok: true } {
  const data = getData();
  const inv = data.invoices.find((i) => i.id === id);
  if (inv) {
    inv.status = status;
    if (status === 'sent' && !inv.sent_at) inv.sent_at = new Date().toISOString();
    persist();
  }
  return { ok: true };
}

export function deleteInvoice(id: string): { ok: true } {
  const data = getData();
  data.invoices = data.invoices.filter((i) => i.id !== id);
  data.invoice_lines = data.invoice_lines.filter((l) => l.invoice_id !== id);
  persist();
  return { ok: true };
}
