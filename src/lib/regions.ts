import type { OutingView } from './outings';
import type { Stop } from './types';

/** Presentation slide groups. Regions not listed here get a slide of their own. */
const SLIDE_GROUPS: { title: string; regions: string[] }[] = [
  { title: 'NSW & Victoria', regions: ['NSW', 'VIC'] },
  { title: 'South Australia', regions: ['SA'] },
  { title: 'Nullarbor', regions: ['Nullarbor'] },
  { title: 'South-west WA', regions: ['South-west WA'] },
  { title: 'Perth', regions: ['Perth'] },
  { title: 'Coral Coast & Ningaloo', regions: ['Coral Coast'] },
  { title: 'Pilbara & Karijini', regions: ['Pilbara'] },
  { title: 'Broome & Kimberley', regions: ['Kimberley'] },
  { title: 'NT & home', regions: ['NT & home'] },
];

export interface StopGroup {
  key: string;
  title: string;
  stops: Stop[];
}

function slideKey(region: string): { key: string; title: string } {
  const g = SLIDE_GROUPS.find((x) => x.regions.some((r) => r.toLowerCase() === region.toLowerCase()));
  return g ? { key: g.title, title: g.title } : { key: `region:${region}`, title: region };
}

/** Group stops into presentation slides, in trip order of first appearance. */
export function slideGroups(stops: Stop[]): StopGroup[] {
  const map = new Map<string, StopGroup>();
  for (const s of stops) {
    const { key, title } = slideKey(s.region);
    if (!map.has(key)) map.set(key, { key, title, stops: [] });
    map.get(key)!.stops.push(s);
  }
  return [...map.values()];
}

/** Group consecutive stops by their region column, for the list view. */
export function regionRuns(stops: Stop[]): StopGroup[] {
  const out: StopGroup[] = [];
  for (const s of stops) {
    const last = out[out.length - 1];
    if (last && last.title === s.region) last.stops.push(s);
    else out.push({ key: `${s.region}-${s.index}`, title: s.region, stops: [s] });
  }
  return out;
}

/** Slide groups shown as one combined slide instead of one slide per stop (the run home). */
export const COMBINED_SLIDE_GROUPS = ['NT & home'];

export type PresentationSlide =
  | { kind: 'title' }
  | { kind: 'depart'; home: Stop; first: Stop }
  | { kind: 'stop'; stop: Stop; groupTitle: string; pos: number; count: number }
  | { kind: 'group'; title: string; stops: Stop[] }
  | { kind: 'outing'; outing: OutingView }
  | { kind: 'stats' };

/**
 * Title, leaving home, then one slide per stop for the main trip, one combined
 * slide for each group in COMBINED_SLIDE_GROUPS, and a final stats slide.
 * Each day trip gets a slide straight after its base.
 */
export function presentationSlides(stops: Stop[], outings: OutingView[] = []): PresentationSlide[] {
  const slides: PresentationSlide[] = [{ kind: 'title' }];
  // Day trips follow their base's slide, before the next overnight stop.
  const outingsAfter = (list: Stop[]) => {
    for (const st of list) for (const outing of outings) if (outing.base.id === st.id) slides.push({ kind: 'outing', outing });
  };
  const home = stops.find((s) => s.isHome);
  const first = stops.find((s) => !s.isHome);
  if (home && first) slides.push({ kind: 'depart', home, first });
  for (const g of slideGroups(stops)) {
    if (COMBINED_SLIDE_GROUPS.includes(g.title)) {
      slides.push({ kind: 'group', title: g.title, stops: g.stops });
      outingsAfter(g.stops);
      continue;
    }
    const legs = g.stops.filter((s) => !s.isHome);
    legs.forEach((stop, i) => {
      slides.push({ kind: 'stop', stop, groupTitle: g.title, pos: i + 1, count: legs.length });
      outingsAfter([stop]);
    });
    // A home row in a per-stop group still gets shown, as a combined slide.
    const homes = g.stops.filter((s) => s.isHome);
    if (homes.length) slides.push({ kind: 'group', title: 'Home', stops: homes });
  }
  slides.push({ kind: 'stats' });
  return slides;
}
