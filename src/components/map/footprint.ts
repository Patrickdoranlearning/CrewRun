// "Grab building" — click a building and pull its OpenStreetMap footprint as an
// editable polygon. Keyless via the Overpass API. Converts the OSM response to
// GeoJSON with osmtogeojson, then picks the polygon containing the click using
// Turf. Resilient: returns null on any failure so the editor stays usable.

import osmtogeojson from 'osmtogeojson';
import { booleanPointInPolygon, point as turfPoint } from '@turf/turf';
import type { Feature, Polygon } from 'geojson';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const TIMEOUT_MS = 12000;

/**
 * Fetch the building footprint at a clicked lng/lat. Returns a GeoJSON Polygon
 * Feature (coordinates only — caller supplies properties/label) or null.
 */
export async function grabFootprint(lng: number, lat: number): Promise<Polygon | null> {
  const query =
    `[out:json][timeout:20];` +
    `(way(around:25,${lat},${lng})["building"];);` +
    `(._;>;);out geom;`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(OVERPASS, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'text/plain' },
      body: query,
    });
    if (!res.ok) return null;
    const osm = await res.json();
    const gj = osmtogeojson(osm) as { features: Feature[] };

    const click = turfPoint([lng, lat]);
    const polygons = gj.features.filter(
      (f) => f.geometry?.type === 'Polygon',
    ) as Feature<Polygon>[];
    if (polygons.length === 0) return null;

    // Prefer the polygon that actually contains the click; else the first.
    const containing =
      polygons.find((f) => {
        try {
          return booleanPointInPolygon(click, f);
        } catch {
          return false;
        }
      }) ?? polygons[0];

    return containing.geometry ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
