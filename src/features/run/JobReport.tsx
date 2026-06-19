import { Link, useParams } from 'react-router-dom';
import { VisitReportView } from '../reports/VisitReportView';
import styles from './JobDetail.module.css';

/** Crew-side completion report for one visit. */
export function JobReport() {
  const { visitId = '' } = useParams();
  return (
    <VisitReportView
      visitId={visitId}
      back={
        <Link className={styles.back} to={`/run/job/${visitId}`}>
          ‹ Back to job
        </Link>
      }
    />
  );
}
