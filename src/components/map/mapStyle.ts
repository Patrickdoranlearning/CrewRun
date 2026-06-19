// Keyless MapLibre style: Esri World Imagery satellite raster as the base,
// with optional OSM labels overlaid. No Mapbox token anywhere.
//
// Attribution is required and shown by the map's built-in attribution control.

import type { StyleSpecification } from 'maplibre-gl';

const ESRI_IMAGERY =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/**
 * Build the satellite style. When `labels` is true, a faint OSM layer is drawn
 * over the imagery so place names / roads are legible (useful in the editor).
 */
export function satelliteStyle(labels = false): StyleSpecification {
  const style: StyleSpecification = {
    version: 8,
    sources: {
      'esri-imagery': {
        type: 'raster',
        tiles: [ESRI_IMAGERY],
        tileSize: 256,
        attribution: 'Imagery © Esri',
        maxzoom: 19,
      },
    },
    layers: [
      {
        id: 'esri-imagery',
        type: 'raster',
        source: 'esri-imagery',
      },
    ],
  };

  if (labels) {
    style.sources['osm-labels'] = {
      type: 'raster',
      tiles: [OSM_TILES],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
      maxzoom: 19,
    };
    style.layers.push({
      id: 'osm-labels',
      type: 'raster',
      source: 'osm-labels',
      paint: { 'raster-opacity': 0.35 },
    });
  }

  return style;
}

// Zone colours — match SPEC §6 (mow green, no-go red, feature pin, redline).
export const ZONE_COLOURS: Record<string, string> = {
  mow: '#84BE3F', // brand green
  'no-go': '#D4493E', // red
  feature: '#3F7FBE', // blue pin
  redline: '#E11D2E', // red line
};

export const ZONE_LABELS: Record<string, string> = {
  mow: 'Mow',
  'no-go': 'No-go',
  feature: 'Feature',
  redline: 'Red-line',
};
