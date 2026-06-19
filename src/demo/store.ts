// In-memory demo data store, persisted to localStorage so a page refresh
// doesn't wipe state. This is the single source of truth for demo mode.
//
// It is intentionally framework-free (no React) so the api/* hooks can call
// into it the same way they'd call Supabase.

import type { Crew, Customer, Site, SiteZone, Visit, ZoneType } from '../lib/types';

// Bumped to v3 for Wave 2 (drawn zones now persist alongside visits).
// Old v1/v2 localStorage won't collide.
const STORAGE_KEY = 'crewrun.demo.v3';

export interface DemoData {
  crews: Crew[];
  customers: Customer[];
  sites: Site[];
  site_zones: SiteZone[];
  visits: Visit[];
}

const NOW = '2026-01-01T09:00:00.000Z';

// --- Date helpers for a "live" current-week seed --------------------------

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing `ref` (local). */
function mondayOf(ref: Date): Date {
  const d = new Date(ref);
  d.setHours(12, 0, 0, 0);
  const dow = d.getDay(); // 0=Sun..6=Sat
  const diff = (dow === 0 ? -6 : 1) - dow; // shift back to Monday
  d.setDate(d.getDate() + diff);
  return d;
}

/** Date `n` days after the Monday of this week. */
function weekday(n: number): string {
  const mon = mondayOf(new Date());
  mon.setDate(mon.getDate() + n);
  return toISODate(mon);
}

/**
 * Fresh seed: 3 crews, 4 customers, ~10 Kildare/Meath sites, one sample zone,
 * and ~18 visits spread across the current week (a couple already done) so the
 * planner and crew runs are populated on first load.
 */
