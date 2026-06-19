// Hand-written domain types for the spine.
// Replace/augment with Supabase-generated types (`supabase gen types typescript`)
// once the project exists.

export type Role = 'admin' | 'crew';
export type VisitStatus = 'planned' | 'done' | 'skipped';
export type ZoneType = 'mow' | 'no-go' | 'feature';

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
  created_at: string;
}

/** Visit joined with its site (for run / planner lists). */
export interface VisitWithSite extends Visit {
  site:
    | (Pick<Site, 'id' | 'name' | 'address' | 'lat' | 'lng' | 'customer_id'> & {
        customer_name?: string | null;
      })
    | null;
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
  driveMins: number; // Wave 2 fills this in; 0 for now.
  totalMins: number;
  count: number;
  workingDayMins: number;
  overloaded: boolean;
}
