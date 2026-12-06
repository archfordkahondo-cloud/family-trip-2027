import { existsSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseTripCsv } from '../src/lib/csv';
import { linkOutings, parseOutingsCsv } from '../src/lib/outings';
import { asManifest, bindPhotos, checkManifest, photoGroups, photosByDestination, photoUrl, galleryBytes } from '../src/lib/photos';
import { presentationSlides } from '../src/lib/regions';

const read = (p: string) => readFileSync(new URL(`../public/${p}`, import.meta.url));
const manifest = asManifest(JSON.parse(read('trip-photo-galleries.json').toString('utf8')))!;
const { stops } = parseTripCsv(read('trip-template.csv').toString('utf8'));
const dayTripsCsv = read('day-trips.csv').toString('utf8');
const outings = linkOutings(parseOutingsCsv(dayTripsCsv).outings, stops).views;
const photos = bindPhotos(manifest, stops, outings);
const OLD_HEAD = 'outing_id,base_id,outing_title,date,lauren_parents,seq,destination,lat,lng,travel_mode,notes';

describe('photo manifest', () => {
  it('has 53 galleries of exactly five distinct photos, with full credits', () => {
    expect(manifest.galleries).toHaveLength(53);
    expect(checkManifest(manifest)).toEqual([]);
    const all = manifest.galleries.flatMap((g) => g.photos);
    expect(all).toHaveLength(265);
    expect(new Set(all.map((p) => p.asset)).size).toBe(265);
    expect(new Set(all.map((p) => p.download_url)).size).toBe(265);
  });

  it('has 48 main-stop bindings and 6 day-trip bindings', () => {
    expect(manifest.stop_bindings).toHaveLength(48);
    expect(manifest.day_trips).toHaveLength(6);
  });

  it('every photo is a local file whose size and checksum match the manifest', () => {
    for (const p of manifest.galleries.flatMap((g) => g.photos)) {
      const f = new URL(`../public/${p.asset}`, import.meta.url);
      expect(existsSync(f), p.asset).toBe(true);
      const b = readFileSync(f);
      expect(b.subarray(8, 12).toString('ascii'), p.asset).toBe('WEBP');
      expect(statSync(f).size, p.asset).toBe(p.asset_bytes);
      expect(createHash('sha256').update(b).digest('hex'), p.asset).toBe(p.sha256);
    }
  });

  it('resolves photo paths under the site base, never the domain root', () => {
    const p = manifest.galleries[0].photos[0];
    expect(photoUrl('/family-trip-2027/', p)).toMatch(/^\/family-trip-2027\/trip-photos\/moree\/01\.webp\?v=[0-9a-f]{10}$/);
    expect(photoUrl('/family-trip-2027', p)).toMatch(/^\/family-trip-2027\/trip-photos\//);
  });
});

describe('binding photos to the itinerary', () => {
  it('binds 48 main stops, Moree to Kununurra, with no warnings', () => {
    expect(photos.warnings).toEqual([]);
    expect(photos.byStop.size).toBe(48);
    const bound = stops.filter((s) => photos.byStop.has(s.id));
    expect(bound[0].place).toBe('Moree');
    expect(bound[bound.length - 1].place).toBe('Kununurra');
  });

  it('gives both Esperance town stays the shared five-photo gallery', () => {
    const esp = stops.filter((s) => s.place === 'Esperance (town)');
    expect(esp).toHaveLength(2);
    for (const s of esp) expect(photos.byStop.get(s.id)?.id).toBe('esperance');
    expect(new Set(photos.byStop.values()).size).toBe(47);
  });

  it('gives no gallery to Timber Creek or any later stop', () => {
    const k = stops.findIndex((s) => s.place === 'Timber Creek');
    expect(k).toBeGreaterThan(0);
    for (const s of stops.slice(k)) expect(photos.byStop.has(s.id), s.place).toBe(false);
    expect(stops.filter((s) => s.region === 'NT & home').every((s) => !photos.byStop.has(s.id))).toBe(true);
  });

  it('binds all six day trips by gallery_id', () => {
    expect(photos.byOuting.size).toBe(6);
    expect(Object.fromEntries([...photos.byOuting].map(([k, g]) => [k, g.id]))).toEqual({
      'derby-gibb-river-rd': 'windjana-tunnel-creek',
      'halls-creek-wolfe-creek': 'wolfe-creek',
      'kununurra-el-questro': 'el-questro',
      'kununurra-emma-gorge': 'emma-gorge',
      'kununurra-lake-argyle': 'lake-argyle',
      'perth-rottnest': 'rottnest',
    });
  });

  it('still binds day trips from an older Sheet tab with no gallery_id column', () => {
    const old = [OLD_HEAD, ...dayTripsCsv.trim().split('\n').slice(1).map((l) => l.split(',').slice(0, 11).join(','))].join('\n');
    const views = linkOutings(parseOutingsCsv(old).outings, stops).views;
    expect(views.every((v) => v.galleryId === '')).toBe(true);
    const p = bindPhotos(manifest, stops, views);
    expect(p.warnings).toEqual([]);
    expect([...p.byOuting.values()].map((g) => g.id).sort()).toEqual(['el-questro', 'emma-gorge', 'lake-argyle', 'rottnest', 'windjana-tunnel-creek', 'wolfe-creek']);
  });

  it('warns, rather than guessing, when a stop has moved', () => {
    const moved = stops.map((s) => (s.place === 'Broome' ? { ...s, startDate: '2027-08-01' } : s));
    const p = bindPhotos(manifest, moved, outings);
    expect(p.byStop.size).toBe(47);
    expect(p.warnings.join(' ')).toMatch(/Broome .* not in the itinerary/);
  });

  it('leaves the itinerary alone: 61 rows, 178 nights, 58 slides', () => {
    expect(stops).toHaveLength(61);
    expect(stops.reduce((n, s) => n + s.nights, 0)).toBe(178);
    expect(presentationSlides(stops, outings)).toHaveLength(58);
  });

  it('adds up to 54 cards and 270 photo slots', () => {
    const cards = [...photos.byStop.values(), ...photos.byOuting.values()];
    expect(cards).toHaveLength(54);
    expect(cards.reduce((n, g) => n + g.photos.length, 0)).toBe(270);
  });
});

describe('day-trip photos per destination', () => {
  it('shares the Windjana & Tunnel Creek gallery across its two places without repeats', () => {
    const g = photos.byOuting.get('derby-gibb-river-rd')!;
    const o = outings.find((x) => x.id === 'derby-gibb-river-rd')!;
    const shares = photosByDestination(g, o.destinations.map((d) => d.name));
    expect(shares).toEqual([[0, 1, 2], [3, 4]]);
  });

  it('shows a one-place outing’s photos at that place', () => {
    const g = photos.byOuting.get('perth-rottnest')!;
    expect(photosByDestination(g, ['Rottnest Island'])).toEqual([[0, 1, 2, 3, 4]]);
  });
});

describe('download groups', () => {
  it('covers every gallery once, by region, with day trips under their base region', () => {
    const groups = photoGroups(manifest);
    expect(groups.map((g) => g.title)).toEqual(['NSW', 'VIC', 'SA', 'Nullarbor', 'South-west WA', 'Perth', 'Coral Coast', 'Pilbara', 'Kimberley']);
    const ids = groups.flatMap((g) => g.galleries.map((x) => x.id));
    expect(ids).toHaveLength(53);
    expect(new Set(ids).size).toBe(53);
    expect(groups.find((g) => g.title === 'Perth')!.galleries.map((g) => g.id)).toContain('rottnest');
    expect(galleryBytes(manifest.galleries)).toBeGreaterThan(1_000_000);
  });
});
