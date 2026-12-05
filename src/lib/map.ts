import L from 'leaflet';
import type { Stop } from './types';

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
    cancelAnimationFrame(this.anim);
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
    cancelAnimationFrame(this.anim);
    this.focusIds = ids ? new Set(ids) : null;
    this.selected = selected;
    this.refreshIcons();
  }

  /** Presentation: the home marker before the trip starts. */
  showDeparture(opts: { padding?: L.PointExpression } = {}) {
    const path = this.pathStops();
    const home = path.find((s) => s.isHome);
    if (!home) return;
    this.setFocus([home.id], home.id);
    this.routeBase.setLatLngs(this.pathLatLngs(path));
    this.route.setLatLngs([]);
    const c = L.latLng(home.lat!, home.lng!);
    this.frame(L.latLngBounds([c.lat - 2.5, c.lng - 3], [c.lat + 2.5, c.lng + 3]), opts.padding ?? [40, 40], 7);
  }

  /**
   * Presentation: one stop. The route travelled so far is drawn at once and the
   * leg from the previous stop draws in; the map frames that leg.
   */
  showStop(id: string, opts: { padding?: L.PointExpression } = {}) {
    const path = this.pathStops();
    const i = path.findIndex((s, k) => k > 0 && s.id === id);
    const at = i >= 0 ? i : path.findIndex((s) => s.id === id);
    if (at < 0) return;
    this.setFocus(path.slice(0, at + 1).map((s) => s.id), id);
    const pts = this.pathLatLngs(path);
    this.routeBase.setLatLngs(pts);
    const leg = pts.slice(Math.max(0, at - 1), at + 1);
    const b = L.latLngBounds(leg);
    const c = pts[at];
    b.extend(L.latLngBounds([c.lat - 1.2, c.lng - 1.5], [c.lat + 1.2, c.lng + 1.5]));
    this.frame(b.pad(0.15), opts.padding ?? [40, 40], 8);
    const drawn = pts.slice(0, at + 1);
    if (prefersReducedMotion() || at === 0) this.route.setLatLngs(drawn);
    else this.animateLine(drawn, 1100, 900, at - 1);
  }

  /**
   * Presentation: frame a set of stops (or the whole trip when null), show the
   * whole route faintly, and draw the route from the previous stop through them.
   */
  showGroup(groupIds: string[] | null, opts: { padding?: L.PointExpression } = {}) {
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
    const from = idx[0] - 1;
    const to = idx[idx.length - 1];
    const frame = idx.map((k) => pts[k]);
    const bounds = L.latLngBounds(frame).pad(frame.length === 1 ? 0.6 : 0.15);
    if (frame.length === 1) bounds.extend(L.latLngBounds([frame[0].lat - 2, frame[0].lng - 2], [frame[0].lat + 2, frame[0].lng + 2]));
    this.frame(bounds, padding, 9);
    // The trip so far is drawn at once; this group's part draws in.
    const drawn = pts.slice(0, to + 1);
    if (prefersReducedMotion()) this.route.setLatLngs(drawn);
    else this.animateLine(drawn, 1600, 900, Math.max(0, from));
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
