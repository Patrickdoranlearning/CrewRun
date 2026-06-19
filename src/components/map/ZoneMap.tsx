import { useCallback, useRef } from 'react';
import type { Map as MLMap } from 'maplibre-gl';
import type { SiteZone } from '../../lib/types';
import { MapCanvas } from './MapCanvas';
import { addZoneLayers, updateZoneLayers, fitToZones } from './zoneLayers';
import { ZONE_COLOURS, ZONE_LABELS } from './mapStyle';
import styles from './map.module.css';

/**
 * Read-only zone map: satellite imagery with a site's mow / no-go / feature /
 * red-line zones painted over it, plus a legend. Mobile-friendly — used on the
 * crew job-detail screen ("do the green, skip the red").
 */
export function ZoneMap({
  center,
  zones,
  zoom = 17,
  height,
}: {
  center: [number, number];
  zones: SiteZone[];
  zoom?: number;
  height?: number | string;
}) {
  const zonesRef = useRef(zones);
  zonesRef.current = zones;

  const onReady = useCallback((map: MLMap) => {
    addZoneLayers(map);
    updateZoneLayers(map, zonesRef.current);
    if (zonesRef.current.length) fitToZones(map, zonesRef.current);
  }, []);

  const present = Array.from(new Set(zones.map((z) => z.type)));

  return (
    <div className={styles.zoneMapWrap}>
      <MapCanvas
        center={center}
        zoom={zoom}
        interactive
        onReady={onReady}
        height={height}
        className={styles.zoneMap}
      />
      {present.length > 0 && (
        <div className={styles.legend}>
          {present.map((t) => (
            <span key={t} className={styles.legendItem}>
              <span className={styles.toolDot} style={{ background: ZONE_COLOURS[t] }} />
              {ZONE_LABELS[t]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
