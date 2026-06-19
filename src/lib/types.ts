// Hand-written domain types for the spine.
// Replace/augment with Supabase-generated types (`supabase gen types typescript`)
// once the project exists. Kept minimal — only what Phase 0/1 touches.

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
  site: Pick<Site, 'id' | 'name' | 'address' | 'lat' | 'lng'> | null;
}

/** Shape returned by the plan_visit RPC. */
export type PlanVisitResult =
  | { ok: true; visit: Visit }
  | { ok: false; block: string; message: string }
  | { ok: false; warn: string; message: string };
