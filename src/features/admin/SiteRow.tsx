import { Link } from 'react-router-dom';
import type { Site } from '../../lib/types';
import { Button } from '../../components/ui';
import { fmtMins } from '../../lib/dates';
import styles from './admin.module.css';

export function SiteRow({
  site,
  customerName,
  onEdit,
  onDelete,
  onZones,
}: {
  site: Site;
  customerName?: string;
  onEdit: () => void;
  onDelete: () => void;
  onZones: () => void;
}) {
  return (
    <div className={styles.row}>
      <div className={styles.rowMain}>
        <div className={styles.rowTitle}>{site.name}</div>
        <div className={styles.rowMeta}>
          {customerName ? `${customerName} · ` : ''}
          {site.address ?? 'No address'} · every {site.frequency_days}d ·{' '}
          {fmtMins(site.default_duration_mins)}
        </div>
      </div>
      <div className={styles.rowActions}>
        <Link to={`/admin/sites/${site.id}/history`} className={styles.historyLink}>
          History
        </Link>
        <Button
          variant="secondary"
          onClick={onZones}
          title="Draw mow / no-go / feature / red-line zones over satellite"
        >
          Zones
        </Button>
        <Button variant="secondary" onClick={onEdit}>
          Edit
        </Button>
        <Button variant="ghost" onClick={onDelete}>
          Delete
        </Button>
      </div>
    </div>
  );
}
