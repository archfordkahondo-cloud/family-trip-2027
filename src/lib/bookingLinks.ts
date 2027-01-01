/**
 * Official booking pages for stops, built into the app so they show without
 * editing the Sheet. Only pages that were loaded and checked are listed; any
 * other stop shows a link only when the Sheet's optional booking_url column
 * has one. A booking_url in the Sheet always wins over these.
 *
 * A link is attached only when both the stop id and the place name match, so a
 * reused id cannot pick up another place's booking page.
 *
 * These are where to book, not bookings: nothing here says a site is booked,
 * available or released on a given date.
 */
export interface BookingLink {
  backup?: { name: string; url: string };
  includeDates?: boolean;
  /** Stop id in the itinerary. */
  id: string;
  /** The place name must match this (case-insensitive) for the link to apply. */
  place: RegExp;
  name: string;
  url: string;
  /** Booking steps and reminders for this destination. */
  note: string;
  /** When the page was last checked. */
  checked: string;
}

export const BOOKING_LINKS: BookingLink[] = [
  {
    id: 'lucky-bay',
    place: /lucky bay/i,
    name: 'WA Parks: Lucky Bay Campground (Park Stay WA)',
    url: 'https://exploreparks.dbca.wa.gov.au/site/lucky-bay-campground',
    note: 'Book up to 180 days ahead, one campsite per booking. Check any existing confirmation before making changes.',
    checked: '2027-01-01',
  },
  {
    id: 'cape-range-np',
    place: /cape range/i,
    name: 'Osprey Bay Campground',
    url: 'https://exploreparks.dbca.wa.gov.au/site/osprey-bay-campground',
    backup: { name: 'Mesa Campground', url: 'https://exploreparks.dbca.wa.gov.au/site/mesa-campground' },
    note: 'For 1–30 July 2027, bookings open 5 January 2027 at noon in Brisbane (10 am Perth). Both campgrounds are unpowered. Check site lengths, then use “Check availability and book”. Keep one Park Stay tab open.',
    checked: '2027-01-01',
  },
  {
    id: 'karijini-dales',
    place: /karijini|dales/i,
    name: 'WA Parks: Dales Campground, Karijini (Park Stay WA)',
    url: 'https://exploreparks.dbca.wa.gov.au/site/dales-campground',
    note: 'Select “Check availability and book”. Book up to 180 days ahead, one campsite per booking. Use one Park Stay tab at a time.',
    checked: '2027-01-01',
  },
  {
    id: 'wilpena-pound',
    place: /wilpena/i,
    name: 'Wilpena Pound Resort (Discovery Parks)',
    url: 'https://www.discoveryholidayparks.com.au/caravan-parks/south-australia/flinders-ranges-and-outback/wilpena-pound',
    includeDates: true,
    note: 'Check the dates and add everyone staying on your site before comparing powered and unpowered sites.',
    checked: '2027-01-01',
  },
];

/** Only plain web links are shown; anything else in the Sheet is ignored. */
export function safeBookingUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return '';
  try {
    const u = new URL(t);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

/** Only send valid dates to providers that support this exact date format. */
export function bookingPage(link: BookingLink, arrival: string, departure: string, nights: number): string {
  if (!link.includeDates || nights <= 0) return link.url;
  const url = new URL(link.url);
  url.searchParams.set('arrive', arrival);
  url.searchParams.set('depart', departure);
  return url.href;
}

/** A map search is a fallback, never a selected park or a booking. */
export function parkSearch(place: string, state: string): string {
  const query = ['caravan parks', place.replace(/\s*\(town\)$/i, ''), state, 'Australia'].filter(Boolean).join(' ');
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
}

export function builtInBookingLink(id: string, place: string): BookingLink | null {
  return BOOKING_LINKS.find((b) => b.id === id && b.place.test(place)) ?? null;
}
