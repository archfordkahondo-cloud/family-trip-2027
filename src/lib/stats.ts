import type { Stop } from './types';

export interface TripStats {
  totalNights: number;
  towingKm: number;
  rows: number;
  overnightStops: number;
  hasHome: boolean;
  booked: number;
  toBook: number;
  flexible: number;
  noStatus: number;
  nightsByState: { state: string; nights: number }[];
  mustSees: Stop[];
  mustSeesVisited: number;
  firstDay: number | null;
  lastDay: number | null;
}

export function tripStats(stops: Stop[]): TripStats {
  const byState = new Map<string, number>();
  let totalNights = 0, towingKm = 0, booked = 0, toBook = 0, flexible = 0, noStatus = 0;
  for (const s of stops) {
    totalNights += s.nights;
    towingKm += s.driveKm ?? 0;
    if (s.nights > 0) byState.set(s.state || 'Unknown', (byState.get(s.state || 'Unknown') ?? 0) + s.nights);
    if (s.isHome) continue;
    if (s.status === 'Booked') booked++;
    else if (s.status === 'To book') toBook++;
    else if (s.status === 'Flexible') flexible++;
    else noStatus++;
  }
  const mustSees = stops.filter((s) => s.mustSee);
  const days = stops.map((s) => s.startDay).filter((d): d is number => d != null);
  return {
    totalNights,
    towingKm,
    rows: stops.length,
    overnightStops: stops.filter((s) => !s.isHome).length,
    hasHome: stops.some((s) => s.isHome),
    booked, toBook, flexible, noStatus,
    nightsByState: [...byState.entries()].map(([state, nights]) => ({ state, nights })).sort((a, b) => b.nights - a.nights),
    mustSees,
    mustSeesVisited: mustSees.filter((s) => s.visited).length,
    firstDay: days.length ? Math.min(...days) : null,
    lastDay: days.length ? Math.max(...days) : null,
  };
}
