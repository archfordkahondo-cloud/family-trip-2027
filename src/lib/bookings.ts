import { todayDay } from './dates';
import type { Stop } from './types';

/**
 * book_by values are owner-supplied planning reminders, not verified booking
 * opening times. We keep the text verbatim and only interpret what is stated.
 */
export type Reminder =
  | { kind: 'none'; text: '' }
  | { kind: 'now'; text: string }
  /** An exact date, optionally with a time. `instant` is ms since epoch when a time zone is stated. */
  | { kind: 'exact'; text: string; day: number; hasTime: boolean; tz: string | null; instant: number | null; minutes: number | null }
  | { kind: 'month'; text: string; year: number; month: number }
  | { kind: 'note'; text: string };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** Fixed offsets in hours, only for zones written explicitly in the Sheet. */
export const TZ_OFFSETS: Record<string, number> = { AEST: 10, AEDT: 11, ACST: 9.5, ACDT: 10.5, AWST: 8 };

function monthIndex(word: string): number {
  return MONTHS.indexOf(word.slice(0, 3).toLowerCase());
}

export function parseReminder(raw: string): Reminder {
  const text = raw.trim();
  if (!text) return { kind: 'none', text: '' };
  if (/^(now|asap|book now)$/i.test(text)) return { kind: 'now', text };

  // 2027-01-05 or 2027-01-05 12:00 AEST
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?(?:\s*([A-Z]{4}))?$/i.exec(text);
  let y: number, mo: number, d: number, hh: number | null = null, mm = 0, tz: string | null = null;
  if (m) {
    y = +m[1]; mo = +m[2] - 1; d = +m[3];
    if (m[4] != null) { hh = +m[4]; mm = +m[5]; }
    tz = m[6] ? m[6].toUpperCase() : null;
  } else {
    // 5 Jan 2027, 5 Jan 2027 12pm AEST, 31 January 2027 2:30am AEST
    m = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?\s+(\d{4})(?:,?\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm))?(?:\s+([A-Z]{4}))?$/i.exec(text);
    if (m && monthIndex(m[2]) >= 0) {
      d = +m[1]; mo = monthIndex(m[2]); y = +m[3];
      if (m[4] != null) {
        hh = (+m[4] % 12) + (m[6].toLowerCase() === 'pm' ? 12 : 0);
        mm = m[5] ? +m[5] : 0;
      }
      tz = m[7] ? m[7].toUpperCase() : null;
    } else {
      const mon = /^([A-Za-z]{3,9})\.?\s+(\d{4})$/.exec(text);
      if (mon && monthIndex(mon[1]) >= 0) return { kind: 'month', text, year: +mon[2], month: monthIndex(mon[1]) };
      return { kind: 'note', text };
    }
  }
  const t = Date.UTC(y, mo, d);
  const check = new Date(t);
  if (check.getUTCMonth() !== mo || check.getUTCDate() !== d) return { kind: 'note', text };
  const day = Math.round(t / 86_400_000);
  const minutes = hh == null ? null : hh * 60 + mm;
  let instant: number | null = null;
  if (minutes != null && tz && tz in TZ_OFFSETS) {
    instant = t + minutes * 60_000 - TZ_OFFSETS[tz] * 3_600_000;
  }
  return { kind: 'exact', text, day, hasTime: minutes != null, tz, instant, minutes };
}

export type ReminderState = 'overdue' | 'soon' | 'upcoming' | 'this-month' | 'month-passed' | 'now' | 'none' | 'note';

export function reminderState(r: Reminder, now: Date = new Date()): ReminderState {
  switch (r.kind) {
    case 'none': return 'none';
    case 'now': return 'now';
    case 'note': return 'note';
    case 'month': {
      const cur = now.getFullYear() * 12 + now.getMonth();
      const due = r.year * 12 + r.month;
      if (cur === due) return 'this-month';
      return cur > due ? 'month-passed' : 'upcoming';
    }
    case 'exact': {
      const today = todayDay(now);
      if (r.instant != null) {
        if (now.getTime() > r.instant) return 'overdue';
        return r.instant - now.getTime() <= 14 * 86_400_000 ? 'soon' : 'upcoming';
      }
      // No zone stated (or time without zone): use the device's calendar date only.
      if (today > r.day) return 'overdue';
      return r.day - today <= 14 ? 'soon' : 'upcoming';
    }
  }
}

/** The reminder converted to this device's local time, only when a zone was written. */
export function deviceTimeLabel(r: Reminder): string | null {
  if (r.kind !== 'exact' || r.instant == null) return null;
  return new Intl.DateTimeFormat('en-AU', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(new Date(r.instant));
}

export interface BookingGroups {
  now: Stop[];
  exact: { stop: Stop; reminder: Extract<Reminder, { kind: 'exact' }> }[];
  month: { stop: Stop; reminder: Extract<Reminder, { kind: 'month' }> }[];
  note: Stop[];
  none: Stop[];
  booked: Stop[];
}

export function groupBookings(stops: Stop[]): BookingGroups {
  const g: BookingGroups = { now: [], exact: [], month: [], note: [], none: [], booked: [] };
  for (const s of stops) {
    if (s.isHome) continue;
    if (s.status === 'Booked') { g.booked.push(s); continue; }
    if (s.status !== 'To book') continue;
    const r = parseReminder(s.bookBy);
    if (r.kind === 'now') g.now.push(s);
    else if (r.kind === 'exact') g.exact.push({ stop: s, reminder: r });
    else if (r.kind === 'month') g.month.push({ stop: s, reminder: r });
    else if (r.kind === 'note') g.note.push(s);
    else g.none.push(s);
  }
  const key = (r: Extract<Reminder, { kind: 'exact' }>) => r.instant ?? (r.day * 86_400_000 + (r.minutes ?? 0) * 60_000);
  g.exact.sort((a, b) => key(a.reminder) - key(b.reminder) || a.stop.index - b.stop.index);
  g.month.sort((a, b) => a.reminder.year * 12 + a.reminder.month - (b.reminder.year * 12 + b.reminder.month) || a.stop.index - b.stop.index);
  return g;
}
