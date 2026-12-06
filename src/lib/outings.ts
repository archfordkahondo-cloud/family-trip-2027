/**
 * Day trips ("outings") from an overnight base: a linked dataset, one row per
 * destination, kept apart from the 61-row itinerary. Outings add no nights and
 * their driving is never added to the towing kilometres.
 *
 * This file has no runtime imports except papaparse, so the route-building
 * script (scripts/build-day-trip-routes.ts) can run it directly with Node.
 */
import Papa from 'papaparse';
import type { Stop } from './types';

export const OUTING_COLUMNS = [
  'outing_id', 'base_id', 'outing_title', 'date', 'lauren_parents', 'seq', 'destination', 'lat', 'lng', 'travel_mode', 'notes', 'gallery_id',
] as const;
const REQUIRED = ['outing_id', 'base_id', 'destination', 'lat', 'lng'];

export type TravelMode = 'drive' | 'ferry';
export type LatLngT = [number, number];

export interface OutingDestination {
  seq: number;
  name: string;
  lat: number | null;
  lng: number | null;
  /** How we get from the previous point (the base, or the previous destination) to this one. */
  mode: TravelMode;
  notes: string;
}

export interface Outing {
  id: string;
  baseId: string;
  title: string;
  /** As typed; blank means the date is to be decided. */
  date: string;
  /** Y/N from the outing's lauren_parents cell, or null to follow the base stop's joining column. */
  parentsSetting: boolean | null;
  destinations: OutingDestination[];
  /** Optional photo gallery id from public/trip-photo-galleries.json (gallery_id column). */
  galleryId: string;
  issues: string[];
}

export interface OutingParse {
  outings: Outing[];
  fatal: string[];
  warnings: string[];
}

/** Same bounding box as the itinerary check: mainland Australia, Tasmania and nearby islands. */
const AU = { minLat: -44.5, maxLat: -9, minLng: 112, maxLng: 154.5 };

