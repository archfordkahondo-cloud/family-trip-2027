import Papa from 'papaparse';
import { parseIsoDate } from './dates';
import type { ParseResult, Status, Stop } from './types';
import { bookingPage, builtInBookingLink, safeBookingUrl } from './bookingLinks';

export const COLUMNS = [
  'id', 'order', 'region', 'state', 'place', 'start_date', 'end_date', 'nights', 'drive_km_in', 'drive_hrs_in',
  'lat', 'lng', 'stop_type', 'status', 'book_by', 'booking_ref', 'must_see', 'visited', 'highlights', 'notes',
  'cost_est_aud', 'joining', 'work_days', 'booking_url', 'booking_name',
] as const;

/** Optional columns added after the Sheet was set up: no warning when they are missing. */
const QUIET_OPTIONAL: readonly string[] = ['booking_url', 'booking_name'];

/** Columns the app cannot work without. */
export const REQUIRED_COLUMNS = ['id', 'order', 'region', 'place', 'start_date', 'end_date', 'lat', 'lng', 'status'];

/** Rough bounding box for mainland Australia and Tasmania. */
const AU_BOUNDS = { minLat: -44.5, maxLat: -9, minLng: 112, maxLng: 154.5 };

/** Average towing speed used for drive-time estimates. */
export const TOW_KMH = 80;

export function estimateDriveHours(km: number): number {
  return Math.round((km / TOW_KMH) * 2) / 2;
}

