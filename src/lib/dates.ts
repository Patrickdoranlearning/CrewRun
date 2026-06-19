// Small date helpers shared across the planner and crew views. All dates are
// handled as local-noon to dodge timezone edge cases when slicing ISO strings.

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function today(): string {
  return toISODate(new Date());
}

export function parseISO(date: string): Date {
  return new Date(date + 'T12:00:00');
}

export function addDays(date: string, n: number): string {
  const d = parseISO(date);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** Monday of the week containing `date`. */
export function mondayOf(date: string): string {
  const d = parseISO(date);
  const dow = d.getDay();
  const diff = (dow === 0 ? -6 : 1) - dow;
  d.setDate(d.getDate() + diff);
  return toISODate(d);
}

/** Mon–Sat (6 days) starting at `monday`. */
export function weekDays(monday: string): string[] {
  return Array.from({ length: 6 }, (_, i) => addDays(monday, i));
}

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function dayLabel(date: string): { name: string; num: string } {
  const d = parseISO(date);
  const dow = d.getDay();
  return { name: DAY_NAMES[dow === 0 ? 6 : dow - 1], num: String(d.getDate()) };
}

export function longDate(date: string): string {
  const d = parseISO(date);
  const dow = d.getDay();
  return `${DAY_NAMES[dow === 0 ? 6 : dow - 1]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function weekRangeLabel(monday: string): string {
  const end = addDays(monday, 5);
  const a = parseISO(monday);
  const b = parseISO(end);
  return `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
}

/** "1h 30m" style label from minutes. */
export function fmtMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

// --- Time tracking helpers (Phase 8) --------------------------------------

/** Whole minutes between two ISO timestamps (rounded, never negative). */
export function minutesBetween(startISO: string, endISO: string): number {
  const ms = new Date(endISO).getTime() - new Date(startISO).getTime();
  return Math.max(0, Math.round(ms / 60_000));
}

/** "h:mm:ss" running clock from a millisecond span (for the live elapsed timer). */
export function fmtElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** "9:15 AM" style clock time from an ISO timestamp (en-IE). */
export function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IE', { hour: 'numeric', minute: '2-digit' });
}
