import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type { Map as MLMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { satelliteStyle } from './mapStyle';
import styles from './map.module.css';

export interface MapCanvasProps {
  center: [number, number]; // [lng, lat]
  zoom?: number;
  /** When false the map is display-only (no pan/zoom/rotate). */
  interactive?: boolean;
  /** Overlay faint OSM labels on the satellite imagery. */
  labels?: boolean;
  /** Called once the map has loaded and its style is ready. */
  onReady?: (map: MLMap) => void;
  className?: string;
  /** Inline height override (defaults via CSS). */
  height?: number | string;
}

/**
 * Reusable MapLibre surface on keyless Esri satellite tiles. Handles clean
 * mount/unmount, container resize, and a tile-error guard so a slow/down tile
 * server never white-screens the app — we just show a quiet notice.
 */
export function MapCanvas({
  center,
  zoom = 16,
  interactive = true,
  labels = false,
  onReady,
  className,
  height,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MLMap | null>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  const [tileError, setTileError] = useState(false);

  // Create the map once on mount; destroy on unmount.
  useEffect(() => {
    if (!containerRef.current) return;

    let map: MLMap;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: satelliteStyle(labels),
        center,
        zoom,
        interactive,
        attributionControl: { compact: true },
      });
    } catch {
      setTileError(true);
      return;
    }
    mapRef.current = map;

    if (interactive) {
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    }

    // A single failed tile shouldn't spam; flip a quiet banner on real errors.
    map.on('error', (e) => {
      // Only surface genuine source/tile failures, not benign warnings.
      if (e?.error && /tile|source|fetch|network/i.test(String(e.error.message ?? ''))) {
        setTileError(true);
      }
    });

    map.on('load', () => {
      onReadyRef.current?.(map);
    });

    // Keep the canvas sized to its container (dialogs, responsive panes).
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      mapRef.current = null;
      map.remove();
    };
    // Mount-only: subsequent center/zoom changes handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-centre when the center prop changes meaningfully (e.g. pin moved).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const c = map.getCenter();
    if (Math.abs(c.lng - center[0]) > 1e-6 || Math.abs(c.lat - center[1]) > 1e-6) {
      map.easeTo({ center, duration: 300 });
    }
  }, [center[0], center[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const style = height != null ? { height } : undefined;

  return (
    <div className={[styles.canvasWrap, className].filter(Boolean).join(' ')} style={style}>
      <div ref={containerRef} className={styles.canvas} />
      {tileError && (
        <div className={styles.tileError} role="status">
          Map tiles are slow or unavailable right now. Drawing still works.
        </div>
      )}
    </div>
  );
}