function num(s: string): number | null {
  const t = s.replace(/[$,\s]/g, '');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function yn(s: string): boolean | null {
  const t = s.trim().toLowerCase();
  if (t === '') return null;
  if (['y', 'yes', 'true', '1', '✓', 'x'].includes(t)) return true;
  if (['n', 'no', 'false', '0'].includes(t)) return false;
  return null;
}

function normStatus(s: string): Status | null {
  const t = s.trim().toLowerCase().replace(/\s+/g, ' ');
  if (t === '') return '';
  if (t === 'booked') return 'Booked';
  if (t === 'to book' || t === 'tobook') return 'To book';
  if (t === 'flexible') return 'Flexible';
  return null;
}

/** True when the text is obviously not our CSV: an HTML page such as a Google sign-in or error page. */
export function looksLikeHtml(text: string): boolean {
  const head = text.slice(0, 2000).trimStart().toLowerCase();
  return head.startsWith('<') || head.includes('<html') || head.includes('<!doctype');
}

export function parseTripCsv(text: string): ParseResult {
  const fatal: string[] = [];
  const warnings: string[] = [];
  if (!text || !text.trim()) return { stops: [], fatal: ['The file was empty.'], warnings };
  if (looksLikeHtml(text)) {
    return {
      stops: [],
      fatal: ['Received a web page instead of CSV. The Sheet may not be published to the web as CSV, or the link is wrong.'],
      warnings,
    };
  }

  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, '_'),
  });
  const headers = parsed.meta.fields ?? [];
  const missing = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  if (missing.length) fatal.push(`Missing required column(s): ${missing.join(', ')}.`);
  const missingOptional = COLUMNS.filter((c) => !REQUIRED_COLUMNS.includes(c) && !QUIET_OPTIONAL.includes(c) && !headers.includes(c));
  if (missingOptional.length && !missing.length) {
    warnings.push(`Optional column(s) not found, treated as blank: ${missingOptional.join(', ')}.`);
  }
  for (const e of parsed.errors.slice(0, 5)) {
    warnings.push(`CSV row ${(e.row ?? 0) + 2}: ${e.message}`);
  }
  if (fatal.length) return { stops: [], fatal, warnings };

  const rows = parsed.data.filter((r) => Object.values(r).some((v) => (v ?? '').toString().trim() !== ''));
  if (rows.length === 0) return { stops: [], fatal: ['The CSV has a header row but no stops.'], warnings };

  const seenIds = new Map<string, number>();
  let stops: Stop[] = rows.map((r, i) => {
    const get = (k: string) => (r[k] ?? '').toString().trim();
    const issues: string[] = [];

    let id = get('id');
    if (!id) {
      id = `row-${i + 2}`;
      issues.push('No id: one has been made up for this view. Add a unique id in the Sheet.');
    }
    const dupes = seenIds.get(id) ?? 0;
    seenIds.set(id, dupes + 1);
    if (dupes > 0) {
      issues.push(`Duplicate id "${id}". Each row needs a unique id.`);
      id = `${id}~${dupes + 1}`;
    }

    const startDate = get('start_date');
    const endDate = get('end_date');
    const startDay = parseIsoDate(startDate);
    const endDay = endDate ? parseIsoDate(endDate) : null;
    if (startDay == null) issues.push(startDate ? `Arrival date "${startDate}" is not YYYY-MM-DD.` : 'No arrival date.');
    if (endDate && endDay == null) issues.push(`Departure date "${endDate}" is not YYYY-MM-DD.`);

    const stopType = get('stop_type').toLowerCase();
    const isHome = stopType === 'home' || (!endDate && i === rows.length - 1);

    let nights = 0;
    if (startDay != null && endDay != null) {
      nights = endDay - startDay;
      if (nights <= 0) {
        issues.push('Departure date is not after the arrival date.');
        nights = 0;
      }
    } else if (!endDate && !isHome) {
      issues.push('No departure date, so nights cannot be calculated.');
    }
    const nightsEntered = num(get('nights'));
    if (nightsEntered != null && startDay != null && (endDay != null || isHome) && nightsEntered !== nights) {
      issues.push(`Sheet says ${nightsEntered} nights but the dates give ${nights}. Dates are used.`);
    }

    const driveKm = num(get('drive_km_in'));
    let driveHrs = num(get('drive_hrs_in'));
    let driveHrsEstimated = false;
    if (driveHrs == null && driveKm != null) {
      driveHrs = estimateDriveHours(driveKm);
      driveHrsEstimated = true;
    }

    let lat = num(get('lat'));
    let lng = num(get('lng'));
    if (lat == null || lng == null || lat < AU_BOUNDS.minLat || lat > AU_BOUNDS.maxLat || lng < AU_BOUNDS.minLng || lng > AU_BOUNDS.maxLng) {
      issues.push('Missing or invalid lat/lng (must be in Australia), so it is not shown on the map.');
      lat = null;
      lng = null;
    }

    let status = normStatus(get('status'));
    if (status == null) {
      issues.push(`Status "${get('status')}" is not Booked, To book or Flexible.`);
      status = '';
    } else if (status === '' && !isHome) {
      issues.push('No status set.');
    }

    const mustSee = yn(get('must_see'));
    if (get('must_see') && mustSee == null) issues.push(`must_see "${get('must_see')}" should be Y or N.`);
    const visited = yn(get('visited'));
    if (get('visited') && visited == null) issues.push(`visited "${get('visited')}" should be Y or N.`);

    const costRaw = get('cost_est_aud');
    const cost = num(costRaw);
    if (costRaw && cost == null) issues.push(`Cost "${costRaw}" is not a number.`);

    const rawBookingUrl = get('booking_url');
    const sheetBookingUrl = safeBookingUrl(rawBookingUrl);
    if (rawBookingUrl && !sheetBookingUrl) issues.push('booking_url is not a web link (it must start with https://), so it is not shown.');
    const suggested = sheetBookingUrl || isHome ? null : builtInBookingLink(id, get('place'));
    // A suggestion is never evidence of which place was booked.
    const builtIn = suggested?.kind && status === 'Booked' ? null : suggested;
    const tooLong = builtIn?.maxNights != null && nights > builtIn.maxNights;

    const order = num(get('order'));
    if (order == null) issues.push('No order number; sorted by date instead.');

    return {
      index: 0,
      id,
      order: order ?? Number.POSITIVE_INFINITY,
      region: get('region') || 'Other',
      state: get('state').toUpperCase(),
      place: get('place') || '(unnamed stop)',
      startDate,
      endDate,
      startDay,
      endDay,
      nights,
      nightsEntered,
      driveKm,
      driveHrs,
      driveHrsEstimated,
      lat,
      lng,
      stopType: stopType || (isHome ? 'home' : 'stay'),
      status,
      bookBy: get('book_by'),
      bookingRef: get('booking_ref'),
      bookingUrl: builtIn ? bookingPage(builtIn, startDate, endDate, nights) : sheetBookingUrl,
      stayKind: tooLong ? 'Check' : builtIn?.kind,
      stayRules: builtIn?.rules,
      parkInfoUrl: builtIn?.reserveUrl ? builtIn.url : undefined,
      bookingPhone: builtIn?.phone,
      callFirst: builtIn?.callFirst,
      bookingBackup: builtIn?.backup,
      bookingName: sheetBookingUrl ? get('booking_name') : builtIn?.name ?? '',
      bookingNote: builtIn ? `${tooLong ? 'Stay exceeds the limit. Use the backup. ' : ''}${builtIn.note} Checked ${builtIn.checked}.` : '',
      mustSee: mustSee ?? false,
      visited: visited ?? false,
      highlights: get('highlights'),
      notes: get('notes'),
      costRaw,
      cost,
      joining: get('joining'),
      workDays: get('work_days'),
      isHome,
      issues,
    };
  });

  stops.sort((a, b) => a.order - b.order || (a.startDay ?? Infinity) - (b.startDay ?? Infinity));
  stops = stops.map((s, i) => ({ ...s, index: i + 1 }));

  // Check that each stay hands over to the next one.
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (a.endDay != null && b.startDay != null && a.endDay !== b.startDay) {
      a.issues.push(
        a.endDay < b.startDay
          ? `Gap of ${b.startDay - a.endDay} night(s) before the next stop (${b.place}).`
          : `Overlaps the next stop (${b.place}) by ${a.endDay - b.startDay} night(s).`,
      );
    }
  }

  if (!stops.some((s) => s.startDay != null)) {
    fatal.push('No row has a valid arrival date in YYYY-MM-DD format. Check the date columns are formatted as plain text.');
  }
  const withIssues = stops.filter((s) => s.issues.length);
  if (withIssues.length) {
    warnings.push(`${withIssues.length} stop(s) have data problems. Look for the ⚠ symbol in the list.`);
  }
  return { stops: fatal.length ? [] : stops, fatal, warnings };
}