export function seedData(): DemoData {
  const crews: Crew[] = [
    {
      id: 'crew-a',
      name: 'Crew A — Green',
      colour: '#2E8B57',
      depot_lat: 53.402,
      depot_lng: -6.671,
      working_day_mins: 480,
      created_at: NOW,
    },
    {
      id: 'crew-b',
      name: 'Crew B — Blue',
      colour: '#3F7FBE',
      depot_lat: 53.402,
      depot_lng: -6.671,
      working_day_mins: 480,
      created_at: NOW,
    },
    {
      id: 'crew-c',
      name: 'Crew C — Amber',
      colour: '#D98A2B',
      depot_lat: 53.402,
      depot_lng: -6.671,
      working_day_mins: 420,
      created_at: NOW,
    },
  ];

  const customers: Customer[] = [
    {
      id: 'cust-greenfields',
      name: 'Greenfields Estates',
      contact: 'Mary O’Connor · 086 123 4567',
      created_at: NOW,
    },
    {
      id: 'cust-kildare-cc',
      name: 'Kildare County Council',
      contact: 'Parks Dept · parks@kildarecoco.ie',
      created_at: NOW,
    },
    {
      id: 'cust-carton',
      name: 'Carton Demesne Management',
      contact: 'Liam Brennan · 045 998 877',
      created_at: NOW,
    },
    {
      id: 'cust-maynooth-uni',
      name: 'Maynooth University',
      contact: 'Grounds Office · grounds@mu.ie',
      created_at: NOW,
    },
  ];

  const sites: Site[] = [
    {
      id: 'site-maynooth-uni',
      customer_id: 'cust-maynooth-uni',
      name: 'Maynooth University — North Campus',
      address: 'North Campus, Maynooth, Co. Kildare',
      lat: 53.3845,
      lng: -6.6009,
      frequency_days: 7,
      default_duration_mins: 120,
      created_at: NOW,
    },
    {
      id: 'site-carton',
      customer_id: 'cust-carton',
      name: 'Carton House Front Lawns',
      address: 'Carton Demesne, Maynooth, Co. Kildare',
      lat: 53.3792,
      lng: -6.5664,
      frequency_days: 14,
      default_duration_mins: 150,
      created_at: NOW,
    },
    {
      id: 'site-celbridge',
      customer_id: 'cust-greenfields',
      name: 'Castletown Estate Lawns',
      address: 'Castletown, Celbridge, Co. Kildare',
      lat: 53.3389,
      lng: -6.5395,
      frequency_days: 14,
      default_duration_mins: 90,
      created_at: NOW,
    },
    {
      id: 'site-leixlip',
      customer_id: 'cust-greenfields',
      name: 'Leixlip Amenity Park',
      address: 'Captain’s Hill, Leixlip, Co. Kildare',
      lat: 53.3654,
      lng: -6.4889,
      frequency_days: 21,
      default_duration_mins: 60,
      created_at: NOW,
    },
    {
      id: 'site-naas',
      customer_id: 'cust-kildare-cc',
      name: 'Naas Town Park',
      address: 'Sallins Road, Naas, Co. Kildare',
      lat: 53.2186,
      lng: -6.6694,
      frequency_days: 21,
      default_duration_mins: 90,
      created_at: NOW,
    },
    {
      id: 'site-sallins',
      customer_id: 'cust-kildare-cc',
      name: 'Sallins Canal Green',
      address: 'Waterways, Sallins, Co. Kildare',
      lat: 53.2519,
      lng: -6.6669,
      frequency_days: 14,
      default_duration_mins: 45,
      created_at: NOW,
    },
    {
      id: 'site-clane',
      customer_id: 'cust-kildare-cc',
      name: 'Clane Village Green',
      address: 'Main Street, Clane, Co. Kildare',
      lat: 53.2933,
      lng: -6.6847,
      frequency_days: 14,
      default_duration_mins: 60,
      created_at: NOW,
    },
    {
      id: 'site-kilcock',
      customer_id: 'cust-greenfields',
      name: 'Kilcock Harbour Lawns',
      address: 'Harbour, Kilcock, Co. Kildare',
      lat: 53.4019,
      lng: -6.6708,
      frequency_days: 10,
      default_duration_mins: 50,
      created_at: NOW,
    },
    {
      id: 'site-maynooth-town',
      customer_id: 'cust-greenfields',
      name: 'Maynooth Harbour Field',
      address: 'Mill Street, Maynooth, Co. Kildare',
      lat: 53.3811,
      lng: -6.5921,
      frequency_days: 14,
      default_duration_mins: 75,
      created_at: NOW,
    },
    {
      id: 'site-straffan',
      customer_id: 'cust-carton',
      name: 'Straffan Village Verges',
      address: 'Straffan, Co. Kildare',
      lat: 53.3145,
      lng: -6.6101,
      frequency_days: 21,
      default_duration_mins: 40,
      created_at: NOW,
    },
  ];

  // Sample zones so the SiteZone shape + map render look real on first load.
  // One site (Maynooth) gets a full set (mow / no-go / feature / redline);
  // Carton gets a mow lawn — so two sites show zones out of the box.
  const zoneFeature = (
    label: string,
    type: ZoneType,
    geometry: GeoJSON.Geometry,
    notes: string | null = null,
  ): string =>
    JSON.stringify({
      type: 'Feature',
      properties: { label, zoneType: type, notes },
      geometry,
    });

  const site_zones: SiteZone[] = [
    {
      id: 'zone-sample-1',
      site_id: 'site-maynooth-uni',
      type: 'mow',
      label: 'Main quad lawn',
      notes: 'Stripe-cut, collect clippings.',
      geojson: zoneFeature('Main quad lawn', 'mow', {
        type: 'Polygon',
        coordinates: [
          [
            [-6.6014, 53.3848],
            [-6.6004, 53.3848],
            [-6.6004, 53.3842],
            [-6.6014, 53.3842],
            [-6.6014, 53.3848],
          ],
        ],
      }),
      created_at: NOW,
    },
    {
      id: 'zone-sample-2',
      site_id: 'site-maynooth-uni',
      type: 'no-go',
      label: 'Wildflower bed',
      notes: 'Do not cut — pollinator plot, leave until September.',
      geojson: zoneFeature('Wildflower bed', 'no-go', {
        type: 'Polygon',
        coordinates: [
          [
            [-6.6003, 53.3847],
            [-6.5999, 53.3847],
            [-6.5999, 53.3844],
            [-6.6003, 53.3844],
            [-6.6003, 53.3847],
          ],
        ],
      }),
      created_at: NOW,
    },
    {
      id: 'zone-sample-3',
      site_id: 'site-maynooth-uni',
      type: 'feature',
      label: 'Side gate',
      notes: 'Code 1942. Lock behind you.',
      geojson: zoneFeature('Side gate', 'feature', {
        type: 'Point',
        coordinates: [-6.6012, 53.3843],
      }),
      created_at: NOW,
    },
    {
      id: 'zone-sample-4',
      site_id: 'site-maynooth-uni',
      type: 'redline',
      label: 'Property edge',
      notes: 'Keep machinery this side of the line.',
      geojson: zoneFeature('Property edge', 'redline', {
        type: 'LineString',
        coordinates: [
          [-6.6015, 53.3841],
          [-6.6004, 53.3841],
          [-6.5998, 53.3843],
        ],
      }),
      created_at: NOW,
    },
    {
      id: 'zone-sample-5',
      site_id: 'site-carton',
      type: 'mow',
      label: 'Front lawn',
      notes: 'Box-cut, edges tidy for guests.',
      geojson: zoneFeature('Front lawn', 'mow', {
        type: 'Polygon',
        coordinates: [
          [
            [-6.5669, 53.3795],
            [-6.5659, 53.3795],
            [-6.5659, 53.3789],
            [-6.5669, 53.3789],
            [-6.5669, 53.3795],
          ],
        ],
      }),
      created_at: NOW,
    },
  ];

  // ~18 visits across Mon–Sat of the current week. weekday(0)=Mon..(5)=Sat.
  // A couple in the past of the week are 'done'.
  const v = (
    id: string,
    site_id: string,
    crew_id: string,
    dayIndex: number,
    sequence: number,
    status: Visit['status'] = 'planned',
    notes: string | null = null,
  ): Visit => {
    const site = sites.find((s) => s.id === site_id)!;
    return {
      id,
      site_id,
      crew_id,
      date: weekday(dayIndex),
      sequence,
      est_duration_mins: site.default_duration_mins,
      status,
      notes,
      created_at: NOW,
    };
  };

  const visits: Visit[] = [
    // Monday — Crew A (busy), Crew B
    v('seed-1', 'site-kilcock', 'crew-a', 0, 1, 'done'),
    v('seed-2', 'site-maynooth-uni', 'crew-a', 0, 2, 'done'),
    v('seed-3', 'site-carton', 'crew-a', 0, 3),
    v('seed-4', 'site-naas', 'crew-b', 0, 1, 'done'),
    v('seed-5', 'site-sallins', 'crew-b', 0, 2),
    // Tuesday — Crew A, Crew C
    v('seed-6', 'site-celbridge', 'crew-a', 1, 1),
    v('seed-7', 'site-leixlip', 'crew-a', 1, 2),
    v('seed-8', 'site-clane', 'crew-c', 1, 1),
    v('seed-9', 'site-straffan', 'crew-c', 1, 2),
    // Wednesday — Crew B (overloaded on purpose to exercise the bar)
    v('seed-10', 'site-maynooth-uni', 'crew-b', 2, 1),
    v('seed-11', 'site-carton', 'crew-b', 2, 2),
    v('seed-12', 'site-naas', 'crew-b', 2, 3),
    v('seed-13', 'site-maynooth-town', 'crew-b', 2, 4),
    // Thursday — Crew A, Crew C
    v('seed-14', 'site-sallins', 'crew-a', 3, 1),
    v('seed-15', 'site-clane', 'crew-a', 3, 2),
    v('seed-16', 'site-kilcock', 'crew-c', 3, 1),
    // Friday — Crew B
    v('seed-17', 'site-leixlip', 'crew-b', 4, 1),
    v('seed-18', 'site-celbridge', 'crew-b', 4, 2),
  ];

  return { crews, customers, sites, site_zones, visits };
}

