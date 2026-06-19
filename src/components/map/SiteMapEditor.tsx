import { useCallback, useEffect, useRef, useState } from 'react';
import type { Map as MLMap, MapMouseEvent } from 'maplibre-gl';
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawPointMode,
  TerraDrawLineStringMode,
  TerraDrawSelectMode,
} from 'terra-draw';
import type { GeoJSONStoreFeatures } from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import type { Feature, Geometry } from 'geojson';
import type { Site, SiteZone, ZoneType } from '../../lib/types';
import { useDeleteZone, useUpsertZone, useZones } from '../../api/zones';
import { Button, Field, Input, Notice, Textarea } from '../ui';
import { MapCanvas } from './MapCanvas';
import { ZONE_COLOURS, ZONE_LABELS } from './mapStyle';
import { grabFootprint } from './footprint';
import styles from './map.module.css';

// terra-draw mode name → our zone type. The select mode is "edit".
const MODE_FOR_ZONE: Record<ZoneType, string> = {
  mow: 'polygon',
  'no-go': 'polygon',
  feature: 'point',
  redline: 'linestring',
};

type Tool = ZoneType | 'select' | 'grab';

const DRAW_TOOLS: ZoneType[] = ['mow', 'no-go', 'feature', 'redline'];

/** Build a zone's stored Feature JSON from a geometry + meta. */
function zoneJson(type: ZoneType, label: string, notes: string, geom: Geometry): string {
  return JSON.stringify({
    type: 'Feature',
    properties: { label, zoneType: type, notes },
    geometry: geom,
  } satisfies Feature);
}

