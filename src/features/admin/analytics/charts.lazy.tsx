// Lazy entry points for the recharts-backed charts. Recharts is a heavy
// dependency that only the analytics screen needs, so we code-split it out of
// the initial load (consistent with the map libs in Wave 2). Importing from
// here — not the component directly — is what keeps the split.

import { Suspense, lazy } from 'react';
import type { ComponentProps } from 'react';

const LazyRevenueOverTime = lazy(() =>
  import('./RevenueCharts').then((m) => ({ default: m.RevenueOverTime })),
);
const LazyRevenueBySlice = lazy(() =>
  import('./RevenueCharts').then((m) => ({ default: m.RevenueBySlice })),
);

function ChartLoading({ height = 240 }: { height?: number }) {
  return (
    <div
      style={{
        height,
        display: 'grid',
        placeItems: 'center',
        color: 'var(--muted)',
        fontSize: '0.85rem',
      }}
    >
      Loading chart…
    </div>
  );
}

export function RevenueOverTime(props: ComponentProps<typeof LazyRevenueOverTime>) {
  return (
    <Suspense fallback={<ChartLoading />}>
      <LazyRevenueOverTime {...props} />
    </Suspense>
  );
}

export function RevenueBySlice(props: ComponentProps<typeof LazyRevenueBySlice>) {
  return (
    <Suspense fallback={<ChartLoading height={200} />}>
      <LazyRevenueBySlice {...props} />
    </Suspense>
  );
}
