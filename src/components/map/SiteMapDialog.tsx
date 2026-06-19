import type { Site } from '../../lib/types';
import { Dialog } from '../ui';
import { SiteMapEditor } from './SiteMapEditor';
import styles from './map.module.css';

/**
 * Wide modal hosting the full site map editor. Opened from the "Zones" button
 * on a site row. Mounts the editor only while open so MapLibre/terra-draw spin
 * up and tear down cleanly each time.
 */
export function SiteMapDialog({
  open,
  onClose,
  site,
}: {
  open: boolean;
  onClose: () => void;
  site: Site | null;
}) {
  if (!open || !site) return null;
  return (
    <Dialog open={open} onClose={onClose} width={66} title={`Zones — ${site.name}`}>
      <div className={styles.dialogEditor}>
        <SiteMapEditor site={site} />
      </div>
    </Dialog>
  );
}
