import { useAnalytics } from '../../api/analytics';
import { Card, CardHeader, EmptyState } from '../../components/ui';
import { eur } from '../../lib/money';
import { Dot } from '../../components/ui/Badge';
import { RevenueBySlice, RevenueOverTime } from './analytics/charts.lazy';
import styles from './Analytics.module.css';

export function Analytics() {
  const q = useAnalytics();
  const a = q.data;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1>Analytics</h1>
          <p className={styles.lede}>Revenue and completed-work rollups, live from the board.</p>
        </div>
      </header>

      {q.isLoading && <p className={styles.muted}>Crunching the numbers…</p>}

      {a && a.visitsCompleted === 0 && (
        <EmptyState
          title="No completed visits yet"
          message="Mark some visits done on the planner or in the crew app and revenue will roll up here."
          icon="📊"
        />
      )}

      {a && a.visitsCompleted > 0 && (
        <>
          <div className={styles.kpis}>
            <Kpi label="Revenue · this week" value={eur(a.revenueWeek)} accent />
            <Kpi label="Revenue · this month" value={eur(a.revenueMonth)} />
            <Kpi label="Revenue · this year" value={eur(a.revenueYear)} />
            <Kpi label="Visits completed" value={String(a.visitsCompleted)} />
            <Kpi label="Avg charge / visit" value={eur(a.avgCharge)} />
          </div>

          <Card className={styles.chartCard}>
            <CardHeader
              title="Revenue over time"
              subtitle="Completed-visit revenue, by week (last ~12 weeks)"
            />
            <RevenueOverTime series={a.series} />
          </Card>

          <div className={styles.twoCol}>
            <Card className={styles.chartCard}>
              <CardHeader title="Revenue by crew" />
              {a.byCrew.length ? (
                <>
                  <RevenueBySlice slices={a.byCrew} useSliceColour />
                  <ul className={styles.legend}>
                    {a.byCrew.map((s) => (
                      <li key={s.id}>
                        <Dot colour={s.colour ?? null} />
                        <span className={styles.legendLabel}>{s.label}</span>
                        <span className={styles.legendVal}>
                          {eur(s.revenue)} · {s.visits} visit{s.visits === 1 ? '' : 's'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className={styles.muted}>No data.</p>
              )}
            </Card>

            <Card className={styles.chartCard}>
              <CardHeader title="Revenue by customer" />
              {a.byCustomer.length ? (
                <>
                  <RevenueBySlice slices={a.byCustomer} />
                  <ul className={styles.legend}>
                    {a.byCustomer.map((s) => (
                      <li key={s.id}>
                        <span className={styles.legendLabel}>{s.label}</span>
                        <span className={styles.legendVal}>
                          {eur(s.revenue)} · {s.visits} visit{s.visits === 1 ? '' : 's'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className={styles.muted}>No data.</p>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`${styles.kpi} ${accent ? styles.kpiAccent : ''}`}>
      <div className={styles.kpiVal}>{value}</div>
      <div className={styles.kpiLabel}>{label}</div>
    </div>
  );
}
