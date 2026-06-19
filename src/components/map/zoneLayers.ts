// Renders a site's saved zones as styled MapLibre layers (read-only display).
// Used by the crew job-detail map and as the static base under the editor's
// draw layer. Parses each SiteZone's stored GeoJSON Feature into typed Features
// grouped by geometry kind, then paints mow/no-go fills, redline lines, and
// feature pins in brand colours.

import type { Map as MLMap, GeoJSONSource } from 'maplibre-gl';
import type { Feature, FeatureCollection } from 'geojson';
import type { SiteZone } from '../../lib/types';
import { ZONE_COLOURS } from './mapStyle';

const SRC_POLY = 'zones-polygons';
const SRC_LINE = 'zones-lines';
const SRC_POINT = 'zones-points';

/** Safely parse a SiteZone's stored GeoJSON, tagging it with its zone type. */
function toFeature(zone: SiteZone): Feature | null {
  try {
    const parsed = JSON.parse(zone.geojson) as Feature;
    if (!parsed || !parsed.geometry) return null;
    return {
      ...parsed,
      properties: {
        ...(parsed.properties ?? {}),
        zoneType: zone.type,
        label: zone.label ?? (parsed.properties?.label as string | undefined) ?? '',
        zoneId: zone.id,
      },
    };
  } catch {
    return null;
  }
}

function emptyFC(): FeatureCollection {
  return { type: 'FeatureCollection', features: [] };
}

/**
 * Add the zone sources + layers to a loaded map. Idempotent-ish: call
 * `updateZoneLayers` afterwards (and on changes) to set the data.
 */
export function addZoneLayers(map: MLMap): void {
  if (map.getSource(SRC_POLY)) return; // already added

  map.addSource(SRC_POLY, { type: 'geojson', data: emptyFC() });
  map.addSource(SRC_LINE, { type: 'geojson', data: emptyFC() });
  map.addSource(SRC_POINT, { type: 'geojson', data: emptyFC() });

  // Polygon fills (mow green, no-go red) keyed off zoneType.
  map.addLayer({
    id: 'zones-fill',
    type: 'fill',
    source: SRC_POLY,
    paint: {
      'fill-color': [
        'match',
        ['get', 'zoneType'],
        'mow',
        ZONE_COLOURS.mow,
        'no-go',
        ZONE_COLOURS['no-go'],
        '#888888',
      ],
      'fill-opacity': 0.35,
    },
  });
  map.addLayer({
    id: 'zones-fill-outline',
    type: 'line',
    source: SRC_POLY,
    paint: {
      'line-color': [
        'match',
        ['get', 'zoneType'],
        'mow',
        ZONE_COLOURS.mow,
        'no-go',
        ZONE_COLOURS['no-go'],
        '#888888',
      ],
      'line-width': 2,
    },
  });

  // Red-line LineStrings.
  map.addLayer({
    id: 'zones-line',
    type: 'line',
    source: SRC_LINE,
    paint: {
      'line-color': ZONE_COLOURS.redline,
      'line-width': 3,
      'line-dasharray': [2, 1],
    },
  });

  // Feature pins (circle markers — no sprite needed, keyless).
  map.addLayer({
    id: 'zones-point',
    type: 'circle',
    source: SRC_POINT,
    paint: {
      'circle-radius': 7,
      'circle-color': ZONE_COLOURS.feature,
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 2,
    },
  });

  // Labels for all zone kinds.
  map.addLayer({
    id: 'zones-labels',
    type: 'symbol',
    source: SRC_POINT,
    layout: {
      'text-field': ['get', 'label'],
      'text-size': 11,
      'text-offset': [0, 1.2],
      'text-anchor': 'top',
    },
    paint: {
      'text-color': '#ffffff',
      'text-halo-color': '#000000',
      'text-halo-width': 1.2,
    },
  });
}

/** Push the current zones into the layer sources. Safe to call repeatedly. */
export function updateZoneLayers(map: MLMap, zones: SiteZone[]): void {
  const polys: Feature[] = [];
  const lines: Feature[] = [];
  const points: Feature[] = [];

  for (const z of zones) {
    const f = toFeature(z);
    if (!f) continue;
    const t = f.geometry.type;
    if (t === 'Polygon' || t === 'MultiPolygon') polys.push(f);
    else if (t === 'LineString' || t === 'MultiLineString') lines.push(f);
    else if (t === 'Point' || t === 'MultiPoint') points.push(f);
  }

  (map.getSource(SRC_POLY) as GeoJSONSource | undefined)?.setData({
    type: 'FeatureCollection',
    features: polys,
  });
  (map.getSource(SRC_LINE) as GeoJSONSource | undefined)?.setData({
    type: 'FeatureCollection',
    features: lines,
  });
  (map.getSource(SRC_POINT) as GeoJSONSource | undefined)?.setData({
    type: 'FeatureCollection',
    features: points,
  });
}

/** Fit the map viewport to a set of zones (with padding). No-op if none. */
export function fitToZones(map: MLMap, zones: SiteZone[]): void {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  let found = false;

  const visit = (coords: unknown): void => {
    if (
      Array.isArray(coords) &&
      coords.length >= 2 &&
      typeof coords[0] === 'number' &&
      typeof coords[1] === 'number'
    ) {
      const [lng, lat] = coords as number[];
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      found = true;
    } else if (Array.isArray(coords)) {
      coords.forEach(visit);
    }
  };

  for (const z of zones) {
    const f = toFeature(z);
    if (f && 'coordinates' in f.geometry) visit(f.geometry.coordinates);
  }

  if (found) {
    map.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat],
      ],
      { padding: 40, maxZoom: 18, duration: 0 },
    );
  }
}