export function SiteMapEditor({ site }: { site: Site }) {
  const zonesQ = useZones(site.id);
  const upsert = useUpsertZone();
  const del = useDeleteZone();

  const drawRef = useRef<TerraDraw | null>(null);
  const mapRef = useRef<MLMap | null>(null);
  // Maps terra-draw feature ids → our saved zone (for edit/save round trips).
  const featureToZone = useRef<Map<string, SiteZone>>(new Map());

  const [tool, setTool] = useState<Tool>('select');
  const [selected, setSelected] = useState<SiteZone | null>(null);
  const [pendingType, setPendingType] = useState<ZoneType>('mow');
  const [grabBusy, setGrabBusy] = useState(false);
  const [grabMsg, setGrabMsg] = useState<string | null>(null);

  const center: [number, number] = [site.lng ?? -6.6, site.lat ?? 53.34];

  // --- Save a drawn/edited feature back to the zone store ------------------
  const saveFeature = useCallback(
    async (feature: Feature, type: ZoneType, existing?: SiteZone) => {
      const label = existing?.label ?? `${ZONE_LABELS[type]} zone`;
      const notes = existing?.notes ?? '';
      const saved = await upsert.mutateAsync({
        id: existing?.id,
        site_id: site.id,
        type,
        label,
        notes,
        geojson: zoneJson(type, label, notes, feature.geometry),
      });
      // Remember the link so future edits update the same zone.
      const fid = String(feature.id);
      featureToZone.current.set(fid, saved);
      return saved;
    },
    [site.id, upsert],
  );

  // --- Initialise terra-draw once the map is ready ------------------------
  const handleReady = useCallback(
    (map: MLMap) => {
      mapRef.current = map;

      const draw = new TerraDraw({
        adapter: new TerraDrawMapLibreGLAdapter({ map }),
        modes: [
          new TerraDrawPolygonMode({
            editable: true,
            snapping: { toCoordinate: true, toLine: true },
            styles: {
              fillColor: ZONE_COLOURS.mow as `#${string}`,
              fillOpacity: 0.35,
              outlineColor: ZONE_COLOURS.mow as `#${string}`,
              outlineWidth: 2,
            },
          }),
          new TerraDrawPointMode({
            editable: true,
            styles: {
              pointColor: ZONE_COLOURS.feature as `#${string}`,
              pointWidth: 7,
              pointOutlineColor: '#ffffff',
              pointOutlineWidth: 2,
            },
          }),
          new TerraDrawLineStringMode({
            editable: true,
            snapping: { toCoordinate: true, toLine: true },
            styles: {
              lineStringColor: ZONE_COLOURS.redline as `#${string}`,
              lineStringWidth: 3,
            },
          }),
          new TerraDrawSelectMode({
            flags: {
              polygon: {
                feature: {
                  draggable: true,
                  coordinates: { midpoints: true, draggable: true, deletable: true },
                },
              },
              point: { feature: { draggable: true } },
              linestring: {
                feature: {
                  draggable: true,
                  coordinates: { midpoints: true, draggable: true, deletable: true },
                },
              },
            },
          }),
        ],
      });

      draw.start();
      draw.setMode('select');
      drawRef.current = draw;

      // Load existing zones into the draw store so they're editable.
      hydrateZones(draw, zonesQ.data ?? []);

      // When a brand-new feature is finished, persist it as its zone type.
      draw.on('finish', (id) => {
        const snap = draw.getSnapshotFeature(id);
        if (!snap) return;
        const fid = String(id);
        if (featureToZone.current.has(fid)) return; // already a known zone
        // Decide the type from the geometry + the active draw tool.
        const t = pendingTypeRef.current;
        void saveFeature(snap as Feature, t).then((saved) => {
          setSelected(saved);
          // Drop back to select after each draw so edits are immediate.
          draw.setMode('select');
          setTool('select');
        });
      });

      // When an existing feature is edited (dragged/reshaped), re-save it.
      draw.on('change', (ids, type) => {
        if (type !== 'update') return;
        for (const id of ids) {
          const fid = String(id);
          const zone = featureToZone.current.get(fid);
          if (!zone) continue;
          const snap = draw.getSnapshotFeature(id);
          if (snap) void saveFeature(snap as Feature, zone.type, zone);
        }
      });

      // Track selection so the side panel can show label/notes/delete.
      draw.on('select', (id) => {
        const zone = featureToZone.current.get(String(id)) ?? null;
        setSelected(zone);
      });
      draw.on('deselect', () => setSelected(null));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Keep a ref of the chosen draw type for the finish handler.
  const pendingTypeRef = useRef<ZoneType>('mow');
  useEffect(() => {
    pendingTypeRef.current = pendingType;
  }, [pendingType]);

  // Load saved zones into the draw store and remember id links.
  function hydrateZones(draw: TerraDraw, zones: SiteZone[]) {
    featureToZone.current.clear();
    const features: Feature[] = [];
    for (const z of zones) {
      try {
        const f = JSON.parse(z.geojson) as Feature;
        if (!f.geometry) continue;
        const fid = draw.getFeatureId();
        f.id = fid;
        f.properties = { ...(f.properties ?? {}), mode: drawModeForGeometry(f.geometry.type) };
        features.push(f);
        featureToZone.current.set(String(fid), z);
      } catch {
        /* skip malformed */
      }
    }
    if (features.length) {
      try {
        draw.addFeatures(features as unknown as GeoJSONStoreFeatures[]);
      } catch {
        /* validation may reject odd shapes; ignore */
      }
    }
  }

  function drawModeForGeometry(t: Geometry['type']): string {
    if (t === 'Point' || t === 'MultiPoint') return 'point';
    if (t === 'LineString' || t === 'MultiLineString') return 'linestring';
    return 'polygon';
  }

  // Re-hydrate if zones load after the map is ready (first paint race).
  const hydratedRef = useRef(false);
  useEffect(() => {
    const draw = drawRef.current;
    if (!draw || !zonesQ.data || hydratedRef.current) return;
    if (featureToZone.current.size === 0 && zonesQ.data.length > 0) {
      hydrateZones(draw, zonesQ.data);
      hydratedRef.current = true;
    }
  }, [zonesQ.data]);

  // Clean up terra-draw on unmount.
  useEffect(() => {
    return () => {
      try {
        drawRef.current?.stop();
      } catch {
        /* ignore */
      }
      drawRef.current = null;
    };
  }, []);

  // --- Toolbar actions ----------------------------------------------------
  function pickTool(next: Tool) {
    const draw = drawRef.current;
    setGrabMsg(null);
    if (next === 'select') {
      setTool('select');
      draw?.setMode('select');
      return;
    }
    if (next === 'grab') {
      setTool('grab');
      draw?.setMode('select'); // grabbing uses a map click, not a draw mode
      return;
    }
    // A zone draw tool.
    setTool(next);
    setPendingType(next);
    pendingTypeRef.current = next;
    draw?.setMode(MODE_FOR_ZONE[next]);
  }

  // Grab-building: one map click → Overpass footprint → editable mow polygon.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || tool !== 'grab') return;
    const onClick = async (e: MapMouseEvent) => {
      setGrabBusy(true);
      setGrabMsg('Fetching building footprint…');
      const poly = await grabFootprint(e.lngLat.lng, e.lngLat.lat);
      setGrabBusy(false);
      if (!poly) {
        setGrabMsg('No building found there — try clicking directly on a roof, or draw by hand.');
        return;
      }
      setGrabMsg(null);
      const draw = drawRef.current;
      if (!draw) return;
      const fid = draw.getFeatureId();
      const feature: Feature = {
        type: 'Feature',
        id: fid,
        properties: { mode: 'polygon' },
        geometry: poly,
      };
      try {
        draw.addFeatures([feature as unknown as GeoJSONStoreFeatures]);
      } catch {
        /* ignore validation */
      }
      const saved = await saveFeature(feature, 'mow');
      setSelected(saved);
      pickTool('select');
    };
    map.on('click', onClick);
    return () => {
      map.off('click', onClick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool]);

  // --- Edit selected zone's label/notes -----------------------------------
  async function saveMeta(label: string, notes: string) {
    if (!selected) return;
    const f = JSON.parse(selected.geojson) as Feature;
    const updated = await upsert.mutateAsync({
      id: selected.id,
      site_id: site.id,
      type: selected.type,
      label,
      notes,
      geojson: zoneJson(selected.type, label, notes, f.geometry),
    });
    setSelected(updated);
    // Keep the id link fresh.
    for (const [fid, z] of featureToZone.current.entries()) {
      if (z.id === updated.id) featureToZone.current.set(fid, updated);
    }
  }

  async function deleteSelected() {
    if (!selected) return;
    const draw = drawRef.current;
    // Remove from draw store.
    if (draw) {
      for (const [fid, z] of featureToZone.current.entries()) {
        if (z.id === selected.id) {
          try {
            draw.removeFeatures([fid]);
          } catch {
            /* ignore */
          }
          featureToZone.current.delete(fid);
        }
      }
    }
    await del.mutateAsync({ id: selected.id, siteId: site.id });
    setSelected(null);
  }

  return (
    <div className={styles.editor}>
      <div className={styles.toolbar}>
        <span className={styles.toolbarLabel}>Draw:</span>
        {DRAW_TOOLS.map((t) => (
          <button
            key={t}
            className={`${styles.tool} ${tool === t ? styles.toolActive : ''}`}
            style={{ ['--tool-colour' as string]: ZONE_COLOURS[t] }}
            onClick={() => pickTool(t)}
            title={`Draw a ${ZONE_LABELS[t].toLowerCase()} ${
              t === 'feature' ? 'pin' : t === 'redline' ? 'line' : 'zone'
            }`}
          >
            <span className={styles.toolDot} style={{ background: ZONE_COLOURS[t] }} />
            {ZONE_LABELS[t]}
          </button>
        ))}
        <span className={styles.toolbarDivider} />
        <button
          className={`${styles.tool} ${tool === 'select' ? styles.toolActive : ''}`}
          onClick={() => pickTool('select')}
          title="Select, move, reshape or delete a zone"
        >
          ✎ Edit
        </button>
        <button
          className={`${styles.tool} ${tool === 'grab' ? styles.toolActive : ''}`}
          onClick={() => pickTool('grab')}
          disabled={grabBusy}
          title="Click a building to grab its footprint from OpenStreetMap"
        >
          🏠 Grab building
        </button>
      </div>

      {tool !== 'select' && tool !== 'grab' && (
        <Notice tone="info">
          Click to place points; finish a {tool === 'feature' ? 'pin with one click' : 'shape by'}{' '}
          {tool === 'feature' ? '' : 'double-clicking (or pressing Enter)'}. It saves automatically.
        </Notice>
      )}
      {grabMsg && <Notice tone={grabBusy ? 'info' : 'warn'}>{grabMsg}</Notice>}

      <div className={styles.editorBody}>
        <MapCanvas
          center={center}
          zoom={17}
          labels
          interactive
          onReady={handleReady}
          className={styles.editorMap}
        />

        <aside className={styles.editorPanel}>
          {selected ? (
            <ZoneMetaForm
              key={selected.id}
              zone={selected}
              saving={upsert.isPending}
              onSave={saveMeta}
              onDelete={deleteSelected}
            />
          ) : (
            <div className={styles.panelHint}>
              <p>
                Pick a tool above and draw on the map. <strong>Mow</strong> (green) and{' '}
                <strong>no-go</strong> (red) are areas; <strong>feature</strong> is a pin;{' '}
                <strong>red-line</strong> is a boundary line.
              </p>
              <p>Use <strong>Edit</strong> to move, reshape, label or delete a zone.</p>
              <ZoneList zones={zonesQ.data ?? []} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function ZoneList({ zones }: { zones: SiteZone[] }) {
  if (zones.length === 0) return <p className={styles.panelEmpty}>No zones yet.</p>;
  return (
    <ul className={styles.zoneList}>
      {zones.map((z) => (
        <li key={z.id} className={styles.zoneListItem}>
          <span className={styles.toolDot} style={{ background: ZONE_COLOURS[z.type] }} />
          <span className={styles.zoneListName}>{z.label ?? ZONE_LABELS[z.type]}</span>
          <span className={styles.zoneListType}>{ZONE_LABELS[z.type]}</span>
        </li>
      ))}
    </ul>
  );
}

function ZoneMetaForm({
  zone,
  saving,
  onSave,
  onDelete,
}: {
  zone: SiteZone;
  saving: boolean;
  onSave: (label: string, notes: string) => void;
  onDelete: () => void;
}) {
  const [label, setLabel] = useState(zone.label ?? '');
  const [notes, setNotes] = useState(zone.notes ?? '');
  return (
    <div className={styles.metaForm}>
      <div className={styles.metaFormHead}>
        <span className={styles.toolDot} style={{ background: ZONE_COLOURS[zone.type] }} />
        <strong>{ZONE_LABELS[zone.type]} zone</strong>
      </div>
      <Field label="Label">
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Front lawn" />
      </Field>
      <Field label="Notes">
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Anything the crew should know about this zone…"
        />
      </Field>
      <div className={styles.metaFormActions}>
        <Button variant="ghost" onClick={onDelete}>
          Delete
        </Button>
        <Button onClick={() => onSave(label, notes)} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </div>
  );
}
