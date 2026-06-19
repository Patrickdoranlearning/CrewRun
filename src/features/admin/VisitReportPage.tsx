import { Link, useParams } from 'react-router-dom';
import { VisitReportView } from '../reports/VisitReportView';
import styles from './admin.module.css';

/** Admin-side completion report for one visit (reached from site history). */
export function VisitReportPage() {
  const { visitId = '' } = useParams();
  return (
    <div className={styles.page}>
      <VisitReportView
        visitId={visitId}
        back={
          <p className={styles.crumbs}>
            <Link to="/admin/customers">‹ Customers</Link>
          </p>
        }
      />
    </div>
  );
}
