import { parentsAt } from './outings';
import type { Stop } from './types';

export { parentsAt };

/**
 * Lauren's parents tow with us on a leg when they are with us at both ends of it.
 * So the drive to Echuca (where they join) is just us, and so is the drive away
 * from their last stop.
 */
export function travelsWithParents(from: Stop | null | undefined, to: Stop | null | undefined): boolean {
  return parentsAt(from) && parentsAt(to);
}
