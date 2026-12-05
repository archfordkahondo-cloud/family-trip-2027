import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { describe, expect, it } from 'vitest';
import { groupBookings, parseReminder, reminderState } from '../src/lib/bookings';
import { parseTripCsv, estimateDriveHours, parseDayTrips } from '../src/lib/csv';
import { travelsWithParents } from '../src/lib/convoy';
import { rigSvg } from '../src/lib/vehicles';
import { parseIsoDate, todayDay } from '../src/lib/dates';
import { loadTrip, readSaved, STORAGE_KEY, type Deps } from '../src/lib/load';
import { presentationSlides, slideGroups } from '../src/lib/regions';
import { tripStats } from '../src/lib/stats';
import { whereAreWe } from '../src/lib/today';

const template = readFileSync(new URL('../public/trip-template.csv', import.meta.url), 'utf8');
const brief = readFileSync(new URL('../docs/brief.md', import.meta.url), 'utf8');
const { stops, fatal, warnings } = parseTripCsv(template);
const d = (s: string) => parseIsoDate(s)!;
const byId = (id: string) => stops.find((s) => s.id === id)!;

describe('template CSV', () => {
  it('parses cleanly with 61 rows and 178 nights', () => {
    expect(fatal).toEqual([]);
    expect(warnings).toEqual([]);
    expect(stops).toHaveLength(61);
    expect(stops.every((s) => s.issues.length === 0)).toBe(true);
    expect(stops.reduce((n, s) => n + s.nights, 0)).toBe(178);
  });

  it('matches every row of the supplied itinerary, in order', () => {
    const block = brief.split('### Starting data')[1].split('```')[1].trim().split('\n');
    expect(block).toHaveLength(61);
    block.forEach((line, i) => {
      const [place, region, , , nights, km, status, bookBy, must, joining, notes] = line.split('|').map((x) => x.trim());
      const s = stops[i];
      expect(s.place).toBe(place);
      expect(s.region).toBe(region);
      expect(s.nights).toBe(Number(nights));
      expect(s.nightsEntered).toBe(Number(nights));
      expect(s.driveKm).toBe(Number(km));
      expect(s.status).toBe(status);
      expect(s.bookBy).toBe(bookBy);
      expect(s.mustSee).toBe(must === 'Y');
      expect(s.joining).toBe(joining);
      expect(s.notes).toBe(notes);
    });
  });

  it('has unique ids, coordinates for every stop and blank refs/costs', () => {
    expect(new Set(stops.map((s) => s.id)).size).toBe(61);
    expect(stops.every((s) => s.lat != null && s.lng != null)).toBe(true);
    expect(stops.every((s) => s.bookingRef === '' && s.costRaw === '')).toBe(true);
    expect(stops.every((s) => !s.visited)).toBe(true);
  });

  it('keeps both Esperance visits separate', () => {
    expect(stops.filter((s) => s.place === 'Esperance (town)').map((s) => s.id)).toEqual(['esperance-1', 'esperance-2']);
  });

  it('starts 3 Apr 2027 and ends at home on 28 Sep 2027 with zero nights', () => {
    expect(stops[0].startDate).toBe('2027-04-03');
    const home = stops[60];
    expect(home.isHome).toBe(true);
    expect(home.endDate).toBe('');
    expect(home.nights).toBe(0);
    expect(home.startDate).toBe('2027-09-28');
  });

  it('applies work-day rules', () => {
    expect(byId('lucky-bay').workDays).toBe('No work');
    expect(byId('karijini-dales').workDays).toBe('No work');
    expect(byId('esperance-1').notes).toContain('half work day');
    expect(byId('wagga-wagga').workDays).toBe('Tue–Thu');
    expect(stops.filter((s) => s.stopType === 'transit').every((s) => s.workDays === '')).toBe(true);
    for (const s of stops) {
      if (s.stopType === 'stay' && s.nights >= 3 && !['lucky-bay', 'karijini-dales'].includes(s.id)) expect(s.workDays).toBe('Tue–Thu');
    }
  });

  it('estimates drive hours at 80 km/h to the nearest half hour', () => {
    expect(estimateDriveHours(470)).toBe(6);
    expect(estimateDriveHours(510)).toBe(6.5);
    expect(estimateDriveHours(55)).toBe(0.5);
    for (const s of stops) expect(s.driveHrs).toBe(estimateDriveHours(s.driveKm!));
  });

  it('assigns states for nights-per-state totals', () => {
    const st = tripStats(stops);
    const m = Object.fromEntries(st.nightsByState.map((x) => [x.state, x.nights]));
    expect(Object.values(m).reduce((a, b) => a + b, 0)).toBe(178);
    expect(m).toEqual({ NSW: 5, VIC: 10, SA: 33, WA: 110, NT: 11, QLD: 9 });
    expect(st.overnightStops).toBe(60);
    expect(st.booked + st.toBook + st.flexible).toBe(60);
    expect(st.booked).toBe(1);
    expect(st.mustSees.length).toBe(8);
    expect(st.towingKm).toBe(stops.reduce((n, s) => n + (s.driveKm ?? 0), 0));
  });
});