/** True when the joining text says Lauren's parents are with us at this stop. */
export function parentsAt(stop: Pick<Stop, 'joining'> | null | undefined): boolean {
  return !!stop && /lauren['’]?s\s+parents/i.test(stop.joining);
}

function yn(s: string): boolean | null | undefined {
  const t = s.trim().toLowerCase();
  if (t === '') return null;
  if (['y', 'yes', 'true', '1'].includes(t)) return true;
  if (['n', 'no', 'false', '0'].includes(t)) return false;
  return undefined;
}

function num(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function parseOutingsCsv(text: string): OutingParse {
  const fatal: string[] = [];
  const warnings: string[] = [];
  if (!text || !text.trim()) return { outings: [], fatal: ['The day-trips file was empty.'], warnings };
  const head = text.slice(0, 2000).trimStart().toLowerCase();
  if (head.startsWith('<') || head.includes('<html')) {
    return { outings: [], fatal: ['Received a web page instead of the day-trips CSV. Check that tab is published as CSV.'], warnings };
  }
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, '_'),
  });
  const headers = parsed.meta.fields ?? [];
  const missing = REQUIRED.filter((c) => !headers.includes(c));
  if (missing.length) return { outings: [], fatal: [`Day trips: missing column(s) ${missing.join(', ')}.`], warnings };

  const byId = new Map<string, Outing>();
  parsed.data.forEach((r, i) => {
    const get = (k: string) => (r[k] ?? '').toString().trim();
    if (!Object.values(r).some((v) => (v ?? '').toString().trim())) return;
    const row = i + 2;
    const id = get('outing_id');
    if (!id) {
      warnings.push(`Day trips row ${row}: no outing_id, so the row is ignored.`);
      return;
    }
    let o = byId.get(id);
    if (!o) {
      o = { id, baseId: get('base_id'), title: '', date: '', parentsSetting: null, destinations: [], galleryId: '', issues: [] };
      byId.set(id, o);
    }
    if (get('base_id') && o.baseId && get('base_id') !== o.baseId) {
      o.issues.push(`Row ${row} names base "${get('base_id')}" but this outing's base is "${o.baseId}".`);
    }
    if (!o.baseId) o.baseId = get('base_id');
    // Outing-level cells: the first filled value counts.
    if (!o.title && get('outing_title')) o.title = get('outing_title');
    if (!o.date && get('date')) o.date = get('date');
    if (!o.galleryId && get('gallery_id')) o.galleryId = get('gallery_id');
    const p = yn(get('lauren_parents'));
    if (p === undefined) o.issues.push(`lauren_parents "${get('lauren_parents')}" should be Y, N or blank.`);
    else if (p !== null && o.parentsSetting === null) o.parentsSetting = p;

    const name = get('destination') || '(unnamed place)';
    let lat = num(get('lat'));
    let lng = num(get('lng'));
    if (lat == null || lng == null || lat < AU.minLat || lat > AU.maxLat || lng < AU.minLng || lng > AU.maxLng) {
      o.issues.push(`${name}: missing or invalid lat/lng, so it can't be shown on the map.`);
      lat = null;
      lng = null;
    }
    const modeRaw = get('travel_mode').toLowerCase();
    let mode: TravelMode = 'drive';
    if (modeRaw === 'ferry' || modeRaw === 'boat') mode = 'ferry';
    else if (modeRaw && !['drive', 'car', 'road'].includes(modeRaw)) {
      o.issues.push(`${name}: travel_mode "${get('travel_mode')}" should be drive or ferry; treated as drive.`);
    }
    o.destinations.push({ seq: num(get('seq')) ?? o.destinations.length + 1, name, lat, lng, mode, notes: get('notes') });
  });

  const outings = [...byId.values()];
  for (const o of outings) {
    o.destinations.sort((a, b) => a.seq - b.seq);
    if (!o.title) o.title = o.destinations.map((d) => d.name).join(' & ');
    if (!o.baseId) o.issues.push('No base_id: this outing is not linked to an overnight stop.');
  }
  for (const e of parsed.errors.slice(0, 3)) warnings.push(`Day trips CSV row ${(e.row ?? 0) + 2}: ${e.message}`);
  return { outings, fatal, warnings };
}

/** An outing joined to its overnight base. */
export interface OutingView extends Outing {
  base: Stop;
  /** Position among this base's outings, 1-based. */
  pos: number;
  count: number;
  parentsAtBase: boolean;
  withParents: boolean;
}

/** Link outings to their bases (in itinerary order); report outings whose base isn't in the itinerary. */
export function linkOutings(outings: Outing[], stops: Stop[]): { views: OutingView[]; warnings: string[] } {
  const warnings: string[] = [];
  const views: OutingView[] = [];
  for (const stop of stops) {
    const mine = outings.filter((o) => o.baseId === stop.id);
    mine.forEach((o, k) => {
      const parentsAtBase = parentsAt(stop);
      const issues = [...o.issues];
      if (stop.isHome) issues.push('The base is home, not a stop on the trip.');
      if (o.parentsSetting === true && !parentsAtBase) {
        issues.push(`Lauren's parents are marked as coming, but ${stop.place}'s joining column doesn't list them there.`);
      }
      views.push({ ...o, issues, base: stop, pos: k + 1, count: mine.length, parentsAtBase, withParents: o.parentsSetting ?? parentsAtBase });
    });
  }
  for (const o of outings) {
    if (o.baseId && !stops.some((s) => s.id === o.baseId)) {
      warnings.push(`Day trip "${o.title}" names base "${o.baseId}", which is not an id in the itinerary, so it isn't shown.`);
    }
  }
  const bad = views.filter((v) => v.issues.length).length;
  if (bad) warnings.push(`${bad} day trip(s) have data problems. See "Day trips from here" on the stop's card.`);
  return { views, warnings };
}

// ---------- Legs and saved road routes ----------

