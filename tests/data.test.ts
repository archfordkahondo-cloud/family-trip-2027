import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parkSearch } from '../src/lib/bookingLinks';
import { groupBookings, parseReminder, reminderState } from '../src/lib/bookings';
import { parseTripCsv, estimateDriveHours } from '../src/lib/csv';
import { travelsWithParents } from '../src/lib/convoy';
import { rigSvg } from '../src/lib/vehicles';
import { parseIsoDate, todayDay } from '../src/lib/dates';
import { DAY_TRIPS_KEY, loadTrip, readSaved, STORAGE_KEY, type Deps } from '../src/lib/load';
import { dayTripDriving, linkOutings, outingLegs, parseOutingsCsv, summarizeOuting, type RouteFile } from '../src/lib/outings';
import { presentationSlides, slideGroups } from '../src/lib/regions';
import { tripStats } from '../src/lib/stats';
import { whereAreWe } from '../src/lib/today';

const template = readFileSync(new URL('../public/trip-template.csv', import.meta.url), 'utf8');
const dayTripsCsv = readFileSync(new URL('../public/day-trips.csv', import.meta.url), 'utf8');
const routeFile = JSON.parse(readFileSync(new URL('../public/data/day-trip-routes.json', import.meta.url), 'utf8')) as RouteFile;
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

  it('puts each day trip straight after its base, before the next overnight stop', () => {
    const { views } = linkOutings(parseOutingsCsv(dayTripsCsv).outings, stops);
    const slides = presentationSlides(stops, views);
    expect(slides).toHaveLength(58);
    const label = (s: (typeof slides)[number]) =>
      s.kind === 'stop' ? s.stop.id : s.kind === 'outing' ? `trip:${s.outing.id}` : s.kind === 'group' ? `group:${s.title}` : s.kind;
    const seq = slides.map(label);
    const after = (id: string, n: number) => seq.slice(seq.indexOf(id) + 1, seq.indexOf(id) + 1 + n);
    expect(after('perth', 2)).toEqual(['trip:perth-rottnest', 'cervantes']);
    expect(after('derby', 2)).toEqual(['trip:derby-gibb-river-rd', 'fitzroy-crossing']);
    expect(after('halls-creek', 2)).toEqual(['trip:halls-creek-wolfe-creek', 'kununurra']);
    expect(after('kununurra', 4)).toEqual(['trip:kununurra-el-questro', 'trip:kununurra-emma-gorge', 'trip:kununurra-lake-argyle', 'group:NT & home']);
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

describe('vehicles and towing legs', () => {
  const prev = (id: string) => stops[stops.findIndex((s) => s.id === id) - 1];
  it('two-car towing leg: Lauren’s parents tow with us only when they are with us at both ends', () => {
    expect(travelsWithParents(prev('echuca'), byId('echuca'))).toBe(false);
    expect(travelsWithParents(prev('swan-hill'), byId('swan-hill'))).toBe(true);
    expect(travelsWithParents(prev('kununurra'), byId('kununurra'))).toBe(true);
    expect(travelsWithParents(prev('timber-creek'), byId('timber-creek'))).toBe(false);
  });
  it('draws the D-Max, MU-X and ferry without logos, and flips them', () => {
    expect(rigSvg('ute-van', false)).toContain('D-Max');
    expect(rigSvg('suv', true)).toContain('scale(-1 1)');
    expect(rigSvg('ferry', false)).toContain('Passenger ferry');
  });
});

describe('day trips (linked dataset)', () => {
  const parsed = parseOutingsCsv(dayTripsCsv);
  const { views, warnings } = linkOutings(parsed.outings, stops);
  const v = (id: string) => views.find((o) => o.id === id)!;

  it('parses the bundled day trips cleanly and links each to its overnight base', () => {
    expect(parsed.fatal).toEqual([]);
    expect(parsed.warnings).toEqual([]);
    expect(warnings).toEqual([]);
    expect(views.map((o) => `${o.base.id}:${o.id}`)).toEqual([
      'perth:perth-rottnest',
      'derby:derby-gibb-river-rd',
      'halls-creek:halls-creek-wolfe-creek',
      'kununurra:kununurra-el-questro',
      'kununurra:kununurra-emma-gorge',
      'kununurra:kununurra-lake-argyle',
    ]);
    expect(views.every((o) => o.issues.length === 0)).toBe(true);
    expect(v('derby-gibb-river-rd').destinations.map((d) => d.name)).toEqual(['Windjana Gorge', 'Tunnel Creek']);
    expect(v('kununurra-lake-argyle')).toMatchObject({ pos: 3, count: 3 });
  });

  it('invents no dates: every outing date is to be decided', () => {
    expect(views.every((o) => o.date === '')).toBe(true);
  });

  it('adds no nights and keeps day-trip km out of the towing km', () => {
    const st = tripStats(stops);
    expect(stops).toHaveLength(61);
    expect(st.totalNights).toBe(178);
    const towing = st.towingKm;
    const d = dayTripDriving(views, routeFile.routes);
    expect(d.routed).toBe(5);
    expect(d.km).toBeGreaterThan(0);
    expect(tripStats(stops).towingKm).toBe(towing);
  });

  it('cars-only return outing: Derby goes out by road through both places and drives back to base', () => {
    const s = summarizeOuting(v('derby-gibb-river-rd'), routeFile.routes);
    expect(s.legs.map((l) => `${l.direction}:${l.mode}:${l.toName}`)).toEqual([
      'out:drive:Windjana Gorge',
      'out:drive:Tunnel Creek',
      'back:drive:base',
    ]);
    expect(s.legs[2].to).toEqual([byId('derby').lat, byId('derby').lng]);
    expect(s.allRoadRouted).toBe(true);
    expect(s.driveKm).toBe(Math.round(s.legs.reduce((n, l) => n + l.route!.km, 0)));
    expect(v('derby-gibb-river-rd').withParents).toBe(true); // from Derby's joining column
  });

  it('outing without Lauren’s parents: their N overrides the joining column', () => {
    const csv = dayTripsCsv.replace('kununurra-lake-argyle,kununurra,Lake Argyle,,,', 'kununurra-lake-argyle,kununurra,Lake Argyle,,N,');
    const o = linkOutings(parseOutingsCsv(csv).outings, stops).views.find((x) => x.id === 'kununurra-lake-argyle')!;
    expect(o.parentsAtBase).toBe(true);
    expect(o.parentsSetting).toBe(false);
    expect(o.withParents).toBe(false);
    expect(o.issues).toEqual([]);
  });

  it('flags parents marked as coming where the joining column does not list them', () => {
    const csv = `${OUT_HEAD}\nx,moree,Test,,Y,1,Somewhere,-29.4,149.9,drive,`;
    const o = linkOutings(parseOutingsCsv(csv).outings, stops).views[0];
    expect(o.withParents).toBe(true);
    expect(o.issues.join(' ')).toMatch(/joining column/);
  });

  it('ferry exception: Rottnest is a ferry there and back, never a drive across the water', () => {
    const s = summarizeOuting(v('perth-rottnest'), routeFile.routes);
    expect(s.legs.map((l) => `${l.direction}:${l.mode}:${l.toName}`)).toEqual(['out:ferry:Rottnest Island', 'back:ferry:base']);
    expect(s.hasFerry).toBe(true);
    expect(s.driveLegs).toBe(0);
    expect(s.driveKm).toBeNull();
    expect(s.legs.every((l) => l.route === null)).toBe(true);
    expect(v('perth-rottnest').destinations[0].notes).toMatch(/terminal to be decided/i);
  });

  it('once a terminal is chosen, the cars drive to it, the ferry crosses, and the way back retraces both', () => {
    const legs = outingLegs([-31.952, 115.861], [
      { seq: 1, name: 'Terminal', lat: -32.055, lng: 115.741, mode: 'drive', notes: '' },
      { seq: 2, name: 'Rottnest Island', lat: -32.007, lng: 115.521, mode: 'ferry', notes: '' },
    ]);
    expect(legs.map((l) => `${l.direction}:${l.mode}:${l.toName}`)).toEqual([
      'out:drive:Terminal',
      'out:ferry:Rottnest Island',
      'back:ferry:Terminal',
      'back:drive:base',
    ]);
    expect(legs.every((l) => l.route === null)).toBe(true); // no saved route: illustrative, no km
  });

  it('reports bad rows without failing, and unknown bases as warnings', () => {
    const csv = `${OUT_HEAD}\nq,nowhere,Q,,maybe,1,Bad,51.5,-0.1,hovercraft,`;
    const p = parseOutingsCsv(csv);
    expect(p.fatal).toEqual([]);
    expect(p.outings[0].issues.length).toBe(3);
    expect(linkOutings(p.outings, stops).warnings.join(' ')).toMatch(/not an id in the itinerary/);
    expect(parseOutingsCsv('<html>').fatal.length).toBe(1);
    expect(parseOutingsCsv('a,b\n1,2').fatal.join(' ')).toMatch(/missing column/);
  });

  it('every drive leg in the bundled trips has a saved road route for offline playback', () => {
    for (const o of views) for (const l of summarizeOuting(o, routeFile.routes).legs) if (l.mode === 'drive') expect(l.route).not.toBeNull();
  });

  it('loads day trips alongside the itinerary and keeps the last good copy', async () => {
    const m = new Map<string, string>();
    const storage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, val: string) => void m.set(k, val) };
    const mk = (r: Record<string, () => Response>): Deps => ({
      storage,
      baseUrl: '/b/',
      now: () => new Date('2026-12-05T00:00:00Z'),
      fetch: (async (u: string) => {
        if (!r[u]) throw new TypeError('Failed to fetch');
        return r[u]();
      }) as typeof fetch,
    });
    const base = { '/b/config.json': () => new Response('{"sheetCsvUrl":""}'), '/b/trip-template.csv': () => new Response(template) };
    const ok = await loadTrip(mk({ ...base, '/b/day-trips.csv': () => new Response(dayTripsCsv) }));
    expect(ok.dayTrips?.source).toBe('template');
    expect(readSaved(storage, DAY_TRIPS_KEY)?.csv).toBe(dayTripsCsv);
    const bad = await loadTrip(mk({ ...base, '/b/day-trips.csv': () => new Response('<html>sign in</html>') }));
    expect(bad.dayTrips?.csv).toBe(dayTripsCsv);
    expect(bad.dayTripsError).toMatch(/web page/);
    expect(bad.parsed?.stops).toHaveLength(61);
    const offline = await loadTrip(mk({}));
    expect(offline.dayTrips?.csv).toBe(dayTripsCsv);
  });
});

