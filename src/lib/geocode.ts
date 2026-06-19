// Address → lat/lng via OSM Nominatim (keyless). Used by the site form's
// "Find on map" action. We respect Nominatim's usage policy: a descriptive
// User-Agent-ish Referer is sent by the browser automatically, results are
// limited, and callers debounce. Never let a failure break the form — the
// boss can always type lat/lng by hand.

export interface GeocodeHit {
  lat: number;
  lng: number;
  label: string;
}

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const TIMEOUT_MS = 7000;

/**
 * Geocode a free-text address. Biased to Ireland (countrycodes=ie). Returns up
 * to `limit` hits, best first, or an empty array on any error/timeout.
 */
export async function geocode(query: string, limit = 5): Promise<GeocodeHit[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  const url =
    `${NOMINATIM}?format=json&addressdetails=0&countrycodes=ie&limit=${limit}` +
    `&q=${encodeURIComponent(q)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { lat: string; lon: string; display_name: string }[];
    return json
      .map((h) => ({
        lat: Number(h.lat),
        lng: Number(h.lon),
        label: h.display_name,
      }))
      .filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lng));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
