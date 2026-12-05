/**
 * Itinerary dates are calendar dates, not instants. We convert YYYY-MM-DD into a
 * whole "day number" (days since 1970-01-01) using UTC arithmetic so no time zone
 * can shift a stay by a day. "Today" is the device's own local calendar date.
 */
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDate(s: string): number | null {
  const m = ISO.exec(s.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return Math.round(t / 86_400_000);
}

export function dayToDate(day: number): Date {
  return new Date(day * 86_400_000);
}

/** The device's local calendar date as a day number. */
export function todayDay(now: Date = new Date()): number {
  return Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-AU', { ...opts, timeZone: 'UTC' });
const shortFmt = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const longFmt = fmt({ weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const dmFmt = fmt({ day: 'numeric', month: 'short' });

export const formatDayShort = (day: number) => shortFmt.format(dayToDate(day));
export const formatDayLong = (day: number) => longFmt.format(dayToDate(day));
export const formatDayDM = (day: number) => dmFmt.format(dayToDate(day));

/** "3 Apr → 4 Apr" style range; departure is exclusive (the morning you leave). */
export function formatRange(startDay: number | null, endDay: number | null): string {
  if (startDay == null) return 'Date not set';
  if (endDay == null) return `Arrive ${formatDayShort(startDay)}`;
  return `${formatDayShort(startDay)} → ${formatDayShort(endDay)}`;
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'unknown';
  return new Intl.DateTimeFormat('en-AU', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(d);
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