const OUT_HEAD = 'outing_id,base_id,outing_title,date,lauren_parents,seq,destination,lat,lng,travel_mode,notes';

describe('booking links', () => {
  it('offers a place to stay for every overnight stop and skips home', () => {
    const linked = stops.filter((s) => s.bookingUrl).map((s) => s.id).sort();
    expect(linked).toEqual(stops.filter(s => !s.isHome).map(s => s.id).sort());
    expect(linked).toHaveLength(60);
    const free = stops.filter(s => s.stayKind === 'Free');
    expect(free).toHaveLength(6);
    expect(free.reduce((n, s) => n + s.nights, 0)).toBe(11);
    expect(free.every(s => s.bookingBackup)).toBe(true);
    expect(free.filter(s => s.status === 'To book').map(s => s.id)).toEqual(['swan-hill']);
    expect(stops.filter(s => s.stayKind === 'Value').reduce((n, s) => n + s.nights, 0)).toBe(10);
    for (const s of stops) {
      for (const href of [s.bookingUrl, s.bookingBackup?.url, s.stayRules?.url]) {
        if (href) expect(new URL(href).protocol).toBe('https:');
      }
    }
    expect(byId('albany').bookingName).toMatch(/Emu Beach.*ensuite/);
    expect(byId('albany').bookingBackup?.name).toMatch(/powered/);
    expect(byId('coral-bay').stayKind).toBe('Check');
    expect(byId('karijini-dales').parkInfoUrl).toBe('https://exploreparks.dbca.wa.gov.au/site/dales-campground');
    expect(byId('karijini-dales').bookingUrl).toBe('https://parkstay.dbca.wa.gov.au/search-availability/information/?campground_id=139');
    expect(byId('karijini-dales').bookingNote).toMatch(/180 days/);
    expect(byId('cape-range-np').parkInfoUrl).toBe('https://exploreparks.dbca.wa.gov.au/site/osprey-bay-campground');
    expect(byId('cape-range-np').bookingUrl).toBe('https://parkstay.dbca.wa.gov.au/search-availability/information/?campground_id=33');
    expect(byId('cape-range-np').bookingBackup?.url).toBe('https://parkstay.dbca.wa.gov.au/search-availability/information/?campground_id=22');
    const override = parseTripCsv('id,order,region,place,start_date,end_date,lat,lng,status,booking_url\ncape-range-np,1,Coral Coast,Cape Range NP,2027-07-20,2027-07-27,-22,114,To book,https://example.org/own').stops[0];
    expect(override.bookingUrl).toBe('https://example.org/own');
    expect(override.bookingBackup).toBeUndefined();
    expect(override.parkInfoUrl).toBeUndefined();
    expect(byId('perth').bookingName).toMatch(/Karrinyup/);
  });

  it('routes to reservation forms without losing alternative contact methods', () => {
    expect(byId('albany').bookingUrl).toBe('https://bookingsau.newbook.cloud/big4emubeach/index.php');
    expect(byId('albany').bookingPhone).toBe('08 9844 1147');
    expect(byId('albany').parkInfoUrl).toContain('ensuite-sites');
    expect(byId('mildura').bookingUrl).toContain('/586/1/');
    expect(byId('coral-bay').callFirst).toBe(true);
    expect(byId('coral-bay').bookingUrl).toContain('/book-now/');
    for (const s of stops) {
      if (s.bookingPhone) expect(s.bookingPhone.replace(/ /g, '')).toMatch(/^\d{10}$/);
      if (s.callFirst) expect(s.bookingPhone).toBeTruthy();
      if (s.parkInfoUrl) expect(new URL(s.parkInfoUrl).protocol).toBe('https:');
    }
  });

  it('removes suggestions after booking or overriding them and flags overlong stays', () => {
    const stay = (status: string, end: string, url = '') => parseTripCsv(
      'id,order,region,place,start_date,end_date,lat,lng,status,booking_url\n' +
      'geraldton,1,WA,Geraldton,2027-07-05,' + end + ',-28,114,' + status + ',' + url
    ).stops[0];
    expect(stay('Booked', '2027-07-06').bookingUrl).toBe('');
    expect(stay('Flexible', '2027-07-07').stayKind).toBe('Check');
    expect(stay('Flexible', '2027-07-06', 'https://example.org/custom').stayKind).toBeUndefined();
  });

  it('builds date-aware Wilpena links without guest or private data, and leaves overrides untouched', () => {
    const header = 'id,order,region,place,start_date,end_date,lat,lng,status,booking_url';
    const stay = (end: string, link = '') => parseTripCsv(
      header + '\nwilpena-pound,1,SA,Wilpena Pound,2027-05-05,' + end + ',-31.5,138.6,To book,' + link
    ).stops[0];
    const link = new URL(stay('2027-05-10').bookingUrl);
    expect(link.hostname).toBe('www.discoveryholidayparks.com.au');
    expect(link.search).toBe('?arrive=2027-05-05&depart=2027-05-10');
    expect(new URL(stay('2027-05-02').bookingUrl).search).toBe('');
    expect(stay('2027-05-12', 'https://example.org/book').bookingUrl).toBe('https://example.org/book');
  });

  it('keeps map searches separate from bookings and encodes place names', () => {
    const url = new URL(parkSearch('Exmouth (town)', 'WA'));
    expect(url.searchParams.get('query')).toBe('caravan parks Exmouth WA Australia');
    expect(new URL(parkSearch('A & B', 'VIC')).searchParams.get('query')).toBe('caravan parks A & B VIC Australia');
  });

  it('uses the Sheet booking_url first, ignores non-web links and needs no new columns', () => {
    const header = 'id,order,region,place,start_date,end_date,lat,lng,status,booking_url,booking_name';
    const csv = `${header}
karijini-dales,1,Pilbara,Karijini (Dales campground),2027-07-30,2027-08-04,-22.47,118.55,To book,https://example.org/book,Our pick
a,2,Pilbara,Somewhere,2027-08-04,2027-08-05,-22.4,118.5,To book,javascript:alert(1),
karijini-dales-x,3,Pilbara,Karijini,2027-08-05,2027-08-06,-22.4,118.5,To book,,
cape-range-np,4,Coral Coast,Broome,2027-08-06,2027-08-07,-17.9,122.2,To book,,
`;
    const r = parseTripCsv(csv);
    const [a, b, c, d2] = r.stops;
    expect(a).toMatchObject({ bookingUrl: 'https://example.org/book', bookingName: 'Our pick', bookingNote: '' });
    expect(b.bookingUrl).toBe('');
    expect(b.issues.join(' ')).toMatch(/not a web link/);
    expect(c.bookingUrl).toBe('');
    expect(d2.bookingUrl).toBe(''); // id matches but the place does not
    const old = parseTripCsv(template.split('\n').map((l) => l.split(',').slice(0, 23).join(',')).join('\n'));
    expect(old.warnings.join(' ')).not.toMatch(/booking_url/);
  });
});
