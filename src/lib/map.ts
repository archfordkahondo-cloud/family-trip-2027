import L from 'leaflet';
import { travelsWithParents } from './convoy';
import type { Leg } from './outings';
import type { Stop } from './types';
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

/** Called when the cars (or ferry) reach a day-trip destination; the outing carries on when `resume` is called. */
export type OutingArrive = (place: string, resume: () => void) => void;
export type OutingState = 'ready' | 'playing' | 'done';

export interface OutingScene {
  base: Stop;
  legs: Leg[];
  /** Cars going on the outing, lead first (our D-Max, then the MU-X when Lauren's parents come). */
  cars: Rig[];
  /** Cars staying at camp. */
  campCars: Rig[];
  /** Caravans parked at the base. */
  vans: number;
  /** Towing rigs to show once the last outing from this base is done; null otherwise. */
  hitch: Rig[] | null;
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

  /**
   * Gap in pixels, along the road, between the centres of vehicle k-1 and k in
   * single file. The drawings are always level, so on an angled road they need
   * less road between them to sit nose to tail: just the length the pictures
   * cover in that direction.
   */
  private gaps(rigs: Rig[], ux = 1, uy = 0): number[] {
    const s = this.vehicleScale();
    const h = RIG_HEIGHT * s * 0.8;
    const out = [0];
    for (let k = 1; k < rigs.length; k++) {
      const len = rigWidth(rigs[k - 1], s) / 2 + rigWidth(rigs[k], s) / 2;
      out.push(out[k - 1] + Math.min(len, Math.abs(ux) * len + Math.abs(uy) * h) + 4);
    }
    return out;
  }

  private rowStep() {
    return Math.round(RIG_HEIGHT * this.vehicleScale() * 0.85);
  }

  /** Where vehicle k pulls up at a stop: the lead on the marker, the others side by side just below it. */
  private bay(at: L.LatLng, k: number): L.LatLng {
    const p = this.map.latLngToLayerPoint(at);
    return this.map.layerPointToLatLng(L.point(p.x, p.y + k * this.rowStep()));
  }

