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
  /** Stop id in the itinerary. */
  id: string;
  /** The place name must match this (case-insensitive) for the link to apply. */
  place: RegExp;
  name: string;
  url: string;
  /** What the official page itself says about booking, quoted or closely paraphrased. */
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
    note: 'The WA Parks page says bookings are essential and can be made up to 180 days (approximately six months) before arrival, for one campsite only.',
    checked: '2027-01-01',
  },
  {
    id: 'cape-range-np',
    place: /cape range/i,
    name: 'WA Parks: Cape Range National Park campgrounds (Park Stay WA)',
    url: 'https://exploreparks.dbca.wa.gov.au/park/cape-range-national-park',
    note: 'The WA Parks page lists each bookable campground in the park and links to Park Stay WA for booking.',
    checked: '2027-01-01',
  },
  {
    id: 'karijini-dales',
    place: /karijini|dales/i,
    name: 'WA Parks: Dales Campground, Karijini (Park Stay WA)',
    url: 'https://exploreparks.dbca.wa.gov.au/site/dales-campground',
    note: 'The WA Parks page says bookings are essential and can be made up to 180 days (approximately six months) before arrival, for one campsite only.',
    checked: '2027-01-01',
  },
  {
    id: 'wilpena-pound',
    place: /wilpena/i,
    name: 'Wilpena Pound Resort (Discovery Parks)',
    url: 'https://www.wilpenapound.com.au/',
    note: 'The resort’s own web address now opens its Discovery Parks page.',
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

export function builtInBookingLink(id: string, place: string): BookingLink | null {
  return BOOKING_LINKS.find((b) => b.id === id && b.place.test(place)) ?? null;
}
