/**
 * Destination photo stories: a separate, researched manifest
 * (public/trip-photo-galleries.json) of five photos per main-trip stop and
 * planned day trip, bound to the itinerary by place + arrival date, and to day
 * trips by an optional gallery_id column (or by base and name).
 *
 * The photos are local files under public/trip-photos/. They are not in the
 * service worker's precache: they are saved for offline use only when someone
 * downloads them (see photoCache.ts).
 */
import type { OutingView } from './outings';
import type { Stop } from './types';

export interface PhotoSource {
  title: string;
  url: string;
}

export interface Photo {
  id: string;
  title: string;
  caption: string;
  alt: string;
  /** Path under the site base, e.g. trip-photos/moree/01.webp */
  asset: string;
  fit: 'contain' | 'cover';
  source_title: string;
  source_page: string;
  download_url: string;
  original_download_url?: string;
  catalogue_url?: string;
  creator: string;
  license: string;
  license_url: string;
  modifications: string;
  photo_date?: string;
  asset_width: number;
  asset_height: number;
  asset_bytes: number;
  sha256: string;
}

export interface Gallery {
  id: string;
  name: string;
  type?: string;
  research_note?: string;
  activity_sources?: PhotoSource[];
  photos: Photo[];
}

export interface StopBinding {
  order: number;
  place: string;
  region: string;
  start_date: string;
  end_date: string;
  nights: number;
  gallery_id: string;
  match_existing_stop: { place: string; start_date: string };
}

export interface DayTripBinding {
  gallery_id: string;
  name: string;
  base_gallery_id: string;
  stay_start: string;
  stay_end: string;
  outing_date: string | null;
  transport: 'car' | 'ferry' | string;
  returns_to_base: boolean;
  towing: boolean;
  participation?: string;
}

export interface PhotoManifest {
  schema_version: number;
  researched_on: string;
  stop_bindings: StopBinding[];
  day_trips: DayTripBinding[];
  galleries: Gallery[];
}

export const PHOTOS_PER_GALLERY = 5;
export const MANIFEST_PATH = 'trip-photo-galleries.json';

/** Basic shape check, so a bad file can't break the app. */
export function asManifest(j: unknown): PhotoManifest | null {
  if (!j || typeof j !== 'object') return null;
  const m = j as Partial<PhotoManifest>;
  if (!Array.isArray(m.galleries) || !Array.isArray(m.stop_bindings)) return null;
  return { schema_version: m.schema_version ?? 1, researched_on: m.researched_on ?? '', stop_bindings: m.stop_bindings, day_trips: m.day_trips ?? [], galleries: m.galleries };
}

/** The local URL of a photo, under the app's base path. The ?v= part changes when the file does, so saved copies never go stale. */
export function photoUrl(baseUrl: string, p: Pick<Photo, 'asset' | 'sha256'>): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${base}${p.asset.replace(/^\/+/, '')}${p.sha256 ? `?v=${p.sha256.slice(0, 10)}` : ''}`;
}

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim();
const words = (s: string) => norm(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 2 && !['and', 'the', 'road', 'gorge', 'river', 'creek', 'island', 'lake'].includes(w));

export interface PhotoIndex {
  galleries: Map<string, Gallery>;
  /** Stop id → gallery, for main-trip stops only. */
  byStop: Map<string, Gallery>;
  /** Outing id → gallery. */
  byOuting: Map<string, Gallery>;
  /** Stop id → the manifest binding's region (used to group downloads). */
  stopRegion: Map<string, string>;
  warnings: string[];
}

export const EMPTY_PHOTOS: PhotoIndex = { galleries: new Map(), byStop: new Map(), byOuting: new Map(), stopRegion: new Map(), warnings: [] };

/**
 * Bind galleries to the app's own stop and outing ids. Each stop binding
 * matches once on place + arrival date (so the two Esperance stays each get
 * the shared gallery); day trips use the outing's gallery_id when the Sheet
 * has one, otherwise their base stop and name.
 */
export function bindPhotos(m: PhotoManifest | null, stops: Stop[], outings: OutingView[]): PhotoIndex {
  if (!m) return EMPTY_PHOTOS;
  const warnings: string[] = [];
  const galleries = new Map(m.galleries.map((g) => [g.id, g]));
  const byStop = new Map<string, Gallery>();
  const stopRegion = new Map<string, string>();
  const stopForGallery = new Map<string, Stop[]>();
  for (const b of m.stop_bindings) {
    const g = galleries.get(b.gallery_id);
    const want = b.match_existing_stop ?? { place: b.place, start_date: b.start_date };
    const hits = stops.filter((s) => !s.isHome && norm(s.place) === norm(want.place) && s.startDate === want.start_date);
    if (!g) warnings.push(`Photos: gallery "${b.gallery_id}" for ${b.place} is missing from the photo manifest.`);
    if (hits.length !== 1) {
      warnings.push(`Photos: ${b.place} (${b.start_date}) ${hits.length ? 'matches more than one stop' : 'is not in the itinerary any more'}, so its photos aren't shown.`);
      continue;
    }
    if (!g) continue;
    byStop.set(hits[0].id, g);
    stopRegion.set(hits[0].id, b.region);
    stopForGallery.set(g.id, [...(stopForGallery.get(g.id) ?? []), hits[0]]);
  }

  const byOuting = new Map<string, Gallery>();
  const used = new Set<string>();
  // An explicit gallery_id on the outing wins.
  for (const o of outings) {
    if (!o.galleryId) continue;
    const g = galleries.get(o.galleryId);
    if (g) {
      byOuting.set(o.id, g);
      used.add(g.id);
    } else warnings.push(`Photos: day trip "${o.title}" names gallery "${o.galleryId}", which isn't in the photo manifest.`);
  }
  // Otherwise match the manifest's day trip by base stop and name.
  for (const t of m.day_trips) {
    if (used.has(t.gallery_id)) continue;
    const g = galleries.get(t.gallery_id);
    if (!g) continue;
    const bases = new Set((stopForGallery.get(t.base_gallery_id) ?? []).map((s) => s.id));
    const tw = words(t.name);
    const match = outings.find((o) => !byOuting.has(o.id) && !o.galleryId && bases.has(o.base.id) && tw.length > 0 && tw.every((w) => words(`${o.title} ${o.destinations.map((d) => d.name).join(' ')}`).includes(w)));
    if (match) {
      byOuting.set(match.id, g);
      used.add(g.id);
    } else if (outings.length) warnings.push(`Photos: no day trip matches "${t.name}", so its photos aren't shown.`);
  }
  return { galleries, byStop, byOuting, stopRegion, warnings };
}

