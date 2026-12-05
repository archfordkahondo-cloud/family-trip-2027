/**
 * Builds public/data/day-trip-routes.json: road routes for every drive leg of
 * every day trip in public/day-trips.csv, so the app can animate them offline.
 *
 * Routes come from the public OSRM demo server (OpenStreetMap data, ODbL).
 * Run it by hand after changing day trips (needs internet):
 *   npm run routes
 * Legs it can't route are left out, and the app draws them as illustrative
 * straight lines.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import Papa from 'papaparse';
import { outingLegs, parseOutingsCsv, routeKey, type LatLngT, type RouteFile, type SavedRoute } from '../src/lib/outings.ts';

const root = new URL('..', import.meta.url);
const trips = parseOutingsCsv(readFileSync(new URL('public/day-trips.csv', root), 'utf8'));
const itinerary = Papa.parse<Record<string, string>>(readFileSync(new URL('public/trip-template.csv', root), 'utf8'), { header: true, skipEmptyLines: true }).data;
const out: RouteFile = {
  source: 'Road routes from OpenStreetMap data (© OpenStreetMap contributors, ODbL), calculated with the OSRM demo server. Distances are along the routed road, not checked against signage.',
  retrieved: new Date().toISOString().slice(0, 10),
  routes: {},
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function simplify(coords: LatLngT[], tol = 0.002): LatLngT[] {
  // Douglas-Peucker in degrees; plenty for an overview map.
  if (coords.length < 3) return coords;
  const keep = new Uint8Array(coords.length);
  keep[0] = keep[coords.length - 1] = 1;
  const stack: [number, number][] = [[0, coords.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ay, ax] = coords[a];
    const [by, bx] = coords[b];
    let best = -1;
    let bi = -1;
    for (let i = a + 1; i < b; i++) {
      const [py, px] = coords[i];
      const dx = bx - ax;
      const dy = by - ay;
      const len = dx * dx + dy * dy || 1e-12;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return coords.filter((_, i) => keep[i]).map(([y, x]) => [Number(y.toFixed(4)), Number(x.toFixed(4))]);
}

async function route(a: LatLngT, b: LatLngT): Promise<SavedRoute | null> {
  const url = `https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`;
  const res = await fetch(url, { headers: { 'User-Agent': 'trip-planner-route-builder/1.0' } });
  if (!res.ok) return null;
  const j = (await res.json()) as { code: string; routes?: { distance: number; geometry: { coordinates: [number, number][] } }[] };
  const r = j.routes?.[0];
  if (j.code !== 'Ok' || !r) return null;
  const coords = simplify(r.geometry.coordinates.map(([x, y]) => [y, x] as LatLngT));
  // Pin the ends to the exact points so the animation starts and ends on the markers.
  coords[0] = a;
  coords[coords.length - 1] = b;
  return { km: Math.round(r.distance / 100) / 10, coords };
}

for (const o of trips.outings) {
  const base = itinerary.find((s) => s.id === o.baseId);
  if (!base) { console.warn(`skip ${o.id}: base ${o.baseId} not in template`); continue; }
  const legs = outingLegs([Number(base.lat), Number(base.lng)], o.destinations);
  for (const leg of legs) {
    if (leg.mode !== 'drive') continue;
    const key = routeKey(leg.from, leg.to);
    if (out.routes[key]) continue;
    const r = await route(leg.from, leg.to);
    console.log(`${o.id} ${leg.direction} → ${leg.toName}: ${r ? `${r.km} km, ${r.coords.length} pts` : 'NOT ROUTED'}`);
    if (r) out.routes[key] = r;
    await sleep(1100);
  }
}
writeFileSync(new URL('public/data/day-trip-routes.json', root), JSON.stringify(out) + '\n');
console.log(`Saved ${Object.keys(out.routes).length} routes.`);
