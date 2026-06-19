import { useCallback, useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import type { Map as MLMap, Marker } from 'maplibre-gl';
import { MapCanvas } from './MapCanvas';
import styles from './map.module.css';

/**
 * Small satellite map with one draggable pin. Used on the site form so the boss
 * can fine-tune the location after geocoding (or drop it by hand). Reports
 * lng/lat back via onMove. Re-centres + moves the pin when `lat`/`lng` change.
 */
export function SiteMiniMap({
  lat,
  lng,
  onMove,
  height = 220,
}: {
  lat: number;
  lng: number;
  onMove: (lat: number, lng: number) => void;
  height?: number;
}) {
  const markerRef = useRef<Marker | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const onReady = useCallback(
    (map: MLMap) => {
      const marker = new maplibregl.Marker({ draggable: true, color: '#84BE3F' })
        .setLngLat([lng, lat])
        .addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLngLat();
        onMoveRef.current(p.lat, p.lng);
      });
      // Clicking the map also moves the pin.
      map.on('click', (e) => {
        marker.setLngLat(e.lngLat);
        onMoveRef.current(e.lngLat.lat, e.lngLat.lng);
      });
      markerRef.current = marker;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Keep the marker in sync with externally-changed coords (e.g. geocode).
  useEffect(() => {
    markerRef.current?.setLngLat([lng, lat]);
  }, [lat, lng]);

  return (
    <MapCanvas
      center={[lng, lat]}
      zoom={16}
      interactive
      onReady={onReady}
      height={height}
      className={styles.miniMap}
    />
  );
}