describe('dates and today', () => {
  it('treats dates as calendar days', () => {
    expect(parseIsoDate('2027-02-30')).toBeNull();
    expect(parseIsoDate('3/04/2027')).toBeNull();
    expect(d('2027-04-04') - d('2027-04-03')).toBe(1);
    expect(todayDay(new Date(2027, 3, 3, 23, 59))).toBe(d('2027-04-03'));
    expect(todayDay(new Date(2027, 3, 4, 0, 1))).toBe(d('2027-04-04'));
  });

  it('counts down before the trip', () => {
    const info = whereAreWe(stops, d('2026-12-05'));
    expect(info.phase).toBe('before');
    if (info.phase === 'before') expect(info.daysToGo).toBe(119);
    const eve = whereAreWe(stops, d('2027-04-02'));
    expect(eve.phase === 'before' && eve.daysToGo).toBe(1);
  });

  it('uses inclusive arrival and exclusive departure', () => {
    const a = whereAreWe(stops, d('2027-04-03'));
    expect(a.phase === 'during' && a.current.id).toBe('moree');
    const b = whereAreWe(stops, d('2027-04-04'));
    expect(b.phase === 'during' && b.current.id).toBe('orange');
    const c = whereAreWe(stops, d('2027-05-27'));
    expect(c.phase === 'during' && c.current.id).toBe('lucky-bay');
    if (c.phase === 'during') {
      expect(c.next?.id).toBe('esperance-2');
      expect(c.daysToNext).toBe(1);
      expect(c.nightNumber).toBe(3);
    }
    const last = whereAreWe(stops, d('2027-09-27'));
    expect(last.phase === 'during' && last.current.id).toBe('roma');
  });

  it('shows trip complete from the home arrival day', () => {
    expect(whereAreWe(stops, d('2027-09-28')).phase).toBe('complete');
    expect(whereAreWe(stops, d('2028-01-01')).phase).toBe('complete');
  });
});

describe('booking reminders', () => {
  it('keeps text verbatim and classifies it', () => {
    expect(parseReminder('Now').kind).toBe('now');
    expect(parseReminder('Dec 2026')).toMatchObject({ kind: 'month', year: 2026, month: 11, text: 'Dec 2026' });
    const cape = parseReminder('5 Jan 2027 12pm AEST');
    expect(cape).toMatchObject({ kind: 'exact', tz: 'AEST', text: '5 Jan 2027 12pm AEST' });
    // 12pm AEST (UTC+10) is 02:00 UTC
    expect(cape.kind === 'exact' && new Date(cape.instant!).toISOString()).toBe('2027-01-05T02:00:00.000Z');
    const kar = parseReminder('31 Jan 2027 2am AEST');
    expect(kar.kind === 'exact' && new Date(kar.instant!).toISOString()).toBe('2027-01-30T16:00:00.000Z');
    expect(parseReminder('when school dates are out').kind).toBe('note');
  });

  it('never marks month-only reminders overdue', () => {
    const r = parseReminder('Dec 2026');
    expect(reminderState(r, new Date(2026, 11, 5))).toBe('this-month');
    expect(reminderState(r, new Date(2026, 10, 5))).toBe('upcoming');
    expect(reminderState(r, new Date(2027, 1, 5))).toBe('month-passed');
  });

  it('marks exact reminders overdue only after the stated instant', () => {
    const r = parseReminder('5 Jan 2027 12pm AEST');
    expect(reminderState(r, new Date('2027-01-05T01:59:00Z'))).toBe('soon');
    expect(reminderState(r, new Date('2027-01-05T02:01:00Z'))).toBe('overdue');
    expect(reminderState(r, new Date('2026-12-05T00:00:00Z'))).toBe('upcoming');
  });

  it('groups To book stops: Now, dated (sorted), month-only', () => {
    const g = groupBookings(stops);
    expect(g.now.map((s) => s.id)).toEqual(['albany', 'cervantes', 'kalbarri', 'monkey-mia', 'coral-bay', 'exmouth', 'eighty-mile-beach', 'broome']);
    expect(g.exact.map((x) => x.stop.id)).toEqual(['cape-range-np', 'karijini-dales']);
    expect(g.month.map((x) => x.stop.id)).toEqual(['melbourne', 'echuca', 'swan-hill', 'mildura', 'wilpena-pound', 'perth', 'kununurra']);
    expect(g.booked.map((s) => s.id)).toEqual(['lucky-bay']);
  });
});

