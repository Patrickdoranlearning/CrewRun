// Euro formatting for the money layer (pricing, charges, invoices, analytics).

const EUR = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "€1,234.50" */
export function eur(amount: number): string {
  return EUR.format(amount ?? 0);
}

/** "€1.2k" style compact label for chart axes / tight KPIs. */
export function eurCompact(amount: number): string {
  if (Math.abs(amount) >= 1000) {
    return `€${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k`;
  }
  return `€${Math.round(amount)}`;
}
