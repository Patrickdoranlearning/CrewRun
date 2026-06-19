// Lazy entry points for the map components. MapLibre + terra-draw + turf are a
// heavy bundle (~1MB) that only the map screens need, so we code-split them out
// of the initial load. Each wrapper shows a light placeholder while the chunk
// streams in. Importing from here (not ./index) is what keeps the split.

import { Suspense, lazy } from 'react';
import type { ComponentProps } from 'react';
import styles from './map.module.css';

const LazySiteMapDialog = lazy(() =>
  import('./SiteMapDialog').then((m) => ({ default: m.SiteMapDialog })),
);
const LazyZoneMap = lazy(() => import('./ZoneMap').then((m) => ({ default: m.ZoneMap })));
const LazySiteMiniMap = lazy(() =>
  import('./SiteMiniMap').then((m) => ({ default: m.SiteMiniMap })),
);

function MapLoading({ height }: { height?: number | string }) {
  return (
    <div className={styles.canvasWrap} style={height != null ? { height } : undefined}>
      <div className={styles.mapLoading}>Loading map…</div>
    </div>
  );
}

export function SiteMapDialog(props: ComponentProps<typeof LazySiteMapDialog>) {
  // Only mount (and fetch the chunk) when actually open.
  if (!props.open) return null;
  return (
    <Suspense fallback={null}>
      <LazySiteMapDialog {...props} />
    </Suspense>
  );
}

export function ZoneMap(props: ComponentProps<typeof LazyZoneMap>) {
  return (
    <Suspense fallback={<MapLoading height={props.height ?? 260} />}>
      <LazyZoneMap {...props} />
    </Suspense>
  );
}

export function SiteMiniMap(props: ComponentProps<typeof LazySiteMiniMap>) {
  return (
    <Suspense fallback={<MapLoading height={props.height ?? 220} />}>
      <LazySiteMiniMap {...props} />
    </Suspense>
  );
}