function load(): DemoData {
  if (typeof localStorage === 'undefined') return seedData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const fresh = seedData();
    if (!raw) {
      save(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<DemoData>;
    // Reference data (crews/customers/sites) re-seeds so the demo stays
    // meaningful as the shape evolves; user-created visits AND drawn zones
    // persist (Wave 2 lets the boss draw + save zones).
    return {
      crews: fresh.crews,
      customers: fresh.customers,
      sites: fresh.sites,
      site_zones: Array.isArray(parsed.site_zones)
        ? (parsed.site_zones as SiteZone[])
        : fresh.site_zones,
      visits: Array.isArray(parsed.visits) ? (parsed.visits as Visit[]) : fresh.visits,
    };
  } catch {
    const seeded = seedData();
    save(seeded);
    return seeded;
  }
}

function save(data: DemoData): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ visits: data.visits, site_zones: data.site_zones }),
    );
  } catch {
    // Storage full / unavailable — keep running with in-memory copy only.
  }
}

// Singleton in-memory copy, hydrated from localStorage on first import.
let data: DemoData = load();

export function getData(): DemoData {
  return data;
}

export function persist(): void {
  save(data);
}

/** Wipe everything back to the seed and reload the page. */
export function resetDemoData(): void {
  data = seedData();
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  save(data);
}

export { STORAGE_KEY };
