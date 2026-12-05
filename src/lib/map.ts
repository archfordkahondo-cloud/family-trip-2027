import L from 'leaflet';
import { travelsWithParents } from './convoy';
import type { DayTrip, Stop } from './types';
import { RIG_HEIGHT, rigSvg, rigWidth, type Rig } from './vehicles';

/**
 * Map layers:
 *  1. Bundled Australia outline (Natural Earth, public domain). Always shown, works offline.
 *  2. OpenStreetMap standard tiles, only while online, only for the area being viewed.
 *     They are never prefetched or saved for offline use (OSMF tile usage policy).
 */
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIB = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const NE_ATTRIB = 'Outline: <a href="https://www.naturalearthdata.com/">Natural Earth</a> (public domain)';
const AU_BOUNDS = L.latLngBounds([-44, 112.5], [-10, 154]);

const STATE_LABELS: [string, number, number][] = [
  ['WA', -25.5, 121.5], ['NT', -19.5, 133.4], ['SA', -30.2, 135.2], ['QLD', -22.5, 144.5],
  ['NSW', -32.3, 146.6], ['VIC', -36.9, 143.6], ['TAS', -42.1, 146.6],
];

let statesPromise: Promise<GeoJSON.FeatureCollection | null> | null = null;
function loadStates(): Promise<GeoJSON.FeatureCollection | null> {
  statesPromise ??= fetch(`${import.meta.env.BASE_URL}data/australia-states.geojson`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return statesPromise;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

const STATUS_CLASS: Record<string, string> = { Booked: 'booked', 'To book': 'tobook', Flexible: 'flexible', '': 'none' };

function pinHtml(s: Stop, opts: { selected: boolean; current: boolean; dim: boolean }): string {
  const cls = [
    'pin',
    s.isHome ? 'pin-home' : `pin-${STATUS_CLASS[s.status] ?? 'none'}`,
    opts.selected ? 'pin-selected' : '',
    opts.current ? 'pin-current' : '',
    opts.dim ? 'pin-dim' : '',
  ].join(' ');
  const star = s.mustSee ? '<span class="pin-star" aria-hidden="true">★</span>' : '';
  return `<span class="${cls}">${s.isHome ? '⌂' : s.index}${star}</span>`;
}

export interface TripMapOptions {
  onSelect?: (id: string) => void;
  interactive?: boolean;
}

export class TripMap {
  map: L.Map;
  private tiles: L.TileLayer;
  private markers = new Map<string, L.Marker>();
  private route: L.Polyline;
  private routeBase: L.Polyline;
  private stops: Stop[] = [];
  private selected: string | null = null;
  private current: string | null = null;
  private focusIds: Set<string> | null = null;
  private anim = 0;
  private onlineHandler = () => this.syncTiles();
  /** Presentation vehicles and day-trip lines. */
  private vehicleLayer = L.layerGroup();
  private tripLayer = L.layerGroup();
  private run = 0;
  private timers: number[] = [];

  constructor(el: HTMLElement, private opts: TripMapOptions = {}) {
    const interactive = opts.interactive ?? true;
    this.map = L.map(el, {
      zoomSnap: 0.25,
      minZoom: 3,
      maxZoom: 13,
      maxBounds: L.latLngBounds([-50, 100], [0, 165]),
      worldCopyJump: false,
      zoomControl: interactive,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      keyboard: interactive,
    });
    this.map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    this.map.attributionControl.addAttribution(NE_ATTRIB);
    this.map.fitBounds(AU_BOUNDS);

    this.map.createPane('outline').style.zIndex = '150';
    const vp = this.map.createPane('vehicles');
    vp.style.zIndex = '650';
    vp.style.pointerEvents = 'none';
    this.tripLayer.addTo(this.map);
    this.vehicleLayer.addTo(this.map);
    this.tiles = L.tileLayer(OSM_URL, { maxZoom: 19, attribution: OSM_ATTRIB });

    loadStates().then((fc) => {
      if (!fc) return;
      L.geoJSON(fc, {
        pane: 'outline',
        interactive: false,
        style: { color: '#a8865a', weight: 1, fillColor: '#ecdcbf', fillOpacity: 1 },
      }).addTo(this.map);
    });
    for (const [abbr, lat, lng] of STATE_LABELS) {
      L.marker([lat, lng], {
        interactive: false,
        keyboard: false,
        pane: 'outline',
        icon: L.divIcon({ className: 'state-label', html: abbr, iconSize: [40, 16], iconAnchor: [20, 8] }),
      }).addTo(this.map);
    }

    this.routeBase = L.polyline([], { color: '#b5532a', weight: 2, opacity: 0.35, dashArray: '4 6', interactive: false }).addTo(this.map);
    this.route = L.polyline([], { color: '#b5532a', weight: 3.5, opacity: 0.9, interactive: false }).addTo(this.map);

    window.addEventListener('online', this.onlineHandler);
    window.addEventListener('offline', this.onlineHandler);
    this.syncTiles();
  }

  /** Detailed tiles only while online; offline the bundled outline shows instead. */
  syncTiles() {
    const online = navigator.onLine;
    if (online && !this.map.hasLayer(this.tiles)) this.tiles.addTo(this.map);
    if (!online && this.map.hasLayer(this.tiles)) this.tiles.remove();
    this.map.getContainer().classList.toggle('map-offline', !online);
  }

  get hasDetailTiles(): boolean {
    return this.map.hasLayer(this.tiles);
  }

  destroy() {
    this.clearScene();
    window.removeEventListener('online', this.onlineHandler);
    window.removeEventListener('offline', this.onlineHandler);
    this.map.remove();
  }

  private located(stops = this.stops) {
    return stops.filter((s) => s.lat != null && s.lng != null);
  }

  setStops(stops: Stop[]) {
    this.stops = stops;
    for (const m of this.markers.values()) m.remove();
    this.markers.clear();
    for (const s of this.located()) {
      const m = L.marker([s.lat!, s.lng!], {
        title: `${s.isHome ? 'Home' : `Stop ${s.index}`}: ${s.place}`,
        alt: s.place,
        riseOnHover: true,
        keyboard: this.opts.interactive ?? true,
        icon: this.icon(s),
      });
      m.on('click', () => this.opts.onSelect?.(s.id));
      m.addTo(this.map);
      this.markers.set(s.id, m);
    }
    this.route.setLatLngs(this.pathLatLngs());
    this.routeBase.setLatLngs([]);
  }

  /** Stops in route order. When there is a home row, the trip starts there too (leaving home). */
  private pathStops(): Stop[] {
    const located = this.located();
    const home = located.find((s) => s.isHome);
    return home && located[0] !== home ? [home, ...located] : located;
  }

  private pathLatLngs(stops = this.pathStops()): L.LatLng[] {
    return stops.map((s) => L.latLng(s.lat!, s.lng!));
  }

  private icon(s: Stop) {
    const selected = this.selected === s.id;
    const current = this.current === s.id;
    const dim = this.focusIds != null && !this.focusIds.has(s.id);
    return L.divIcon({
      className: 'pin-wrap',
      html: pinHtml(s, { selected, current, dim }),
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
  }

  private refreshIcons() {
    for (const s of this.located()) {
      const m = this.markers.get(s.id);
      if (!m) continue;
      m.setIcon(this.icon(s));
      m.setZIndexOffset(this.selected === s.id ? 1000 : this.current === s.id ? 900 : this.focusIds?.has(s.id) ? 500 : 0);
    }
  }

  setSelected(id: string | null) {
    this.selected = id;
    this.refreshIcons();
  }

  setCurrent(id: string | null) {
    this.current = id;
    this.refreshIcons();
  }

  fitAll(animate = false) {
    const pts = this.located().map((s) => L.latLng(s.lat!, s.lng!));
    const b = pts.length ? L.latLngBounds(pts) : AU_BOUNDS;
    this.map.fitBounds(b, { padding: [24, 24], animate });
  }

  flyToStop(id: string) {
    const s = this.stops.find((x) => x.id === id);
    if (s?.lat == null || s.lng == null) return;
    const z = Math.max(this.map.getZoom(), 6);
    if (prefersReducedMotion()) this.map.setView([s.lat, s.lng], z, { animate: false });
    else this.map.flyTo([s.lat, s.lng], z, { duration: 0.8 });
  }

  invalidate() {
    this.map.invalidateSize();
  }

  private frame(bounds: L.LatLngBounds, padding: L.PointExpression, maxZoom: number) {
    if (prefersReducedMotion()) this.map.fitBounds(bounds, { padding, animate: false, maxZoom });
    else this.map.flyToBounds(bounds, { padding, duration: 1.2, maxZoom });
  }

  private setFocus(ids: string[] | null, selected: string | null) {
    this.focusIds = ids ? new Set(ids) : null;
    this.selected = selected;
    this.refreshIcons();
  }

  // ---------- Presentation vehicles ----------

  /** Stop anything still animating from the previous slide. */
  private clearScene() {
    this.run++;
    cancelAnimationFrame(this.anim);
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    this.vehicleLayer.clearLayers();
    this.tripLayer.clearLayers();
  }

  private later(fn: () => void, ms: number) {
    const run = this.run;
    this.timers.push(window.setTimeout(() => run === this.run && fn(), ms));
  }

  /** Run `fn` once the map has finished moving (or after a fallback delay). */
  private afterMove(fn: () => void) {
    const run = this.run;
    let done = false;
    const go = () => {
      this.map.off('moveend', go);
      if (done || run !== this.run) return;
      done = true;
      fn();
    };
    this.map.on('moveend', go);
    this.later(go, 1800);
  }

  private vehicleScale() {
    return this.map.getSize().x < 700 ? 0.7 : 1;
  }

  private rigIcon(rig: Rig, flip: boolean) {
    const scale = this.vehicleScale();
    const w = rigWidth(rig, scale);
    const h = Math.round(RIG_HEIGHT * scale);
    return L.divIcon({ className: 'rig', html: rigSvg(rig, flip, scale), iconSize: [w, h], iconAnchor: [w / 2, h - 5] });
  }

  private addRig(rig: Rig, at: L.LatLng, flip = false) {
    const marker = L.marker(at, { pane: 'vehicles', interactive: false, keyboard: false, icon: this.rigIcon(rig, flip) });
    marker.addTo(this.vehicleLayer);
    return { rig, flip, marker };
  }

  /** Gap in pixels between the centres of vehicle k-1 and k in single file. */
  private gaps(rigs: Rig[]): number[] {
    const s = this.vehicleScale();
    const out = [0];
    for (let k = 1; k < rigs.length; k++) out.push(out[k - 1] + rigWidth(rigs[k - 1], s) / 2 + rigWidth(rigs[k], s) / 2 + 6);
    return out;
  }

  /** Park vehicles in single file at `at`, the followers back along the direction of arrival. */
  private park(rigs: Rig[], at: L.LatLng, from: L.LatLng | null) {
    this.vehicleLayer.clearLayers();
    const p = this.map.latLngToLayerPoint(at);
    let ux = 1;
    let uy = 0;
    if (from) {
      const q = this.map.latLngToLayerPoint(from);
      const len = Math.hypot(p.x - q.x, p.y - q.y);
      if (len > 1) { ux = (p.x - q.x) / len; uy = (p.y - q.y) / len; }
    }
    const flip = ux < 0;
    const gaps = this.gaps(rigs);
    return rigs.map((rig, k) => this.addRig(rig, this.map.layerPointToLatLng(L.point(p.x - ux * gaps[k], p.y - uy * gaps[k])), flip));
  }

  /**
   * Drive vehicles in single file along `path`. If `line` is given it grows behind
   * the lead vehicle, after the points in `lineBefore`.
   */
  private drive(
    path: L.LatLng[],
    rigs: Rig[],
    opts: { line?: L.Polyline; lineBefore?: L.LatLng[]; pxPerSec?: number; maxMs?: number },
    done: () => void,
  ) {
    this.vehicleLayer.clearLayers();
    const pp = path.map((x) => this.map.latLngToLayerPoint(x));
    const cum = [0];
    for (let i = 1; i < pp.length; i++) cum.push(cum[i - 1] + pp[i - 1].distanceTo(pp[i]));
    const total = cum[cum.length - 1];
    const movers = rigs.map((r) => this.addRig(r, path[0]));
    const gaps = this.gaps(rigs);
    const before = opts.lineBefore ?? [];
    if (total < 2) {
      opts.line?.setLatLngs([...before, ...path]);
      this.park(rigs, path[path.length - 1], path[0]);
      done();
      return;
    }
    const duration = Math.min(opts.maxMs ?? 3500, Math.max(1000, (total / (opts.pxPerSec ?? 240)) * 1000));
    const at = (d: number) => {
      const dd = Math.max(0, Math.min(total, d));
      let i = 1;
      while (i < pp.length - 1 && cum[i] < dd) i++;
      const a = pp[i - 1];
      const b = pp[i];
      const f = (dd - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return { pt: L.point(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f), seg: i - 1, west: b.x < a.x - 0.5 };
    };
    const start = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      const d = eased * total;
      movers.forEach((m, k) => {
        const pos = at(d - gaps[k]);
        m.marker.setLatLng(this.map.layerPointToLatLng(pos.pt));
        if (pos.west !== m.flip && (d - gaps[k] > 0 || k === 0)) {
          m.flip = pos.west;
          m.marker.setIcon(this.rigIcon(m.rig, m.flip));
        }
      });
      if (opts.line) {
        const lead = at(d);
        opts.line.setLatLngs([...before, ...path.slice(0, lead.seg + 1), this.map.layerPointToLatLng(lead.pt)]);
      }
      if (p < 1) this.anim = requestAnimationFrame(step);
      else done();
    };
    this.anim = requestAnimationFrame(step);
  }

  private tripFlag(trip: DayTrip) {
    const name = trip.name.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    L.marker([trip.lat!, trip.lng!], {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: 'trip-flag-wrap', html: `<span class="trip-flag"><span aria-hidden="true">⚑</span> ${name}</span>`, iconSize: [0, 0], iconAnchor: [0, 0] }),
    }).addTo(this.tripLayer);
  }

  /** Cars only: out to each day-trip place and back, leaving the caravans parked. */
  private runDayTrips(stop: Stop, withParents: boolean, rigs: Rig[], from: L.LatLng | null, animate: boolean) {
    const trips = stop.dayTrips.filter((t) => t.lat != null && t.lng != null);
    if (!trips.length) return;
    const here = L.latLng(stop.lat!, stop.lng!);
    const loop = [here, ...trips.map((t) => L.latLng(t.lat!, t.lng!)), here];
    trips.forEach((t) => this.tripFlag(t));
    const tripLine = L.polyline([], { color: '#5f6d32', weight: 3, dashArray: '2 7', lineCap: 'round', interactive: false }).addTo(this.tripLayer);
    const cars: Rig[] = withParents ? ['ute', 'suv'] : ['ute'];
    if (!animate) {
      tripLine.setLatLngs(loop);
      this.park(rigs, here, from);
      return;
    }
    this.later(() => {
      // Caravans stay at camp while the cars go.
      // Park the vans side by side at camp, so the cars drive out past them.
      const p = this.map.latLngToLayerPoint(here);
      const flip = !!from && this.map.latLngToLayerPoint(from).x > p.x;
      const step = Math.round(RIG_HEIGHT * this.vehicleScale() * 0.8);
      const vans = rigs.map((_, k) =>
        this.addRig('van', this.map.layerPointToLatLng(L.point(p.x + (flip ? 1 : -1) * 18, p.y + k * step)), flip).marker,
      );
      const vanLayer = L.layerGroup(vans);
      this.vehicleLayer.clearLayers();
      vanLayer.addTo(this.tripLayer);
      this.drive(loop, cars, { line: tripLine, pxPerSec: 150, maxMs: 5000 }, () => {
        this.later(() => {
          this.tripLayer.removeLayer(vanLayer);
          this.park(rigs, here, from);
        }, 500);
      });
    }, 700);
  }

  /** Presentation: the home marker before the trip starts, with our rig in the driveway. */
  showDeparture(opts: { padding?: L.PointExpression } = {}) {
    this.clearScene();
    const path = this.pathStops();
    const home = path.find((s) => s.isHome);
    if (!home) return;
    this.setFocus([home.id], home.id);
    this.routeBase.setLatLngs(this.pathLatLngs(path));
    this.route.setLatLngs([]);
    const c = L.latLng(home.lat!, home.lng!);
    const first = path[1] ? L.latLng(path[1].lat!, path[1].lng!) : null;
    this.afterMove(() => this.park(['ute-van'], c, first ? L.latLng(2 * c.lat - first.lat, 2 * c.lng - first.lng) : null));
    this.frame(L.latLngBounds([c.lat - 2.5, c.lng - 3], [c.lat + 2.5, c.lng + 3]), opts.padding ?? [40, 40], 7);
  }

  /**
   * Presentation: one stop. The route so far is drawn, then our rig (and Lauren's
   * parents' when they are with us) drives the leg in from the previous stop, and
   * any day trips run with the cars only.
   */
  showStop(id: string, opts: { padding?: L.PointExpression } = {}) {
    this.clearScene();
    const path = this.pathStops();
    const i = path.findIndex((s, k) => k > 0 && s.id === id);
    const at = i >= 0 ? i : path.findIndex((s) => s.id === id);
    if (at < 0) return;
    this.setFocus(path.slice(0, at + 1).map((s) => s.id), id);
    const pts = this.pathLatLngs(path);
    this.routeBase.setLatLngs(pts);
    const stop = path[at];
    const prev = at > 0 ? path[at - 1] : null;
    const here = pts[at];
    const from = at > 0 ? pts[at - 1] : null;
    const withParents = travelsWithParents(prev, stop);
    const rigs: Rig[] = withParents ? ['ute-van', 'suv-van'] : ['ute-van'];

    const b = L.latLngBounds(from ? [from, here] : [here]);
    b.extend(L.latLngBounds([here.lat - 1.2, here.lng - 1.5], [here.lat + 1.2, here.lng + 1.5]));
    for (const t of stop.dayTrips) if (t.lat != null && t.lng != null) b.extend([t.lat, t.lng]);

    const animate = !prefersReducedMotion() && !!from;
    if (!animate) {
      this.route.setLatLngs(pts.slice(0, at + 1));
      this.afterMove(() => {
        this.park(rigs, here, from);
        this.runDayTrips(stop, withParents, rigs, from, false);
      });
    } else {
      this.route.setLatLngs(pts.slice(0, at));
      this.afterMove(() => {
        this.drive([from!, here], rigs, { line: this.route, lineBefore: pts.slice(0, at - 1) }, () =>
          this.runDayTrips(stop, withParents, rigs, from, true),
        );
      });
    }
    this.frame(b.pad(0.15), opts.padding ?? [40, 40], 8);
  }

  /**
   * Presentation: frame a set of stops (or the whole trip when null), show the
   * whole route faintly, and draw the route from the previous stop through them.
   * For a group, our rig drives the whole stretch.
   */
  showGroup(groupIds: string[] | null, opts: { padding?: L.PointExpression } = {}) {
    this.clearScene();
    const path = this.pathStops();
    const pts = this.pathLatLngs(path);
    const padding = opts.padding ?? [40, 40];
    this.setFocus(groupIds, null);
    this.routeBase.setLatLngs(pts);

    if (!groupIds) {
      this.frame(pts.length ? L.latLngBounds(pts) : AU_BOUNDS, padding, 9);
      if (prefersReducedMotion()) this.route.setLatLngs(pts);
      else this.animateLine(pts, 2600, 900);
      return;
    }
    const idx = path.map((s, k) => (k > 0 && groupIds.includes(s.id) ? k : -1)).filter((k) => k >= 0);
    if (!idx.length) {
      this.route.setLatLngs([]);
      return;
    }
    const from = Math.max(0, idx[0] - 1);
    const to = idx[idx.length - 1];
    const frame = idx.map((k) => pts[k]);
    const bounds = L.latLngBounds(frame).pad(frame.length === 1 ? 0.6 : 0.15);
    if (frame.length === 1) bounds.extend(L.latLngBounds([frame[0].lat - 2, frame[0].lng - 2], [frame[0].lat + 2, frame[0].lng + 2]));
    const stretch = pts.slice(from, to + 1);
    const withParents = path.slice(from, to).every((s, k) => travelsWithParents(s, path[from + k + 1]));
    const rigs: Rig[] = withParents ? ['ute-van', 'suv-van'] : ['ute-van'];
    if (prefersReducedMotion()) {
      this.route.setLatLngs(pts.slice(0, to + 1));
      this.afterMove(() => this.park(rigs, pts[to], pts[to - 1] ?? null));
    } else {
      this.route.setLatLngs(pts.slice(0, from + 1));
      this.afterMove(() => this.drive(stretch, rigs, { line: this.route, lineBefore: pts.slice(0, from), pxPerSec: 320, maxMs: 6500 }, () => {}));
    }
    this.frame(bounds, padding, 9);
  }

  /** Draw `pts` with points up to `fromIndex` shown at once and the rest animated in. */
  private animateLine(pts: L.LatLng[], duration: number, delay: number, fromIndex = 0) {
    cancelAnimationFrame(this.anim);
    const startAt = Math.min(Math.max(0, fromIndex), pts.length - 1);
    this.route.setLatLngs(pts.slice(0, startAt + 1));
    if (pts.length - startAt < 2) {
      this.route.setLatLngs(pts);
      return;
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i - 1].distanceTo(pts[i]));
    const base = cum[startAt];
    const total = cum[cum.length - 1] - base || 1;
    const start = performance.now() + delay;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start) / duration));
      const d = base + p * total;
      let i = startAt + 1;
      while (i < pts.length && cum[i] < d) i++;
      const out = pts.slice(0, i);
      if (i < pts.length) {
        const a = pts[i - 1];
        const b = pts[i];
        const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
        out.push(L.latLng(a.lat + (b.lat - a.lat) * f, a.lng + (b.lng - a.lng) * f));
      }
      this.route.setLatLngs(out);
      if (p < 1) this.anim = requestAnimationFrame(step);
    };
    this.anim = requestAnimationFrame(step);
  }
}
