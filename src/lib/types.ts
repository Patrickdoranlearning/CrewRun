// Hand-written domain types for the spine.
// Replace/augment with Supabase-generated types (`supabase gen types typescript`)
// once the project exists.

export type Role = 'admin' | 'crew';
export type VisitStatus = 'planned' | 'done' | 'skipped';
/**
 * Zone kinds drawn over a site's satellite map.
 * - mow:     green polygon — "do this".
 * - no-go:   red polygon — "leave this".
 * - feature: point pin — a gate, dog, water tap…
 * - redline: red LineString (PLAN-EXPANSION Phase 11) — a boundary / edge line.
 */
export type ZoneType = 'mow' | 'no-go' | 'feature' | 'redline';

export interface Profile {
  id: string;
  name: string | null;
  email: string | null;
  role: Role;
  crew_id: string | null;
  created_at: string;
}

export interface Crew {
  id: string;
  name: string;
  colour: string | null;
  depot_lat: number | null;
  depot_lng: number | null;
  working_day_mins: number;
  created_at: string;
}

export interface Customer {
  id: string;
  name: string;
  contact: string | null;
  /** Recipient for invoices / reports (PLAN-EXPANSION §2). */
  email: string | null;
  created_at: string;
}

export interface Site {
  id: string;
  customer_id: string;
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  frequency_days: number;
  default_duration_mins: number;
  /** Money layer (Phase 7): what we charge per completed visit, € . */
  price_per_visit: number;
  /** Irish postcode. */
  eircode: string | null;
  /** what3words address (e.g. "filled.count.soap"), no API call needed. */
  w3w: string | null;
  created_at: string;
}

/**
 * Map zone for a site — Wave 2 wires up drawing. Kept here so the data shape is
 * exercised now (one sample seeded). `geojson` is a stringified GeoJSON Feature.
 */
export interface SiteZone {
  id: string;
  site_id: string;
  type: ZoneType;
  geojson: string;
  label: string | null;
  notes: string | null;
  created_at: string;
}

export interface Visit {
  id: string;
  site_id: string;
  crew_id: string;
  date: string; // YYYY-MM-DD
  sequence: number;
  est_duration_mins: number;
  status: VisitStatus;
  notes: string | null;
  /** Money layer (Phase 7): defaults from site.price_per_visit at plan time, overridable. */
  charge_amount: number;
  /** Phase 8: crew clock-in / clock-out (ISO). null until the crew starts / finishes. */
  actual_start_at: string | null;
  actual_end_at: string | null;
  created_at: string;
}

/**
 * Phase 8: a before/after photo attached to a visit.
 *
 * In demo mode `data_url` holds a (compressed) base64 JPEG so everything works
 * with no backend. In production this maps to a Supabase Storage object —
 * `data_url` becomes a `storage_path` and the UI reads a signed URL.
 * TODO(real backend): swap `data_url` for `storage_path` + signed-URL fetch.
 */
export type PhotoKind = 'before' | 'after';

export interface VisitPhoto {
  id: string;
  visit_id: string;
  kind: PhotoKind;
  /** Compressed base64 data URL in demo; Supabase Storage `storage_path` in prod. */
  data_url: string;
  taken_at: string;
  created_at: string;
}

// --- Live status + notifications (Phase 10) --------------------------------

/**
 * An in-app notification surfaced in the admin shell (bell + toast). Persisted
 * in the demo store. Real path: a Postgres `notifications` table fed by the
 * mark_visit RPC + delivered over Supabase Realtime / web push.
 */
export interface AppNotification {
  id: string;
  kind: 'visit_done' | 'visit_skipped';
  visit_id: string;
  title: string;
  body: string;
  created_at: string;
  read: boolean;
}

/** Visit joined with its site (for run / planner lists). */
export interface VisitWithSite extends Visit {
  site:
    | (Pick<
        Site,
        'id' | 'name' | 'address' | 'lat' | 'lng' | 'customer_id' | 'eircode' | 'w3w'
      > & {
        customer_name?: string | null;
      })
    | null;
}

// --- Money layer (Phase 7): invoices ---------------------------------------

export type InvoiceStatus = 'draft' | 'sent' | 'paid';

export interface Invoice {
  id: string;
  customer_id: string;
  period_start: string; // YYYY-MM-DD
  period_end: string; // YYYY-MM-DD
  total: number;
  status: InvoiceStatus;
  created_at: string;
  sent_at: string | null;
}

export interface InvoiceLine {
  id: string;
  invoice_id: string;
  visit_id: string;
  description: string;
  amount: number;
}

/** Invoice joined with its lines + customer name (for the invoice list / PDF). */
export interface InvoiceWithLines extends Invoice {
  customer_name: string | null;
  customer_email: string | null;
  lines: InvoiceLine[];
}

// --- Conflict engine result shapes ----------------------------------------

/** Extra context the UI can render alongside a warning. */
export interface ConflictDetail {
  /** Rule 3: the date of the clashing visit and how many days apart. */
  otherDate?: string;
  daysApart?: number;
  frequencyDays?: number;
  /** Rule 4: minutes already booked, this job, the cap. */
  bookedMins?: number;
  jobMins?: number;
  driveMins?: number;
  workingDayMins?: number;
}

export type PlanVisitResult =
  | { ok: true; visit: Visit }
  | {
      ok: false;
      kind: 'block';
      code: 'site_already_scheduled';
      message: string;
    }
  | {
      ok: false;
      kind: 'warn';
      code: 'visited_too_soon' | 'day_overloaded';
      message: string;
      detail: ConflictDetail;
    };

/** Totals for one crew on one date — drives the day-total bar. */
export interface DaySummary {
  crewId: string;
  date: string;
  jobMins: number;
  driveMins: number; // Wave 2 fills this in via optimiseRun; 0 until run.
  totalMins: number;
  count: number;
  workingDayMins: number;
  overloaded: boolean;
}

// --- Route optimisation (Wave 2) ------------------------------------------

/**
 * Result of optimising a crew's day. `orderedVisitIds` is the new stop order
 * (already persisted to `sequence`); `driveMins` is the round-trip drive time
 * from the depot and back. `source` records whether the real OSRM service
 * answered or we fell back to a local nearest-neighbour estimate.
 */
export interface OptimiseResult {
  crewId: string;
  date: string;
  orderedVisitIds: string[];
  driveMins: number;
  source: 'osrm' | 'fallback';
  /** Optional round-trip route geometry (GeoJSON LineString coords) for display. */
  routeCoords?: [number, number][];
}

// --- Analytics (Phase 7) ---------------------------------------------------

/** A named slice with a money + count total (revenue by crew / by customer). */
export interface RevenueSlice {
  id: string;
  label: string;
  colour?: string | null;
  revenue: number;
  visits: number;
}

/** One point on the revenue time-series (revenue by day). */
export interface RevenuePoint {
  date: string; // YYYY-MM-DD
  label: string; // short display label e.g. "Mon 12"
  revenue: number;
  visits: number;
}

export interface AnalyticsSummary {
  revenueWeek: number;
  revenueMonth: number;
  revenueYear: number;
  visitsCompleted: number; // all-time completed
  avgCharge: number; // avg charge per completed visit
  byCrew: RevenueSlice[];
  byCustomer: RevenueSlice[];
  series: RevenuePoint[]; // last ~12 weeks of daily revenue
}
