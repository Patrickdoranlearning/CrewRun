// In-memory demo data store, persisted to localStorage so a page refresh
// doesn't wipe state. This is the single source of truth for demo mode.
//
// It is intentionally framework-free (no React) so the api/* hooks can call
// into it the same way they'd call Supabase.

import type {
  AppNotification,
  Crew,
  Customer,
  Invoice,
  InvoiceLine,
  Site,
  SiteZone,
  Visit,
  VisitPhoto,
  ZoneType,
} from '../lib/types';
import { SAMPLE_BEFORE_JPEG, SAMPLE_AFTER_JPEG } from './samplePhotos';

// Bumped to v5 for Wave 4 (OPS layer: clock in/out actual times, before/after
// photos, in-app notifications). Reference data (crews/customers/sites) re-seeds
// with the new fields; user data (visits, zones, invoices, photos, notifications)
// persists. Old v1–v4 keys won't collide.
const STORAGE_KEY = 'crewrun.demo.v5';

export interface DemoData {
  crews: Crew[];
  customers: Customer[];
  sites: Site[];
  site_zones: SiteZone[];
  visits: Visit[];
  invoices: Invoice[];
  invoice_lines: InvoiceLine[];
  /** Phase 8: before/after photos (base64 data URLs in demo). */
  visit_photos: VisitPhoto[];
  /** Phase 10: in-app notification feed (crew completions). */
  notifications: AppNotification[];
  /** Phase 9: visitId → ISO timestamp a completion report was "sent" (demo). */
  reportSentAt: Record<string, string>;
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
      email: 'accounts@greenfieldsestates.ie',
      created_at: NOW,
    },
    {
      id: 'cust-kildare-cc',
      name: 'Kildare County Council',
      contact: 'Parks Dept · parks@kildarecoco.ie',
      email: 'parks@kildarecoco.ie',
      created_at: NOW,
    },
    {
      id: 'cust-carton',
      name: 'Carton Demesne Management',
      contact: 'Liam Brennan · 045 998 877',
      email: 'liam.brennan@cartondemesne.ie',
      created_at: NOW,
    },
    {
      id: 'cust-maynooth-uni',
      name: 'Maynooth University',
      contact: 'Grounds Office · grounds@mu.ie',
      email: 'grounds@mu.ie',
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
      price_per_visit: 120,
      eircode: 'W23 F2H6',
      w3w: 'lawn.crew.stripe',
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
      price_per_visit: 110,
      eircode: 'W23 A0H6',
      w3w: 'grand.house.front',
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
      price_per_visit: 75,
      eircode: 'W23 V970',
      w3w: 'castle.green.estate',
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
      price_per_visit: 55,
      eircode: 'W23 X291',
      w3w: 'park.river.walk',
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
      price_per_visit: 80,
      eircode: 'W91 KX02',
      w3w: 'town.park.naas',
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
      price_per_visit: 45,
      eircode: 'W91 T2X4',
      w3w: 'canal.green.bank',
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
      price_per_visit: 50,
      eircode: 'W91 PX03',
      w3w: 'village.main.green',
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
      price_per_visit: 48,
      eircode: 'W23 H6Y8',
      w3w: 'harbour.lawn.kilcock',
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
      price_per_visit: 65,
      eircode: 'W23 R8P5',
      w3w: 'mill.harbour.field',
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
      price_per_visit: 35,
      eircode: 'W23 KF52',
      w3w: 'verge.straffan.road',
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
    const date = weekday(dayIndex);
    // 'done' visits get realistic actual times: started near 09:00 + sequence
    // offset, ran a bit over/under their estimate so "actual vs estimated" shows.
    let actual_start_at: string | null = null;
    let actual_end_at: string | null = null;
    if (status === 'done') {
      const start = new Date(`${date}T08:30:00`);
      start.setMinutes(start.getMinutes() + (sequence - 1) * 70);
      const actualMins = Math.round(site.default_duration_mins * 1.1); // ran ~10% over
      const end = new Date(start.getTime() + actualMins * 60_000);
      actual_start_at = start.toISOString();
      actual_end_at = end.toISOString();
    }
    return {
      id,
      site_id,
      crew_id,
      date,
      sequence,
      est_duration_mins: site.default_duration_mins,
      status,
      notes,
      charge_amount: site.price_per_visit,
      actual_start_at,
      actual_end_at,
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

  // --- Historical completed visits (money layer) --------------------------
  // So the analytics dashboard has real revenue across weeks/months and the
  // invoicing screen has completed visits to bill. `daysAgo` is relative to
  // today; these land in prior weeks. All 'done', charge from the site price.
  let hist = 0;
  const h = (site_id: string, crew_id: string, daysAgo: number): Visit => {
    const site = sites.find((s) => s.id === site_id)!;
    hist += 1;
    const date = toISODate(daysAgoDate(daysAgo));
    const start = new Date(`${date}T09:15:00`);
    const actualMins = Math.round(site.default_duration_mins * 1.05);
    const end = new Date(start.getTime() + actualMins * 60_000);
    return {
      id: `seed-h${hist}`,
      site_id,
      crew_id,
      date,
      sequence: 1,
      est_duration_mins: site.default_duration_mins,
      status: 'done',
      notes: null,
      charge_amount: site.price_per_visit,
      actual_start_at: start.toISOString(),
      actual_end_at: end.toISOString(),
      created_at: NOW,
    };
  };

  const history: Visit[] = [
    // Last week
    h('site-maynooth-uni', 'crew-a', 7),
    h('site-carton', 'crew-a', 7),
    h('site-naas', 'crew-b', 8),
    h('site-celbridge', 'crew-a', 9),
    h('site-kilcock', 'crew-c', 10),
    h('site-sallins', 'crew-b', 11),
    // 2–3 weeks ago
    h('site-maynooth-uni', 'crew-a', 14),
    h('site-clane', 'crew-c', 15),
    h('site-leixlip', 'crew-b', 16),
    h('site-maynooth-town', 'crew-a', 18),
    h('site-straffan', 'crew-c', 21),
    h('site-carton', 'crew-b', 22),
    // ~1 month ago — billed on the seeded "paid" invoice (Greenfields)
    h('site-celbridge', 'crew-a', 30),
    h('site-leixlip', 'crew-b', 33),
    h('site-kilcock', 'crew-c', 36),
    h('site-maynooth-town', 'crew-a', 38),
    // 2 months ago — earlier-in-year revenue
    h('site-naas', 'crew-b', 60),
    h('site-maynooth-uni', 'crew-a', 62),
    h('site-clane', 'crew-c', 65),
  ];

  const allVisits = [...visits, ...history];

  // --- Seed invoices: one PAID (Greenfields, last month), one DRAFT --------
  // The paid invoice bills the ~1-month-ago Greenfields completed visits.
  const greenfieldsBilled = history.filter((vi) => {
    const s = sites.find((x) => x.id === vi.site_id);
    return s?.customer_id === 'cust-greenfields' && vi.date < toISODate(daysAgoDate(28));
  });
  const paidTotal = greenfieldsBilled.reduce((sum, vi) => sum + vi.charge_amount, 0);

  const invoices: Invoice[] = [
    {
      id: 'inv-seed-paid',
      customer_id: 'cust-greenfields',
      period_start: toISODate(daysAgoDate(45)),
      period_end: toISODate(daysAgoDate(28)),
      total: paidTotal,
      status: 'paid',
      created_at: daysAgoDate(26).toISOString(),
      sent_at: daysAgoDate(25).toISOString(),
    },
    {
      id: 'inv-seed-draft',
      customer_id: 'cust-kildare-cc',
      period_start: toISODate(daysAgoDate(21)),
      period_end: toISODate(daysAgoDate(1)),
      total: 0, // filled below from its lines
      status: 'draft',
      created_at: daysAgoDate(2).toISOString(),
      sent_at: null,
    },
  ];

  const invoice_lines: InvoiceLine[] = greenfieldsBilled.map((vi) => {
    const s = sites.find((x) => x.id === vi.site_id)!;
    return {
      id: `il-${vi.id}`,
      invoice_id: 'inv-seed-paid',
      visit_id: vi.id,
      description: `${s.name} — visit ${vi.date}`,
      amount: vi.charge_amount,
    };
  });

  // Draft invoice: bill Kildare CC completed visits in the last 3 weeks.
  const kildareBilled = history.filter((vi) => {
    const s = sites.find((x) => x.id === vi.site_id);
    return (
      s?.customer_id === 'cust-kildare-cc' &&
      vi.date >= toISODate(daysAgoDate(21)) &&
      vi.date <= toISODate(daysAgoDate(1))
    );
  });
  for (const vi of kildareBilled) {
    const s = sites.find((x) => x.id === vi.site_id)!;
    invoice_lines.push({
      id: `il-${vi.id}`,
      invoice_id: 'inv-seed-draft',
      visit_id: vi.id,
      description: `${s.name} — visit ${vi.date}`,
      amount: vi.charge_amount,
    });
  }
  invoices[1].total = kildareBilled.reduce((sum, vi) => sum + vi.charge_amount, 0);

  // --- Sample before/after photos (Phase 8) -------------------------------
  // Tiny inline JPEG data URLs so the galleries + report look populated on first
  // load. Attached to two already-'done' visits.
  const photoFor = (visitId: string): VisitPhoto[] => {
    const vi = allVisits.find((x) => x.id === visitId);
    const base = vi?.actual_end_at ?? NOW;
    return [
      {
        id: `photo-${visitId}-before`,
        visit_id: visitId,
        kind: 'before',
        data_url: SAMPLE_BEFORE_JPEG,
        taken_at: vi?.actual_start_at ?? base,
        created_at: NOW,
      },
      {
        id: `photo-${visitId}-after`,
        visit_id: visitId,
        kind: 'after',
        data_url: SAMPLE_AFTER_JPEG,
        taken_at: base,
        created_at: NOW,
      },
    ];
  };
  const visit_photos: VisitPhoto[] = [
    ...photoFor('seed-1'), // Kilcock Harbour Lawns (Mon, done)
    ...photoFor('seed-4'), // Naas Town Park (Mon, done)
  ];

  const notifications: AppNotification[] = [];

  return {
    crews,
    customers,
    sites,
    site_zones,
    visits: allVisits,
    invoices,
    invoice_lines,
    visit_photos,
    notifications,
    reportSentAt: {},
  };
}

/** A Date `n` days before today, at local noon. */
function daysAgoDate(n: number): Date {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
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
    // meaningful as the shape evolves; user data (visits, drawn zones,
    // invoices + their lines) persists. Invoices reference visit IDs, so they
    // ride along with the persisted visits to stay coherent.
    return {
      crews: fresh.crews,
      customers: fresh.customers,
      sites: fresh.sites,
      site_zones: Array.isArray(parsed.site_zones)
        ? (parsed.site_zones as SiteZone[])
        : fresh.site_zones,
      visits: Array.isArray(parsed.visits) ? (parsed.visits as Visit[]) : fresh.visits,
      invoices: Array.isArray(parsed.invoices)
        ? (parsed.invoices as Invoice[])
        : fresh.invoices,
      invoice_lines: Array.isArray(parsed.invoice_lines)
        ? (parsed.invoice_lines as InvoiceLine[])
        : fresh.invoice_lines,
      visit_photos: Array.isArray(parsed.visit_photos)
        ? (parsed.visit_photos as VisitPhoto[])
        : fresh.visit_photos,
      notifications: Array.isArray(parsed.notifications)
        ? (parsed.notifications as AppNotification[])
        : fresh.notifications,
      reportSentAt:
        parsed.reportSentAt && typeof parsed.reportSentAt === 'object'
          ? (parsed.reportSentAt as Record<string, string>)
          : fresh.reportSentAt,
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
      JSON.stringify({
        visits: data.visits,
        site_zones: data.site_zones,
        invoices: data.invoices,
        invoice_lines: data.invoice_lines,
        visit_photos: data.visit_photos,
        notifications: data.notifications,
        reportSentAt: data.reportSentAt,
      }),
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