export interface SavedRoute {
  km: number;
  /** [lat, lng] points along the road. */
  coords: LatLngT[];
}
export interface RouteFile {
  source: string;
  retrieved: string;
  routes: Record<string, SavedRoute>;
}

export interface Leg {
  from: LatLngT;
  to: LatLngT;
  toName: string;
  mode: TravelMode;
  direction: 'out' | 'back';
  /** Road geometry for a drive leg, when saved; null means the leg is drawn as an illustrative straight line. */
  route: SavedRoute | null;
}

export function routeKey(a: LatLngT, b: LatLngT): string {
  return `${a[0].toFixed(3)},${a[1].toFixed(3)}>${b[0].toFixed(3)},${b[1].toFixed(3)}`;
}

/**
 * The legs of an outing: out from the base through each destination in order,
 * then back. The way back retraces only the points where the travel mode changes
 * (for example a ferry terminal), so a drive-only loop returns straight to base,
 * and a ferry trip returns by ferry.
 */
export function outingLegs(base: LatLngT, destinations: OutingDestination[], routes: Record<string, SavedRoute> = {}): Leg[] {
  const dests = destinations.filter((d) => d.lat != null && d.lng != null);
  if (!dests.length) return [];
  const pts: LatLngT[] = [base, ...dests.map((d) => [d.lat!, d.lng!] as LatLngT)];
  const names = ['base', ...dests.map((d) => d.name)];
  const modes = dests.map((d) => d.mode); // modes[k] is the mode of the leg into pts[k+1]
  const legs: Leg[] = [];
  const add = (a: number, b: number, mode: TravelMode, direction: 'out' | 'back') => {
    const from = pts[a];
    const to = pts[b];
    legs.push({ from, to, toName: names[b], mode, direction, route: mode === 'drive' ? routes[routeKey(from, to)] ?? null : null });
  };
  for (let k = 0; k < dests.length; k++) add(k, k + 1, modes[k], 'out');
  // Transfer points: where the next leg's mode differs.
  const transfers = [0];
  for (let k = 1; k < dests.length; k++) if (modes[k] !== modes[k - 1]) transfers.push(k);
  let at = dests.length;
  for (let t = transfers.length - 1; t >= 0; t--) {
    const target = transfers[t];
    add(at, target, modes[target], 'back');
    at = target;
  }
  return legs;
}

export interface OutingSummary {
  legs: Leg[];
  hasFerry: boolean;
  driveLegs: number;
  /** True when every drive leg has a saved road route. */
  allRoadRouted: boolean;
  /** Road kilometres for the drive legs, only when every drive leg is road-routed. */
  driveKm: number | null;
}

export function summarizeOuting(o: OutingView, routes: Record<string, SavedRoute> = {}): OutingSummary {
  const base: LatLngT | null = o.base.lat != null && o.base.lng != null ? [o.base.lat, o.base.lng] : null;
  const legs = base ? outingLegs(base, o.destinations, routes) : [];
  const drive = legs.filter((l) => l.mode === 'drive');
  const allRoadRouted = drive.length > 0 && drive.every((l) => l.route);
  return {
    legs,
    hasFerry: legs.some((l) => l.mode === 'ferry'),
    driveLegs: drive.length,
    allRoadRouted,
    driveKm: allRoadRouted ? Math.round(drive.reduce((n, l) => n + l.route!.km, 0)) : null,
  };
}

/** Day-trip driving, kept separate from towing kilometres. */
export function dayTripDriving(views: OutingView[], routes: Record<string, SavedRoute> = {}) {
  let km = 0;
  let routed = 0;
  let unrouted = 0;
  for (const v of views) {
    const s = summarizeOuting(v, routes);
    if (!s.driveLegs) continue;
    if (s.driveKm != null) {
      km += s.driveKm;
      routed++;
    } else unrouted++;
  }
  return { km, routed, unrouted, outings: views.length };
}

export function outingDateLabel(o: Pick<Outing, 'date'>): string {
  return o.date || 'Date to be decided';
}
