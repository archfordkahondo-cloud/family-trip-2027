export type Status = 'Booked' | 'To book' | 'Flexible' | '';

export interface DayTrip {
  name: string;
  lat: number | null;
  lng: number | null;
}

export interface Stop {
  /** Position in the itinerary, 1-based, after sorting. Used for marker numbers. */
  index: number;
  id: string;
  order: number;
  region: string;
  state: string;
  place: string;
  startDate: string;
  endDate: string;
  /** Calendar day numbers (days since 1970-01-01). Null when missing or invalid. */
  startDay: number | null;
  endDay: number | null;
  /** Nights calculated from dates (departure exclusive). */
  nights: number;
  /** Nights as typed in the sheet, if any. */
  nightsEntered: number | null;
  driveKm: number | null;
  driveHrs: number | null;
  driveHrsEstimated: boolean;
  lat: number | null;
  lng: number | null;
  stopType: string;
  status: Status;
  bookBy: string;
  bookingRef: string;
  mustSee: boolean;
  visited: boolean;
  highlights: string;
  notes: string;
  costRaw: string;
  cost: number | null;
  joining: string;
  workDays: string;
  /** Car-only outings from this stop, from the optional day_trips column. */
  dayTrips: DayTrip[];
  isHome: boolean;
  issues: string[];
}

export interface ParseResult {
  stops: Stop[];
  /** Problems that stop the data being used at all. */
  fatal: string[];
  /** Problems worth showing, but the data is still usable. */
  warnings: string[];
}
