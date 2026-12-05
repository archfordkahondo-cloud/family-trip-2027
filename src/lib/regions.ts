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
