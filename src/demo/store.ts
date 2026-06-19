// In-memory demo data store, persisted to localStorage so a page refresh
// doesn't wipe state. This is the single source of truth for demo mode.
//
// It is intentionally framework-free (no React) so the api/* hooks can call
// into it the same way they'd call Supabase.

import type { Crew, Customer, Site, Visit } from '../lib/types';

const STORAGE_KEY = 'crewrun.demo.v1';

export interface DemoData {
  crews: Crew[];
  customers: Customer[];
  sites: Site[];
  visits: Visit[];
}

const NOW = '2026-01-01T09:00:00.000Z';

/** Fresh seed: 1 crew, 1 customer with 3 Kildare sites, no visits yet. */
export function seedData(): DemoData {
  const crewId = 'crew-a';
  const customerId = 'cust-greenfields';

  const crews: Crew[] = [
    {
      id: crewId,
      name: 'Crew A',
      colour: '#3F7FBE',
      // Depot: Meadow Farm, Kilcock, Co. Kildare (approx).
      depot_lat: 53.4019,
      depot_lng: -6.6708,
      working_day_mins: 480,
      created_at: NOW,
    },
  ];

  const customers: Customer[] = [
    {
      id: customerId,
      name: 'Greenfields Estates',
      contact: 'Mary O’Connor · 086 123 4567',
      created_at: NOW,
    },
  ];

  const sites: Site[] = [
    {
      id: 'site-maynooth',
      customer_id: customerId,
      name: 'Maynooth University Grounds',
      address: 'North Campus, Maynooth, Co. Kildare',
      lat: 53.3845,
      lng: -6.6009,
      frequency_days: 14,
      default_duration_mins: 90,
      created_at: NOW,
    },
    {
      id: 'site-celbridge',
      customer_id: customerId,
      name: 'Castletown Estate Lawns',
      address: 'Castletown, Celbridge, Co. Kildare',
      lat: 53.3389,
      lng: -6.5395,
      frequency_days: 14,
      default_duration_mins: 60,
      created_at: NOW,
    },
    {
      id: 'site-naas',
      customer_id: customerId,
      name: 'Naas Town Park',
      address: 'Sallins Road, Naas, Co. Kildare',
      lat: 53.2186,
      lng: -6.6694,
      frequency_days: 21,
      default_duration_mins: 75,
      created_at: NOW,
    },
  ];

  return { crews, customers, sites, visits: [] };
}

function load(): DemoData {
  if (typeof localStorage === 'undefined') return seedData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = seedData();
      save(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as DemoData;
    // Always re-seed reference data (crews/customers/sites) so demo stays
    // meaningful even if the schema evolves; only visits are user-created.
    const fresh = seedData();
    return {
      crews: fresh.crews,
      customers: fresh.customers,
      sites: fresh.sites,
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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
  save(data);
}

export { STORAGE_KEY };
