import type { BookingLink } from './bookingLinks';

export type Status = 'Booked' | 'To book' | 'Flexible' | '';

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
  /** Where to book (Sheet booking_url, else a suggested place or information page); blank if none. */
  bookingUrl: string;
  bookingName: string;
  parkInfoUrl?: string;
  bookingPhone?: string;
  callFirst?: boolean;
  stayKind?: BookingLink['kind'];
  stayRules?: BookingLink['rules'];
  bookingBackup?: { name: string; url: string };
  /** Planning notes for a built-in choice; blank for Sheet links. */
  bookingNote: string;
  mustSee: boolean;
  visited: boolean;
  highlights: string;
  notes: string;
  costRaw: string;
  cost: number | null;
  joining: string;
  workDays: string;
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
