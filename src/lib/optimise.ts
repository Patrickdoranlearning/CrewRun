// Route optimisation — keyless. Uses the public OSRM demo "trip" service to
// solve a round-trip (start + end at the depot) through a crew's stops, and
// falls back to a local nearest-neighbour heuristic + haversine drive-time
// estimate whenever OSRM is slow, rate-limited, or down. The planner must
// NEVER break because a free service hiccupped.

export interface Stop {
  id: string;
  lat: number;
  lng: number;
}

export interface OptimiseStopsResult {
  /** Optimised order of the input stop ids (depot excluded). */
  orderedIds: string[];
  /** Round-trip drive time in minutes (depot → stops → depot). */
  driveMins: number;
  source: 'osrm' | 'fallback';
  /** Optional route geometry for drawing on a map. */
  routeCoords?: [number, number][];
}

const OSRM_BASE = 'https://router.project-osrm.org/trip/v1/driving/';
const OSRM_TIMEOUT_MS = 7000;
/** Rough average road speed for the straight-line fallback (km/h). */
const FALLBACK_KMH = 40;

/** Great-circle distance between two lng/lat points, in kilometres. */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Nearest-neighbour ordering starting and ending at the depot, plus a rough
 * round-trip drive-time estimate (straight-line distance ÷ FALLBACK_KMH).
 * Always succeeds — this is the safety net.
 */
function nearestNeighbour(
  depot: { lat: number; lng: number },
  stops: Stop[],
): OptimiseStopsResult {
  const remaining = [...stops];
  const ordered: Stop[] = [];
  let current = depot;
  while (remaining.length) {
    let bestIdx = 0;
    let bestKm = Infinity;
    remaining.forEach((s, i) => {
      const km = haversineKm(current, s);
      if (km < bestKm) {
        bestKm = km;
        bestIdx = i;
      }
    });
    const [next] = remaining.splice(bestIdx, 1);
    ordered.push(next);
    current = next;
  }

  // Total round-trip distance: depot → each stop → back to depot.
  let km = 0;
  let prev: { lat: number; lng: number } = depot;
  for (const s of ordered) {
    km += haversineKm(prev, s);
    prev = s;
  }
  km += haversineKm(prev, depot);

  const driveMins = Math.round((km / FALLBACK_KMH) * 60);
  const routeCoords: [number, number][] = [
    [depot.lng, depot.lat],
    ...ordered.map((s) => [s.lng, s.lat] as [number, number]),
    [depot.lng, depot.lat],
  ];

  return { orderedIds: ordered.map((s) => s.id), driveMins, source: 'fallback', routeCoords };
}

/**
 * Optimise stops as a round trip from the depot. Tries OSRM; on any failure
 * (network, timeout, non-OK, malformed) falls back to nearest-neighbour.
 *
 * OSRM "trip" with `source=first&roundtrip=true` fixes the depot as start/end.
 * `waypoints[].waypoint_index` gives the optimised visiting order; the depot is
 * index 0 in the input, so we map the remaining waypoints back to our stops.
 */
export async function optimiseStops(
  depot: { lat: number; lng: number },
  stops: Stop[],
): Promise<OptimiseStopsResult> {
  if (stops.length === 0) {
    return { orderedIds: [], driveMins: 0, source: 'fallback' };
  }
  // A single stop has only one possible order — skip the network round trip.
  if (stops.length === 1) {
    return nearestNeighbour(depot, stops);
  }

  // OSRM caps the public demo at ~12 coordinates; over that, go local.
  const coords = [depot, ...stops];
  if (coords.length > 12) {
    return nearestNeighbour(depot, stops);
  }

  const path = coords.map((c) => `${c.lng},${c.lat}`).join(';');
  const url =
    `${OSRM_BASE}${path}` +
    `?source=first&roundtrip=true&geometries=geojson&overview=full`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const json = (await res.json()) as {
      code?: string;
      trips?: { duration: number; geometry?: { coordinates: [number, number][] } }[];
      waypoints?: { waypoint_index: number; trips_index: number }[];
    };
    if (json.code !== 'Ok' || !json.trips?.length || !json.waypoints) {
      throw new Error('OSRM bad payload');
    }

    // Map each input coordinate to its position in the optimised trip.
    // Input index 0 is the depot; 1..n are our stops in input order.
    const order = json.waypoints
      .map((wp, inputIdx) => ({ inputIdx, pos: wp.waypoint_index }))
      .filter((w) => w.inputIdx !== 0) // drop the depot
      .sort((a, b) => a.pos - b.pos)
      .map((w) => stops[w.inputIdx - 1].id);

    const driveMins = Math.round(json.trips[0].duration / 60);
    const routeCoords = json.trips[0].geometry?.coordinates;

    // Guard against a degenerate mapping (shouldn't happen, but be safe).
    if (order.length !== stops.length) throw new Error('OSRM order mismatch');

    return { orderedIds: order, driveMins, source: 'osrm', routeCoords };
  } catch {
    return nearestNeighbour(depot, stops);
  } finally {
    clearTimeout(timer);
  }
}