describe('presentation slides', () => {
  it('goes title, leaving home, one slide per main-trip stop, NT & home combined, stats', () => {
    const slides = presentationSlides(stops);
    expect(slides).toHaveLength(52);
    expect(slides[0].kind).toBe('title');
    expect(slides[1]).toMatchObject({ kind: 'depart', home: { id: 'brisbane-home' }, first: { id: 'moree' } });
    const perStop = slides.filter((s) => s.kind === 'stop');
    expect(perStop.map((s) => s.kind === 'stop' && s.stop.index)).toEqual(Array.from({ length: 48 }, (_, i) => i + 1));
    expect(slides[2]).toMatchObject({ kind: 'stop', groupTitle: 'NSW & Victoria', pos: 1, count: 7 });
    expect(slides[50]).toMatchObject({ kind: 'group', title: 'NT & home' });
    expect(slides[50].kind === 'group' && slides[50].stops.map((s) => s.id)).toEqual(stops.slice(48).map((s) => s.id));
    expect(slides[51].kind).toBe('stats');
  });
});

describe('presentation groups', () => {
  it('uses the nine requested slides in order', () => {
    expect(slideGroups(stops).map((g) => g.title)).toEqual([
      'NSW & Victoria', 'South Australia', 'Nullarbor', 'South-west WA', 'Perth', 'Coral Coast & Ningaloo',
      'Pilbara & Karijini', 'Broome & Kimberley', 'NT & home',
    ]);
  });
});

describe('CSV parsing and validation', () => {
  const header = 'id,order,region,state,place,start_date,end_date,nights,drive_km_in,drive_hrs_in,lat,lng,stop_type,status,book_by,booking_ref,must_see,visited,highlights,notes,cost_est_aud,joining,work_days';
  it('handles quoted commas, apostrophes and blank fields', () => {
    const csv = `${header}\na,1,SA,SA,"Port Lincoln, SA",2027-05-11,2027-05-17,6,280,,-34.7,135.8,stay,flexible,,,N,N,,"Pharmacy stop ~14 May, ""sea"" view",,Lauren's parents,\n`;
    const r = parseTripCsv(csv);
    expect(r.fatal).toEqual([]);
    expect(r.stops[0]).toMatchObject({ place: 'Port Lincoln, SA', notes: 'Pharmacy stop ~14 May, "sea" view', joining: "Lauren's parents", status: 'Flexible', cost: null, driveHrs: 3.5 });
  });

  it('flags nights that disagree with dates without changing the dates', () => {
    const csv = `${header}\na,1,SA,SA,X,2027-05-11,2027-05-17,5,1,,-34.7,135.8,stay,Booked,,,N,N,,,,,\n`;
    const s = parseTripCsv(csv).stops[0];
    expect(s.nights).toBe(6);
    expect(s.startDate).toBe('2027-05-11');
    expect(s.issues.join(' ')).toMatch(/says 5 nights but the dates give 6/);
  });

  it('rejects HTML pages, empty files and missing columns', () => {
    expect(parseTripCsv('<!DOCTYPE html><html><body>Sign in</body></html>').fatal.length).toBe(1);
    expect(parseTripCsv('').fatal.length).toBe(1);
    expect(parseTripCsv(`${header}\n`).fatal.length).toBe(1);
    expect(parseTripCsv('place,notes\nA,B\n').fatal[0]).toMatch(/Missing required column/);
  });
});