/**
 * Share an outing's five photos between its destinations without repeating
 * any: a photo goes to the destination named in its title, and a photo that
 * names none stays with the one before it. If the photos don't fall into
 * order, they all show at the last destination.
 */
export function photosByDestination(g: Gallery, destNames: string[]): number[][] {
  const out: number[][] = destNames.map(() => []);
  if (!destNames.length) return out;
  const keys = destNames.map((n) => words(n));
  let cur = 0;
  let ordered = true;
  g.photos.forEach((p, k) => {
    const t = words(p.title);
    const hit = keys.findIndex((ws) => ws.length > 0 && ws.some((w) => t.includes(w)));
    if (hit >= 0) {
      if (hit < cur) ordered = false;
      cur = hit;
    }
    out[cur].push(k);
  });
  if (!ordered) return destNames.map((_, d) => (d === destNames.length - 1 ? g.photos.map((_, k) => k) : []));
  return out;
}

/** Download groups: one per manifest region, in trip order, with day-trip galleries under their base's region. */
export interface PhotoGroup {
  key: string;
  title: string;
  galleries: Gallery[];
}

export function photoGroups(m: PhotoManifest | null): PhotoGroup[] {
  if (!m) return [];
  const gal = new Map(m.galleries.map((g) => [g.id, g]));
  const groups: PhotoGroup[] = [];
  const regionOf = new Map<string, string>();
  const add = (region: string, id: string) => {
    const g = gal.get(id);
    if (!g) return;
    let grp = groups.find((x) => x.key === region);
    if (!grp) groups.push((grp = { key: region, title: region, galleries: [] }));
    if (!grp.galleries.includes(g)) grp.galleries.push(g);
  };
  for (const b of m.stop_bindings) {
    regionOf.set(b.gallery_id, b.region);
    add(b.region, b.gallery_id);
  }
  for (const t of m.day_trips) add(regionOf.get(t.base_gallery_id) ?? 'Day trips', t.gallery_id);
  return groups;
}

export function galleryBytes(gs: Gallery[]): number {
  return gs.reduce((n, g) => n + g.photos.reduce((k, p) => k + (p.asset_bytes || 0), 0), 0);
}

export function formatMB(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(bytes < 10_000_000 ? 1 : 0)} MB`;
}

/** Problems with the manifest itself: each gallery needs exactly five distinct photos with full credits. */
export function checkManifest(m: PhotoManifest): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  for (const g of m.galleries) {
    if (ids.has(g.id)) out.push(`Duplicate gallery ${g.id}`);
    ids.add(g.id);
    if (g.photos.length !== PHOTOS_PER_GALLERY) out.push(`${g.id}: ${g.photos.length} photos`);
    if (new Set(g.photos.map((p) => p.asset)).size !== g.photos.length) out.push(`${g.id}: repeated photo`);
    for (const p of g.photos) {
      for (const k of ['source_title', 'source_page', 'creator', 'license', 'license_url', 'asset', 'title', 'caption'] as const) {
        if (!p[k]) out.push(`${p.id}: no ${k}`);
      }
      if (/^\/|^https?:/.test(p.asset)) out.push(`${p.id}: asset must be a relative path`);
    }
  }
  return out;
}
