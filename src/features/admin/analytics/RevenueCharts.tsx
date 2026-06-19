// Recharts-backed charts for the analytics dashboard. Loaded lazily (see
// charts.lazy.tsx) so recharts stays out of the initial bundle — same approach
// Wave 2 used for the map libs.

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { RevenuePoint, RevenueSlice } from '../../../lib/types';
import { eur, eurCompact } from '../../../lib/money';

const GREEN = '#84BE3F';
const CHARCOAL = '#3B3B3B';
const GRID = '#E3E3E0';
const MUTED = '#6B6B6B';

const axis = { fontSize: 11, fill: MUTED, fontFamily: 'Inter, sans-serif' };

/** Weekly revenue bars over the last ~12 weeks (daily series bucketed by ISO week). */
export function RevenueOverTime({ series }: { series: RevenuePoint[] }) {
  // Bucket the daily series into weeks (Mon-anchored) for a readable axis.
  const weeks = new Map<string, { label: string; revenue: number }>();
  for (const p of series) {
    const d = new Date(p.date + 'T12:00:00');
    const dow = d.getDay();
    const diff = (dow === 0 ? -6 : 1) - dow;
    d.setDate(d.getDate() + diff);
    const key = d.toISOString().slice(0, 10);
    const label = `${d.getDate()}/${d.getMonth() + 1}`;
    const w = weeks.get(key) ?? { label, revenue: 0 };
    w.revenue += p.revenue;
    weeks.set(key, w);
  }
  const data = [...weeks.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, w]) => w);

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: GRID }} />
        <YAxis
          tick={axis}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => eurCompact(Number(v))}
          width={48}
        />
        <Tooltip
          cursor={{ fill: 'rgba(132,190,63,0.08)' }}
          formatter={(v) => [eur(Number(v)), 'Revenue']}
          labelFormatter={(l) => `Week of ${l}`}
          contentStyle={{ borderRadius: 4, border: `1px solid ${GRID}`, fontSize: 12 }}
        />
        <Bar dataKey="revenue" fill={GREEN} radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Horizontal-ish revenue bars for a set of slices (by crew / by customer). */
export function RevenueBySlice({
  slices,
  useSliceColour = false,
}: {
  slices: RevenueSlice[];
  useSliceColour?: boolean;
}) {
  const data = slices.map((s) => ({
    label: s.label.length > 18 ? s.label.slice(0, 17) + '…' : s.label,
    revenue: s.revenue,
    colour: s.colour ?? GREEN,
  }));

  return (
    <ResponsiveContainer width="100%" height={Math.max(180, data.length * 46)}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
      >
        <CartesianGrid stroke={GRID} horizontal={false} />
        <XAxis
          type="number"
          tick={axis}
          tickLine={false}
          axisLine={{ stroke: GRID }}
          tickFormatter={(v) => eurCompact(Number(v))}
        />
        <YAxis
          type="category"
          dataKey="label"
          tick={axis}
          tickLine={false}
          axisLine={false}
          width={120}
        />
        <Tooltip
          cursor={{ fill: 'rgba(132,190,63,0.08)' }}
          formatter={(v) => [eur(Number(v)), 'Revenue']}
          contentStyle={{ borderRadius: 4, border: `1px solid ${GRID}`, fontSize: 12 }}
        />
        <Bar dataKey="revenue" radius={[0, 3, 3, 0]}>
          {data.map((d, i) => (
            <Cell key={i} fill={useSliceColour ? d.colour : CHARCOAL} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