describe('loading and last good data', () => {
  function memStorage() {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
  }
  const resp = (body: string, status = 200) => new Response(body, { status });
  const deps = (storage: ReturnType<typeof memStorage>, routes: Record<string, () => Response | Promise<Response>>): Deps => ({
    storage,
    baseUrl: '/family-trip-2027/',
    now: () => new Date('2026-12-05T00:00:00Z'),
    fetch: (async (u: string) => {
      const h = routes[u];
      if (!h) throw new TypeError('Failed to fetch');
      return h();
    }) as typeof fetch,
  });

  it('uses the template when no Sheet URL is set', async () => {
    const st = memStorage();
    const out = await loadTrip(deps(st, {
      '/family-trip-2027/config.json': () => resp('{"sheetCsvUrl": ""}'),
      '/family-trip-2027/trip-template.csv': () => resp(template),
    }));
    expect(out.fresh).toBe(true);
    expect(out.data?.source).toBe('template');
    expect(out.parsed?.stops).toHaveLength(61);
    expect(readSaved(st)?.fetchedAt).toBe('2026-12-05T00:00:00.000Z');
  });

  it('fetches the Sheet and keeps the last good copy when a refresh fails', async () => {
    const st = memStorage();
    const url = 'https://docs.google.com/spreadsheets/d/e/X/pub?gid=0&single=true&output=csv';
    const cfg = () => resp(JSON.stringify({ sheetCsvUrl: url }));
    const ok = await loadTrip(deps(st, { '/family-trip-2027/config.json': cfg, [url]: () => resp(template) }));
    expect(ok.data?.source).toBe('sheet');
    const saved = st.m.get(STORAGE_KEY);

    for (const bad of [
      () => resp('<html><body>Sign in to Google</body></html>'),
      () => resp('', 200),
      () => resp('Not found', 404),
      () => { throw new TypeError('offline'); },
      () => resp('id,order\n'),
    ]) {
      const out = await loadTrip(deps(st, { '/family-trip-2027/config.json': cfg, [url]: bad }));
      expect(out.fresh).toBe(false);
      expect(out.error).toBeTruthy();
      expect(out.parsed?.stops).toHaveLength(61);
      expect(st.m.get(STORAGE_KEY)).toBe(saved);
    }
  });

  it('reports no-connection when config.json cannot be reached', async () => {
    const st = memStorage();
    const out = await loadTrip(deps(st, {}));
    expect(out.networkError).toBe(true);
    expect(out.data).toBeNull();
  });
});

describe('vehicles and day trips', () => {
  const prev = (id: string) => stops[stops.findIndex((s) => s.id === id) - 1];
  it('tows with Lauren’s parents only when they are with us at both ends of a leg', () => {
    expect(travelsWithParents(prev('echuca'), byId('echuca'))).toBe(false);
    expect(travelsWithParents(prev('swan-hill'), byId('swan-hill'))).toBe(true);
    expect(travelsWithParents(prev('kununurra'), byId('kununurra'))).toBe(true);
    expect(travelsWithParents(prev('timber-creek'), byId('timber-creek'))).toBe(false);
  });
  it('parses day trips with and without coordinates', () => {
    const r = parseDayTrips('Windjana Gorge (-17.410, 124.937); Somewhere; Bad (51.5, -0.1)');
    expect(r.trips).toEqual([
      { name: 'Windjana Gorge', lat: -17.41, lng: 124.937 },
      { name: 'Somewhere', lat: null, lng: null },
      { name: 'Bad', lat: null, lng: null },
    ]);
    expect(r.issues).toHaveLength(2);
    expect(parseDayTrips('')).toEqual({ trips: [], issues: [] });
  });
  it('reads the template day trips at Derby and Halls Creek', () => {
    expect(byId('derby').dayTrips.map((t) => t.name)).toEqual(['Windjana Gorge', 'Tunnel Creek']);
    expect(byId('halls-creek').dayTrips.map((t) => t.name)).toEqual(['Wolfe Creek Crater']);
    expect(stops.filter((s) => s.dayTrips.length).length).toBe(2);
  });
  it('does not warn when an older Sheet has no day_trips column', () => {
    const lines = template.trim().split(/\r?\n/);
    const old = Papa.unparse(Papa.parse<string[]>(lines.join('\n')).data.map((r) => r.slice(0, -1)));
    const r = parseTripCsv(old);
    expect(r.fatal).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.stops.every((s) => s.dayTrips.length === 0)).toBe(true);
  });
  it('draws the D-Max and MU-X without logos and flips them', () => {
    expect(rigSvg('ute-van', false)).toContain('D-Max');
    expect(rigSvg('suv', true)).toContain('scale(-1 1)');
  });
});
