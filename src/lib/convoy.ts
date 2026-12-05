import type { Stop } from './types';

/** True when the joining column says Lauren's parents are with us at this stop. */
export function parentsAt(stop: Stop | null | undefined): boolean {
  return !!stop && /lauren['’]?s\s+parents/i.test(stop.joining);
}

/**
 * Lauren's parents tow with us on a leg when they are with us at both ends of it.
 * So the drive to Echuca (where they join) is just us, and so is the drive away
 * from their last stop.
 */
export function travelsWithParents(from: Stop | null | undefined, to: Stop | null | undefined): boolean {
  return parentsAt(from) && parentsAt(to);
}

export function convoyLabel(withParents: boolean): string {
  return withParents
    ? 'Our white D-Max and van, with Lauren’s parents’ white MU-X and van following'
    : 'Our white D-Max and van';
}
