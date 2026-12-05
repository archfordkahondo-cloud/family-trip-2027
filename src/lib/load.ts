import { parseTripCsv } from './csv';
import { parseOutingsCsv } from './outings';
import type { ParseResult } from './types';

export type DataSource = 'template' | 'sheet';

export interface SavedData {
  csv: string;
  /** When this device last successfully downloaded and checked the data (ISO). Not a Sheet edit time. */
  fetchedAt: string;
  source: DataSource;
  url: string;
}

export interface LoadOutcome {
  /** Data to show: fresh if the fetch worked, otherwise the last good copy (or null). */
  data: SavedData | null;
  parsed: ParseResult | null;
  /** True when `data` was downloaded just now. */
  fresh: boolean;
  /** Why the latest attempt failed, if it did. */
  error: string | null;
  /** True when the failure looks like no network rather than bad data. */
  networkError: boolean;
  /** Day trips: the fresh copy, or the last good one. Kept apart so a problem there never hides the itinerary. */
  dayTrips?: SavedData | null;
  dayTripsError?: string | null;
}

export const STORAGE_KEY = 'family-trip-2027:last-good-data:v1';
export const DAY_TRIPS_KEY = 'family-trip-2027:last-good-day-trips:v1';

export interface Deps {
  fetch: typeof fetch;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  baseUrl: string;
  now: () => Date;
}

export function readSaved(storage: Deps['storage'], key = STORAGE_KEY): SavedData | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as SavedData;
    if (typeof v?.csv !== 'string' || !v.csv || typeof v.fetchedAt !== 'string') return null;
    return v;
  } catch {
    return null;
  }
}

function writeSaved(storage: Deps['storage'], data: SavedData, key = STORAGE_KEY) {
  try {
    storage.setItem(key, JSON.stringify(data));
  } catch {
    /* storage full or blocked: the app still works for this session */
  }
}

class NetworkError extends Error {}

async function getText(deps: Deps, url: string, what: string): Promise<string> {
  let res: Response;
  try {
    res = await deps.fetch(url, { cache: 'no-store', redirect: 'follow' });
  } catch {
    throw new NetworkError(`Could not reach ${what} (no connection?).`);
  }
  if (!res.ok) throw new Error(`${what} answered with an error (HTTP ${res.status}).`);
  return res.text();
}

export interface AppConfig {
  sheetCsvUrl: string;
  /** Optional: the published CSV link of the Sheet's day-trips tab. Blank uses the bundled day-trips.csv. */
  dayTripsCsvUrl: string;
}

export async function readConfig(deps: Deps): Promise<AppConfig> {
  const text = await getText(deps, `${deps.baseUrl}config.json`, 'the app settings file (config.json)');
  let cfg: unknown;
  try {
    cfg = JSON.parse(text);
  } catch {
    throw new Error('config.json is not valid JSON.');
  }
  const c = cfg as { sheetCsvUrl?: unknown; dayTripsCsvUrl?: unknown };
  for (const k of ['sheetCsvUrl', 'dayTripsCsvUrl'] as const) {
    if (c?.[k] != null && typeof c[k] !== 'string') throw new Error(`config.json: ${k} must be text.`);
  }
  return { sheetCsvUrl: ((c?.sheetCsvUrl as string) ?? '').trim(), dayTripsCsvUrl: ((c?.dayTripsCsvUrl as string) ?? '').trim() };
}

/**
 * Fetch the configured data, validate it, and save it only if it is good.
 * Saved data is never replaced by an empty list, an HTML page or an error response.
 */
export async function loadTrip(deps: Deps): Promise<LoadOutcome> {
  const saved = readSaved(deps.storage);
  const savedTrips = readSaved(deps.storage, DAY_TRIPS_KEY);
  const keepSaved = (error: string, networkError: boolean): LoadOutcome => ({
    data: saved,
    parsed: saved ? parseTripCsv(saved.csv) : null,
    fresh: false,
    error,
    networkError,
    dayTrips: savedTrips,
    dayTripsError: null,
  });

  let cfg: AppConfig;
  try {
    cfg = await readConfig(deps);
  } catch (e) {
    return keepSaved((e as Error).message, e instanceof NetworkError);
  }
  const source: DataSource = cfg.sheetCsvUrl ? 'sheet' : 'template';
  const url = cfg.sheetCsvUrl || `${deps.baseUrl}trip-template.csv`;

  const trips = loadDayTrips(deps, cfg, savedTrips);
  let csv: string;
  try {
    csv = await getText(deps, url, source === 'sheet' ? 'the Google Sheet' : 'the template file');
  } catch (e) {
    return { ...keepSaved((e as Error).message, e instanceof NetworkError), ...(await trips) };
  }

  const parsed = parseTripCsv(csv);
  if (parsed.fatal.length) {
    return {
      ...keepSaved(`The ${source === 'sheet' ? 'Google Sheet' : 'template'} data could not be used: ${parsed.fatal.join(' ')}`, false),
      ...(await trips),
    };
  }
  const data: SavedData = { csv, fetchedAt: deps.now().toISOString(), source, url };
  writeSaved(deps.storage, data);
  return { data, parsed, fresh: true, error: null, networkError: false, ...(await trips) };
}

async function loadDayTrips(deps: Deps, cfg: AppConfig, saved: SavedData | null): Promise<{ dayTrips: SavedData | null; dayTripsError: string | null }> {
  const source: DataSource = cfg.dayTripsCsvUrl ? 'sheet' : 'template';
  const url = cfg.dayTripsCsvUrl || `${deps.baseUrl}day-trips.csv`;
  try {
    const csv = await getText(deps, url, source === 'sheet' ? 'the day-trips tab of the Sheet' : 'the day-trips file');
    const p = parseOutingsCsv(csv);
    if (p.fatal.length) return { dayTrips: saved, dayTripsError: p.fatal.join(' ') };
    const data: SavedData = { csv, fetchedAt: deps.now().toISOString(), source, url };
    writeSaved(deps.storage, data, DAY_TRIPS_KEY);
    return { dayTrips: data, dayTripsError: null };
  } catch (e) {
    return { dayTrips: saved, dayTripsError: e instanceof NetworkError ? null : (e as Error).message };
  }
}