  /** Park vehicles side by side at `at`, facing the way they arrived from `from`. */
  private park(rigs: Rig[], at: L.LatLng, from: L.LatLng | null) {
    this.vehicleLayer.clearLayers();
    const flip = !!from && this.map.latLngToLayerPoint(from).x > this.map.latLngToLayerPoint(at).x + 0.5;
    return rigs.map((rig, k) => this.addRig(rig, this.bay(at, k), flip));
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
    const end = path[path.length - 1];
    // Followers drive on into the stop and pull up beside the lead.
    const arrive = () => {
      if (movers.length < 2) return done();
      const lead = movers[0];
      const from = movers.map((m) => this.map.latLngToLayerPoint(m.marker.getLatLng()));
      const to = movers.map((_, k) => this.map.latLngToLayerPoint(this.bay(end, k)));
      const t0 = performance.now();
      const ms = 700;
      const tick = (t: number) => {
        const q = Math.min(1, (t - t0) / ms);
        const e = 1 - (1 - q) ** 2;
        movers.forEach((m, k) => {
          if (k === 0) return;
          m.marker.setLatLng(this.map.layerPointToLatLng(L.point(from[k].x + (to[k].x - from[k].x) * e, from[k].y + (to[k].y - from[k].y) * e)));
          if (q === 1 && m.flip !== lead.flip) {
            m.flip = lead.flip;
            m.marker.setIcon(this.rigIcon(m.rig, m.flip));
          }
        });
        if (q < 1) this.anim = requestAnimationFrame(tick);
        else done();
      };
      this.anim = requestAnimationFrame(tick);
    };
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      const d = eased * total;
      const seg = at(d).seg;
      const sx = pp[seg + 1].x - pp[seg].x;
      const sy = pp[seg + 1].y - pp[seg].y;
      const sl = Math.hypot(sx, sy) || 1;
      const gaps = this.gaps(rigs, sx / sl, sy / sl);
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
      else arrive();
    };
    this.anim = requestAnimationFrame(step);
  }

  private tripFlag(name: string, lat: number, lng: number) {
    const safe = name.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    L.marker([lat, lng], {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: 'trip-flag-wrap', html: `<span class="trip-flag"><span aria-hidden="true">⚑</span> ${safe}</span>`, iconSize: [0, 0], iconAnchor: [0, 0] }),
    }).addTo(this.tripLayer);
  }

  // ---------- Presentation: day trips ----------

  private outing: { scene: OutingScene; onState: (s: OutingState) => void; onArrive?: OutingArrive } | null = null;

  /** Index of a stop in the route (home first), for drawing the route up to it. */
  private routeIndex(id: string): number {
    const path = this.pathStops();
    const i = path.findIndex((s, k) => k > 0 && s.id === id);
    return i >= 0 ? i : path.findIndex((s) => s.id === id);
  }

  private legPath(leg: Leg): L.LatLng[] {
    return (leg.route ? leg.route.coords : [leg.from, leg.to]).map(([la, ln]) => L.latLng(la, ln));
  }

  private legLine(leg: Leg) {
    const style: L.PolylineOptions =
      leg.mode === 'ferry'
        ? { color: '#1f6f99', weight: 3, dashArray: '10 7', opacity: 0.9 }
        : { color: '#5f6d32', weight: 3.5, dashArray: '1 7', lineCap: 'round', opacity: leg.route ? 0.95 : 0.75 };
    return L.polyline([], { ...style, interactive: false, className: `outing-line outing-${leg.mode}${leg.route ? ' outing-road' : ' outing-illustrative'}` }).addTo(this.tripLayer);
  }

  /** Caravans (and any car staying behind) parked at the base, side by side below the marker. */
  private drawCamp(scene: OutingScene): L.LayerGroup {
    const s = this.vehicleScale();
    const base = L.latLng(scene.base.lat!, scene.base.lng!);
    const camp = L.layerGroup().addTo(this.tripLayer);
    // Each caravan sits unhitched just behind its car's parking bay (row 0 ours, row 1 Lauren's parents').
    const shift = rigWidth('ute', s) / 2 + rigWidth('van', s) / 2 + 10;
    for (let k = 0; k < scene.vans; k++) {
      const b = this.map.latLngToLayerPoint(this.bay(base, k));
      L.marker(this.map.layerPointToLatLng(L.point(b.x - shift, b.y)), { pane: 'vehicles', interactive: false, keyboard: false, icon: this.rigIcon('van', false) }).addTo(camp);
    }
    scene.campCars.forEach((car) => {
      L.marker(this.bay(base, car === 'suv' ? 1 : 0), { pane: 'vehicles', interactive: false, keyboard: false, icon: this.rigIcon(car, false) }).addTo(camp);
    });
    return camp;
  }

  private outingFlagsAndFrame(scene: OutingScene, padding: L.PointExpression) {
    const b = L.latLngBounds([[scene.base.lat!, scene.base.lng!]]);
    for (const leg of scene.legs) for (const pt of this.legPath(leg)) b.extend(pt);
    this.frame(b.pad(0.2), padding, 10);
  }

  /**
   * Presentation: a day trip from an overnight base. The route so far is drawn up
   * to the base; the caravans stay parked there while the participating cars drive
   * out (or a ferry crosses), pause at each place and come back.
   */
  showOuting(
    scene: OutingScene,
    opts: { padding?: L.PointExpression; autoplay?: boolean; still?: OutingState; onArrive?: OutingArrive },
    onState: (s: OutingState) => void,
  ) {
    this.clearScene();
    this.outing = { scene, onState, onArrive: opts.onArrive };
    const pts = this.pathLatLngs();
    const at = this.routeIndex(scene.base.id);
    this.setFocus(this.pathStops().slice(0, at + 1).map((s) => s.id), scene.base.id);
    this.routeBase.setLatLngs(pts);
    this.route.setLatLngs(pts.slice(0, at + 1));
    onState('ready');
    this.afterMove(() => (opts.autoplay && !prefersReducedMotion() ? this.playOuting() : this.outingStill(opts.still ?? 'ready')));
    this.outingFlagsAndFrame(scene, opts.padding ?? [40, 40]);
  }

  /** The whole outing drawn at once, cars at the base ('ready') or back and hitched up ('done'). */
  private outingStill(state: OutingState) {
    const o = this.outing;
    if (!o) return;
    this.clearScene();
    const { scene } = o;
    const base = L.latLng(scene.base.lat!, scene.base.lng!);
    for (const leg of scene.legs) this.legLine(leg).setLatLngs(this.legPath(leg));
    this.drawFlags(scene);
    if (state === 'done' && scene.hitch) this.park(scene.hitch, base, null);
    else {
      this.drawCamp(scene);
      this.park(scene.cars, base, null);
    }
    o.onState(state);
  }

  private drawFlags(scene: OutingScene) {
    const seen = new Set<string>();
    for (const leg of scene.legs) {
      if (leg.direction !== 'out' || seen.has(leg.toName)) continue;
      seen.add(leg.toName);
      this.tripFlag(leg.toName, leg.to[0], leg.to[1]);
    }
  }

  /** Play (or replay) the current outing from the start. */
  playOuting() {
    const o = this.outing;
    if (!o) return;
    this.clearScene();
    const { scene } = o;
    const base = L.latLng(scene.base.lat!, scene.base.lng!);
    this.drawFlags(scene);
    let camp: L.LayerGroup | null = this.drawCamp(scene);
    this.park(scene.cars, base, null);
    o.onState('playing');
    let waiting: L.LayerGroup | null = null; // cars parked while a ferry runs
    const finish = () => {
      if (waiting) this.tripLayer.removeLayer(waiting);
      waiting = null;
      this.park(scene.cars, base, null);
      if (!scene.hitch) {
        o.onState('done');
        return;
      }
      // Reconnect the caravans for the next towing leg.
      this.later(() => {
        if (camp) this.tripLayer.removeLayer(camp);
        camp = null;
        this.park(scene.hitch!, base, null);
        o.onState('done');
      }, 1300);
    };
    const runLeg = (i: number) => {
      if (i >= scene.legs.length) return finish();
      const leg = scene.legs[i];
      const path = this.legPath(leg);
      const line = this.legLine(leg);
      const pause = leg.direction === 'out' ? 1100 : 400;
      const run = this.run;
      // At each destination the presentation can hold the cars there (to show photos) until it calls resume.
      const next = () => {
        if (leg.direction === 'out' && o.onArrive) {
          let resumed = false;
          o.onArrive(leg.toName, () => {
            if (resumed || run !== this.run) return;
            resumed = true;
            this.later(() => runLeg(i + 1), 400);
          });
        } else this.later(() => runLeg(i + 1), pause);
      };
      if (leg.mode === 'ferry') {
        if (!waiting) {
          const parked = this.park(scene.cars, L.latLng(leg.from[0], leg.from[1]), null).map((m) => m.marker);
          this.vehicleLayer.clearLayers();
          waiting = L.layerGroup(parked).addTo(this.tripLayer);
        }
        this.drive(path, ['ferry'], { line, pxPerSec: 160, maxMs: 4000 }, next);
      } else {
        if (waiting) this.tripLayer.removeLayer(waiting);
        waiting = null;
        this.drive(path, scene.cars, { line, pxPerSec: 240, maxMs: 4500 }, next);
      }
    };
    this.later(() => runLeg(0), 700);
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
   * parents' when they are with us) drives the leg in from the previous stop.
   * Day trips from the stop have slides of their own (showOuting).
   */
  showStop(id: string, opts: { padding?: L.PointExpression; animate?: boolean; onArrived?: () => void } = {}) {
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

    // Coming back to a stop shows the rigs already parked: the arrival only plays going forwards.
    const animate = opts.animate !== false && !prefersReducedMotion() && !!from;
    const arrived = () => opts.onArrived?.();
    if (!animate) {
      this.route.setLatLngs(pts.slice(0, at + 1));
      this.afterMove(() => {
        this.park(rigs, here, from);
        arrived();
      });
    } else {
      this.route.setLatLngs(pts.slice(0, at));
      this.afterMove(() => {
        this.drive([from!, here], rigs, { line: this.route, lineBefore: pts.slice(0, at - 1) }, () => this.later(arrived, 500));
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
