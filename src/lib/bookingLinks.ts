/** Suggested stops. Sheet links take priority. Match both ID and destination.
 * Operator, council and tourism pages describe options only. Check the actual
 * confirmation for any booking, including where the Sheet says Booked.
 */
export interface BookingLink {
  /** Reservation form linked by this park. Keep the original site as a fallback. */
  reserveUrl?: string;
  phone?: string;
  callFirst?: boolean;
  kind?: 'Free' | 'Value' | 'Arrival' | 'Check' | 'Park';
  maxNights?: number;
  rules?: { name: string; url: string };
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
    reserveUrl: 'https://parkstay.dbca.wa.gov.au/search-availability/information/?campground_id=33',
    place: /cape range/i,
    name: 'Osprey Bay Campground',
    url: 'https://exploreparks.dbca.wa.gov.au/site/osprey-bay-campground',
    backup: { name: 'Mesa Campground', url: 'https://parkstay.dbca.wa.gov.au/search-availability/information/?campground_id=22' },
    note: 'For 1–30 July 2027, bookings open 5 January 2027 at noon in Brisbane (10 am Perth). Both campgrounds are unpowered. Choose dates and check site lengths in Park Stay. Keep one Park Stay tab open.',
    checked: '2027-01-01',
  },
  {
    id: 'karijini-dales',
    reserveUrl: 'https://parkstay.dbca.wa.gov.au/search-availability/information/?campground_id=139',
    place: /karijini|dales/i,
    name: 'WA Parks: Dales Campground, Karijini (Park Stay WA)',
    url: 'https://exploreparks.dbca.wa.gov.au/site/dales-campground',
    note: 'Choose dates in Park Stay. Book up to 180 days ahead, one campsite per booking. Use one Park Stay tab at a time.',
    checked: '2027-01-01',
  },
  {
    id: 'wilpena-pound',
    phone: '1800 805 802',
    place: /wilpena/i,
    name: 'Wilpena Pound Resort (Discovery Parks)',
    url: 'https://www.discoveryholidayparks.com.au/caravan-parks/south-australia/flinders-ranges-and-outback/wilpena-pound',
    includeDates: true,
    note: 'Check the dates and add everyone staying on your site before comparing powered and unpowered sites.',
    checked: '2027-01-01',
  },
  {
    id: 'moree', place: /^Moree(?:$|\s*\()/i, kind: 'Value',
    phone: '0428 205 098', callFirst: true,
    name: "Moree Showgrounds",
    url: 'https://visitmoreeplains.com.au/accommodation/moree/moree-showgrounds',
    backup: { name: "Gwydir Thermal Pools", url: 'https://www.gwydircarapark.com.au/' },
    note: "Call the manager to check for events and arrival arrangements. An unpowered site keeps the cost down and still gives you showers and drinking water.",
    checked: '2027-01-01',
  },
  {
    id: 'orange', place: /^Orange(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookings12.rmscloud.com/Search/Index/89BD6CA390D90B8B/1/',
    phone: '02 6393 8980',
    name: "Colour City Caravan Park",
    url: 'https://www.orange.nsw.gov.au/caravan-park/',
    backup: { name: "Macquarie Woods · free", url: 'https://www.nsw.gov.au/visiting-and-exploring-nsw/locations-and-attractions/macquarie-woods-recreation-area' },
    note: "Stay in town after the long drive. For a free alternative in daylight, Macquarie Woods is east of Orange with unsealed access, drop toilets and no drinking water.",
    checked: '2027-01-01',
  },
  {
    id: 'wagga-wagga', place: /^Wagga Wagga(?:$|\s*\()/i, kind: 'Free', maxNights: 3,
    name: "Wilks Park",
    url: 'https://visitwagga.com/plan-your-trip/wagga-wagga-visitor-information-centre/faqs/recreational-vehicle-rv-useful-information',
    backup: { name: "Ingenia Holidays Wagga Wagga", url: 'https://www.ingeniaholidays.com.au/our-parks/new-south-wales/wagga-wagga' },
    note: "Self-contained vans only. Leave within 72 hours of arriving. Water and a dump point are available. Use the park below if you need longer or the reserve is full.",
    checked: '2027-01-01',
  },
  {
    id: 'melbourne', place: /^Melbourne(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookings12.rmscloud.com/Search/Index/2444/1/',
    phone: '1800 802 678',
    name: "BIG4 Melbourne · Coburg",
    url: 'https://www.melbournebig4.com.au/stay/caravan-camping/powered-sites/',
    note: "Choose a standard powered site for the school holidays. Check the full van length and allow for the drive to family visits.",
    checked: '2027-01-01',
  },
  {
    id: 'echuca', place: /^Echuca(?:$|\s*\()/i, kind: 'Park',
    phone: '03 5482 2157',
    name: "NRMA Echuca Holiday Park",
    url: 'https://www.big4.com.au/caravan-parks/vic/murray/nrma-echuca-holiday-park/accommodation/powered-site',
    note: "Request two powered sites near the amenities for the convoy meet-up. Confirm both before relying on adjacent sites.",
    checked: '2027-01-01',
  },
  {
    id: 'swan-hill', place: /^Swan Hill(?:$|\s*\()/i, kind: 'Free', maxNights: 7,
    name: "Nyah Recreation Reserve",
    url: 'https://www.swanhill.vic.gov.au/Explore-our-region/Parks-reserves-and-recreation/Nyah-Recreation-Reserve',
    backup: { name: "BIG4 Riverside Swan Hill", url: 'https://www.big4riversideswanhill.com.au/powered-site' },
    note: "North-west of Swan Hill, on the way towards Mildura. Donations welcome. No showers or power. Pick a spot back from the river. Register for stays over three nights, maximum seven in 60 days.",
    checked: '2027-01-01',
  },
  {
    id: 'mildura', place: /^Mildura(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookings8.rmscloud.com/Search/Index/586/1/',
    phone: '03 5023 6879',
    name: "Apex RiverBeach Holiday Park",
    url: 'https://www.apexriverbeach.com.au/bookings',
    note: "Ask for two standard sites with access to showers after Nyah. Compare unpowered rates if both batteries are holding up.",
    checked: '2027-01-01',
  },
  {
    id: 'renmark', place: /^Renmark(?:$|\s*\()/i, kind: 'Value',
    name: "Plush’s Bend RV Park",
    url: 'https://www.discoverrenmark.com.au/plushs-bend-rv-park',
    backup: { name: "Echo Holiday Parks Renmark", url: 'https://www.discoverrenmark.com.au/echo-holiday-parks-renmark' },
    note: "Book numbered sites for both vans. Each needs a plumbed greywater tank. The listed rate starts at $15 a night. Use the backup if either van is unsuitable.",
    checked: '2027-01-01',
  },
  {
    id: 'barossa', place: /^Barossa(?:$|\s*\()/i, kind: 'Park',
    phone: '08 8562 1404',
    name: "BIG4 Barossa Tourist Park · Nuriootpa",
    url: 'https://barossatouristpark.com.au/accommodation/powered-sites/',
    backup: { name: "Greenock Centenary Park · enquire", url: 'https://www.light.sa.gov.au/discover/points-of-interest/greenock-centenary-park' },
    note: "Ask for standard drive-through sites and a clear view of the sky for work. For a cheaper stay, check with Greenock first that both vans can stay the full five nights over Anzac Day.",
    checked: '2027-01-01',
  },
  {
    id: 'adelaide', place: /^Adelaide(?:$|\s*\()/i, kind: 'Park',
    name: "Levi Adelaide Holiday Park",
    url: 'https://leviadelaideholidaypark.com.au/book-online/',
    note: "Compare the full weekly rate for two standard sites. A powered base makes laundry and work easier while the ute is being serviced.",
    checked: '2027-01-01',
  },
  {
    id: 'melrose', place: /^Melrose(?:$|\s*\()/i, kind: 'Value',
    phone: '0401 002 658', callFirst: true,
    name: "Melrose Showground",
    url: 'https://rvfriendly.cmca.au/RVFriendly/ViewRVFriendly?placeuid=5bd71828-f838-4de7-a85c-e39ed61e0450',
    backup: { name: "Melrose Caravan Park", url: 'https://melrosecaravanpark.com.au/rates/' },
    note: "Call the caretaker on 0401 002 658 to check for events and two spaces. Ask about shower and power charges before choosing a pitch.",
    checked: '2027-01-01',
  },
  {
    id: 'whyalla', place: /^Whyalla(?:$|\s*\()/i, kind: 'Free',
    name: "Fitzgerald Bay · Area 2",
    url: 'https://whyalla.com/caravan-camping',
    backup: { name: "Discovery Parks Whyalla Foreshore", url: 'https://www.discoveryholidayparks.com.au/caravan-parks/south-australia/eyre-peninsula/whyalla-foreshore/powered-site-park' },
    rules: { name: 'Fee guide', url: 'https://directory.fullrangecamping.com.au/item/fitzgerald-bay-camping-areas-whyalla-fc/' },
    note: "Choose the signed area with toilets. Confirm current fees and road conditions locally. Bring drinking water and skip the dirt approach if wet or arriving late.",
    checked: '2027-01-01',
  },
  {
    id: 'port-lincoln-coffin-bay', place: /^Port Lincoln (?:&|and) Coffin Bay(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://www.portlincolntouristpark.com.au/book-now/',
    name: "Port Lincoln Tourist Park",
    url: 'https://www.portlincolntouristpark.com.au/accommodation/large-drive-through-concrete-powered-sites/',
    backup: { name: "Standard powered site", url: 'https://www.portlincolntouristpark.com.au/accommodation/powered-site/' },
    note: "Use one base for both towns. Compare the drive-through rate with a standard site if the park confirms both vans fit including drawbars.",
    checked: '2027-01-01',
  },
  {
    id: 'streaky-bay', place: /^Streaky Bay(?:$|\s*\()/i, kind: 'Park',
    phone: '08 7600 0020', callFirst: true,
    name: "Streaky Bay Islands Caravan Park",
    url: 'https://streakybay.com.au/business/streaky-bay-islands-caravan-park/',
    backup: { name: "Streaky Bay Foreshore", url: 'https://www.discoveryholidayparks.com.au/caravan-parks/south-australia/eyre-peninsula/streaky-bay/powered-sites' },
    note: "Call 08 7600 0020 for two standard lots. The roomy sites and shared bathrooms suit a short stop. Ask the backup about lengths over 16 ft by phone.",
    checked: '2027-01-01',
  },
  {
    id: 'ceduna', place: /^Ceduna(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookings8.rmscloud.com/Search/Index/2953/1/',
    name: "Ceduna Foreshore Caravan Park",
    url: 'https://cedunaforeshorecaravanpark.com.au/powered-sites/',
    note: "Book inland powered sites. Fill up with water and finish the laundry before the crossing.",
    checked: '2027-01-01',
  },
  {
    id: 'nullarbor-roadhouse', place: /^Nullarbor Roadhouse(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://nullarborroadhouse.bookus.direct/',
    name: "Nullarbor Roadhouse",
    url: 'https://nullarborroadhouse.com.au/accommodation/',
    note: "Ask about two caravan bays and arrival cut-off. Showers and laundry are useful here. Allow time to arrive in daylight.",
    checked: '2027-01-01',
  },
  {
    id: 'eucla', place: /^Eucla(?:$|\s*\()/i, kind: 'Arrival',
    name: "Eucla Caravan Park",
    url: 'https://www.euclastay.com.au/eucla-caravan-park/',
    note: "Check in at the service station on arrival. The operator lists $30 per site per night and says advance booking is unnecessary. Recheck before the crossing.",
    checked: '2027-01-01',
  },
  {
    id: 'caiguna', place: /^Caiguna(?:$|\s*\()/i, kind: 'Park',
    phone: '08 9039 3459', callFirst: true,
    name: "Caiguna Roadhouse",
    url: 'https://golden-outback.com.au/caiguna/',
    note: "Call 08 9039 3459 for caravan bays and opening hours. Overnight caravan guests can refill water here.",
    checked: '2027-01-01',
  },
  {
    id: 'norseman', place: /^Norseman(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookings.rms.com.au/obookings3/search/index/2990/47',
    name: "Gateway Caravan Park · Norseman",
    url: 'https://acclaimparks.com.au/locations/norseman/gateway-caravan-park/',
    rules: { name: 'Town RV rules', url: 'https://visitdundas.com.au/72-hour-rv-park.aspx' },
    note: "The town’s free 72-hour stop specifies motorhomes only. Choose a caravan site and ask about an unpowered overnight rate.",
    checked: '2027-01-01',
  },
  {
    id: 'esperance-1', place: /^Esperance(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookingsau.newbook.cloud/bathersparadise/index.php?place_booking=',
    name: "Bathers Paradise Caravan Park",
    url: 'https://www.bathersparadise.com.au/services',
    backup: { name: "Esperance Bay Holiday Park", url: 'https://summerstar.com.au/caravan-parks/esperance-bay/accommodation/powered-camping-site' },
    note: "Take a powered site for work, laundry and water before Lucky Bay. Ask about coming back to the same park after the national park stay.",
    checked: '2027-01-01',
  },
  {
    id: 'esperance-2', place: /^Esperance(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookingsau.newbook.cloud/bathersparadise/index.php?place_booking=',
    name: "Bathers Paradise Caravan Park",
    url: 'https://www.bathersparadise.com.au/services',
    backup: { name: "Esperance Bay Holiday Park", url: 'https://summerstar.com.au/caravan-parks/esperance-bay/accommodation/powered-camping-site' },
    note: "Return for showers, laundry and charging. Ask about an unpowered site if the van has enough charge for the next two nights at Hopetoun.",
    checked: '2027-01-01',
  },
  {
    id: 'hopetoun', place: /^Hopetoun(?:$|\s*\()/i, kind: 'Free', maxNights: 2,
    name: "Hopetoun · 48-hour RV area",
    url: 'https://fitzgeraldbiosphere.com.au/stay/hopetoun/',
    backup: { name: "Wavecrest Hopetoun", url: 'https://www.wavecrest.com.au/hopetoun-caravan-park' },
    rules: { name: 'Shire relocation notice', url: 'https://www.ravensthorpe.wa.gov.au/news/council-endorses-rv-friendly-policy/669' },
    note: "Both vans must contain all waste. The shire approved a relocation. Confirm the current signed area with the shire first and leave within 48 hours.",
    checked: '2027-01-01',
  },
  {
    id: 'albany', place: /^Albany(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookingsau.newbook.cloud/big4emubeach/index.php',
    phone: '08 9844 1147',
    name: "BIG4 Emu Beach · ensuite",
    url: 'https://www.big4emubeach.com.au/caravan-and-camping/ensuite-sites/',
    backup: { name: "Emu Beach · powered", url: 'https://www.big4emubeach.com.au/caravan-and-camping/powered-sites/' },
    note: "First choice for a private shower and toilet over the long weekend. Confirm the full length including drawbar and rear accessories. The park lists an 8.5 m limit. Compare standard powered sites if the price gap grows.",
    checked: '2027-01-01',
  },
  {
    id: 'denmark', place: /^Denmark(?:$|\s*\()/i, kind: 'Park',
    phone: '08 9848 1262', callFirst: true,
    name: "Denmark Rivermouth Caravan Park",
    url: 'https://denmarkrivermouthcaravanpark.com.au/',
    backup: { name: "Parry Beach · height limit", url: 'https://www.denmark.wa.gov.au/our-community/facilities/parry-beach-campground.aspx' },
    note: "Request a powered site with a clear sky for work. Parry Beach has a 2.7 m height limit, so check roof accessories before considering it.",
    checked: '2027-01-01',
  },
  {
    id: 'walpole', place: /^Walpole(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookings12.rmscloud.com/Search/Index/596/1/',
    phone: '08 9840 1026',
    name: "Coalmine Beach Holiday Park",
    url: 'https://coalminebeach.com.au/portfolio-items/powered-caravan-sites/',
    note: "Choose a powered caravan site near the amenities. Ask for open sky if working under the trees.",
    checked: '2027-01-01',
  },
  {
    id: 'pemberton', place: /^Pemberton(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://pembertoncaravanpark.campmanager.com/Check-Availability/',
    name: "Pemberton Caravan Park",
    url: 'https://www.pembertoncaravanpark.com.au/accommodation',
    backup: { name: "Big Brook Arboretum", url: 'https://exploreparks.dbca.wa.gov.au/site/big-brook-arboretum-campground' },
    note: "Ask for two accessible pitches and check late arrival arrangements. Compare Big Brook only if Park Stay confirms two sites fit the rigs and you can go without power.",
    checked: '2027-01-01',
  },
  {
    id: 'margaret-river-busselton', place: /^Margaret River (?:&|and) Busselton(?:$|\s*\()/i, kind: 'Park',
    name: "Mandalay Holiday Resort · Busselton",
    url: 'https://www.big4.com.au/caravan-parks/wa/south-west/mandalay-holiday-resort/accommodation/powered-sites',
    backup: { name: "Sandy Bay · check size", url: 'https://sandybayholidaypark.com.au/accommodation/caravanning-camping/' },
    note: "Use the one base for the week and compare weekly rates. Sandy Bay is worth a call if both vans are within its 7.6 m limit.",
    checked: '2027-01-01',
  },
  {
    id: 'perth', place: /^Perth(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://www.kwr.net.au/book-online/',
    phone: '08 9447 6665',
    name: "Karrinyup Waters Resort",
    url: 'https://www.kwr.net.au/nb_accommodation/powered-site-caravan/',
    note: "Ask for a weekly rate plus the remaining nights. Choose the caravan category. The resort does not pre-allocate specific pitches.",
    checked: '2027-01-01',
  },
  {
    id: 'cervantes', place: /^Cervantes(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://parksandresorts.rac.com.au/cervantes/book-now/',
    phone: '08 9652 7060',
    name: "RAC Cervantes Holiday Park",
    url: 'https://parksandresorts.rac.com.au/cervantes/accommodation/powered-gravel-site/',
    note: "Try standard firm-ground powered sites. Check the holiday minimum for two nights. Book each van separately, then request nearby sites.",
    checked: '2027-01-01',
  },
  {
    id: 'geraldton', place: /^Geraldton(?:$|\s*\()/i, kind: 'Free', maxNights: 1,
    name: "Francis Street RV bays",
    url: 'https://www.visitgeraldton.com.au/rv-and-camping.aspx',
    backup: { name: "Belair Gardens", url: 'https://summerstar.com.au/caravan-parks/belair-gardens-geraldton/accommodation/powered-camping-site/' },
    note: "Eight 24-hour bays for self-contained rigs, with water and a dump point. Arrive early for two bays. Use the backup if full or either rig does not fit.",
    checked: '2027-01-01',
  },
  {
    id: 'kalbarri', place: /^Kalbarri(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://kalbarritudor.com.au/book-now/',
    phone: '08 9937 1077',
    name: "Kalbarri Tudor Holiday Park",
    url: 'https://kalbarritudor.com.au/accommodation/caravan-campsites/powered-rv-sites/',
    note: "Choose standard powered sites. Ask for a pitch with a clear view of the sky for work and check the holiday minimum.",
    checked: '2027-01-01',
  },
  {
    id: 'monkey-mia', place: /^Monkey Mia(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://parksandresorts.rac.com.au/monkey-mia/book-now/',
    phone: '08 9948 1320',
    name: "RAC Monkey Mia Dolphin Resort",
    url: 'https://parksandresorts.rac.com.au/monkey-mia/accommodation/powered-site/',
    note: "Standard powered sites are a short walk to the beach. Allow for reserve entry and pack screw-in pegs for the hard ground.",
    checked: '2027-01-01',
  },
  {
    id: 'carnarvon', place: /^Carnarvon(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookingsau.newbook.cloud/coralcoasttp/index.php',
    phone: '08 9941 1438',
    name: "Coral Coast Tourist Park · Carnarvon",
    url: 'https://coralcoastpark.com/powered--unpowered-sites',
    note: "Check an unpowered rate with water and sullage for the overnight stop. Confirm the full rig lengths when calling.",
    checked: '2027-01-01',
  },
  {
    id: 'coral-bay', place: /^Coral Bay(?:$|\s*\()/i, kind: 'Check',
    reserveUrl: 'https://peoplesparkcoralbay.com.au/book-now/',
    phone: '08 9942 5933', callFirst: true,
    name: "Peoples Park · Pioneer sites",
    url: 'https://peoplesparkcoralbay.com.au/accommodation/caravan-campsites/pioneer-caravan-and-camping/',
    backup: { name: "Warroora Homestead", url: 'https://www.warroora.com/stay/homestead-campground.html' },
    rules: { name: 'Minimum stay', url: 'https://peoplesparkcoralbay.com.au/about/booking-tcs/' },
    note: "Four nights need an exception. The WA school holiday minimum is five nights. Bayview specifies Saturday to Saturday. Call 08 9942 5933 for two cancellation gaps before paying. Warroora is about an hour south, unpowered with showers. Bring drinking water and check road access.",
    checked: '2027-01-01',
  },
  {
    id: 'exmouth', place: /^Exmouth(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://parksandresorts.rac.com.au/exmouth/book-now/',
    phone: '08 9949 1101',
    name: "RAC Exmouth Cape Holiday Park",
    url: 'https://parksandresorts.rac.com.au/exmouth/accommodation/powered-site/',
    note: "Check the holiday minimum. Choose power, do laundry, fill water tanks and empty waste before the week in Cape Range.",
    checked: '2027-01-01',
  },
  {
    id: 'nanutarra-roadhouse', place: /^Nanutarra Roadhouse(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookings8.rmscloud.com/Search/Index/16704/1/',
    name: "Nanutarra Roadhouse",
    url: 'https://www.nanutarra.com.au/accommodation/',
    note: "After a week off-grid, choose a powered bay for water and charging. Unpowered bays include showers but no water connection.",
    checked: '2027-01-01',
  },
  {
    id: 'tom-price', place: /^Tom Price(?:$|\s*\()/i, kind: 'Park',
    name: "Tom Price Tourist Park",
    url: 'https://summerstar.com.au/caravan-parks/tom-price/accommodation/powered-camping-site',
    note: "Use a powered site to restock and refill before Dales. Confirm the drive and site access before departure.",
    checked: '2027-01-01',
  },
  {
    id: 'port-hedland', place: /^Port Hedland(?:$|\s*\()/i, kind: 'Park',
    name: "Discovery Parks Port Hedland · 30 ft",
    url: 'https://www.discoveryholidayparks.com.au/caravan-parks/western-australia/north-west/port-hedland/powered-site-30ft',
    backup: { name: "25 ft powered site", url: 'https://www.discoveryholidayparks.com.au/caravan-parks/western-australia/north-west/port-hedland/powered-site-25ft' },
    rules: { name: 'Town RV rules', url: 'https://www.porthedland.wa.gov.au/our-community/community/rv-overflow-camping.aspx' },
    note: "Measure including the drawbar. The town overflow requires built-in grey and black water tanks and excludes cassette toilets. Check the smaller site if both fit.",
    checked: '2027-01-01',
  },
  {
    id: 'eighty-mile-beach', place: /^Eighty Mile Beach(?:$|\s*\()/i, kind: 'Park',
    phone: '08 9176 5941',
    name: "Eighty Mile Beach Caravan Park",
    url: 'https://summerstar.com.au/caravan-parks/eighty-mile-beach/accommodation/powered-camping-site',
    backup: { name: "Unpowered sites", url: 'https://summerstar.com.au/caravan-parks/eighty-mile-beach/accommodation/unpowered-camping-site' },
    note: "Request two powered sites. Check the access road before turning off the highway. Compare unpowered sites if both vans have enough battery capacity.",
    checked: '2027-01-01',
  },
  {
    id: 'broome', place: /^Broome(?:$|\s*\()/i, kind: 'Park',
    phone: '08 9192 1776',
    name: "Broome Caravan Park",
    url: 'https://summerstar.com.au/caravan-parks/broome/accommodation/powered-camping-site',
    backup: { name: "Discovery Parks Broome", url: 'https://www.discoveryholidayparks.com.au/caravan-parks/western-australia/north-west/broome/powered-site' },
    note: "Compare the total for the full stay, including any event dates, and ask for a weekly rate. Book both sites together if possible.",
    checked: '2027-01-01',
  },
  {
    id: 'derby', place: /^Derby(?:$|\s*\()/i, kind: 'Park',
    phone: '08 9193 1055',
    name: "Kimberley Entrance Caravan Park",
    url: 'https://kimberleyentrancecaravanparks.com/booking-form',
    note: "Use the enquiry form with both van sizes. Wait for confirmation and leave the vans here for the Gibb day trip.",
    checked: '2027-01-01',
  },
  {
    id: 'fitzroy-crossing', place: /^Fitzroy Crossing(?:$|\s*\()/i, kind: 'Park',
    phone: '08 9191 5141',
    name: "Fitzroy River Lodge",
    url: 'https://www.fitzroyriverlodge.com.au/campground',
    note: "Book the campground online. Compare powered and unpowered sites. Both have access to the laundry and amenities.",
    checked: '2027-01-01',
  },
  {
    id: 'halls-creek', place: /^Halls Creek(?:$|\s*\()/i, kind: 'Check',
    phone: '08 9168 6101', callFirst: true,
    name: "Kimberley Hotel · powered bays",
    url: 'https://www.visitkununurra.com/plan/stay/halls-creek/kimberley-hotel-a-kimberley-accommodation-group-property',
    note: "Only five powered sites are listed. Call 08 9168 6101 to confirm two caravan bays and access for both rigs. Leave the vans here for the crater trip.",
    checked: '2027-01-01',
  },
  {
    id: 'kununurra', place: /^Kununurra(?:$|\s*\()/i, kind: 'Park',
    reserveUrl: 'https://bookings12.rmscloud.com/Search/Index/5037/1/',
    phone: '08 9169 1995',
    name: "Ivanhoe Village Caravan Resort",
    url: 'https://ivanhoevillageresort.com/sites/',
    note: "Ask for a weekly rate plus extra nights on standard powered sites. Keep the vans here for the El Questro and Lake Argyle outings.",
    checked: '2027-01-01',
  },
  {
    id: 'timber-creek', place: /^Timber Creek(?:$|\s*\()/i, kind: 'Park',
    name: "Timber Creek Travellers Rest",
    url: 'https://www.visittopend.com.au/accommodation/timber-creek/timber-creek-travellers-rest',
    note: "Compare shaded unpowered and powered sites. The pool and playground make this an easy overnight stop.",
    checked: '2027-01-01',
  },
  {
    id: 'katherine', place: /^Katherine(?:$|\s*\()/i, kind: 'Park',
    name: "Katherine Holiday Park",
    url: 'https://www.visitkatherine.com.au/katherine-holiday-park',
    note: "Request a powered site with open sky for work. Stay put for the gorge outing and restock in town before leaving.",
    checked: '2027-01-01',
  },
  {
    id: 'mataranka', place: /^Mataranka(?:$|\s*\()/i, kind: 'Park',
    phone: '08 8975 4838',
    name: "Bitter Springs Cabins & Camping",
    url: 'https://www.bitterspringscabins.com.au/caravan-park-campground.html',
    note: "Choose a powered pitch for the shared showers and laundry. Check in before heading to the springs.",
    checked: '2027-01-01',
  },
  {
    id: 'daly-waters', place: /^Daly Waters(?:$|\s*\()/i, kind: 'Arrival',
    name: "Daly Waters Pub Caravan Park",
    url: 'https://dalywaterspub.com.au/stay/',
    note: "Caravan sites are first come, first served. Arrive early and check in at the bar.",
    checked: '2027-01-01',
  },
  {
    id: 'tennant-creek', place: /^Tennant Creek(?:$|\s*\()/i, kind: 'Park',
    phone: '08 8962 2325', callFirst: true,
    name: "Tennant Creek Caravan Park",
    url: 'https://www.tennantcreekcaravanpark.com.au/accommodation-rates',
    note: "Ask for an easy-access powered site after the long tow. Confirm reception hours before leaving Daly Waters.",
    checked: '2027-01-01',
  },
  {
    id: 'barkly-homestead', place: /^Barkly Homestead(?:$|\s*\()/i, kind: 'Arrival',
    name: "Barkly Homestead",
    url: 'https://www.barklyhomestead.com.au/stay-with-us',
    note: "The campground takes arrivals only. Go to reception for a powered or unpowered site. Showers and laundry are available.",
    checked: '2027-01-01',
  },
  {
    id: 'mt-isa', place: /^(?:Mt|Mount) Isa(?:$|\s*\()/i, kind: 'Park',
    name: "Discovery Parks Argylla",
    url: 'https://www.discoveryholidayparks.com.au/caravan-parks/queensland/outback-queensland/mount-isa-argylla/powered-site',
    note: "Choose a powered site for water and sullage, then restock for the long drive to Winton.",
    checked: '2027-01-01',
  },
  {
    id: 'winton', place: /^Winton(?:$|\s*\()/i, kind: 'Free',
    name: "Long Waterhole",
    url: 'https://www.campsaustraliawide.com/favourite-free-camp-long-waterhole-winton-queensland/',
    backup: { name: "Winton Roadhouse", url: 'https://www.wintonroadhouse.com.au/' },
    note: "Confirm access locally. Use the gravel track only in dry conditions with daylight left. Bring water, use the van’s facilities and camp back from the edge. Stay in town if wet or too hot.",
    checked: '2027-01-01',
  },
  {
    id: 'longreach', place: /^Longreach(?:$|\s*\()/i, kind: 'Value',
    name: "Apex Riverside Park",
    url: 'https://www.longreach.qld.gov.au/Services-and-Facilities/Parks-and-Gardens/Apex-Park-Riverside-Park',
    backup: { name: "Longreach Caravan Park", url: 'https://www.longreachcaravanpark.com.au/caravan-sites/' },
    note: "Council lists $10 per vehicle per night, with toilets and drinking water. Use the van shower. Pay at the Explore Centre or use the after-hours system.",
    checked: '2027-01-01',
  },
  {
    id: 'blackall', place: /^Blackall(?:$|\s*\()/i, kind: 'Value',
    name: "Barcoo River Camp",
    url: 'https://www.btrc.qld.gov.au/downloads/file/430/stat-16-camping-on-council-controlled-land-pdf#page=1',
    backup: { name: "Blackall Caravan Park", url: 'https://blackallcaravanpark.com.au/accommodation/van-camping-sites/' },
    note: "Self-contained only. Arrange the paid permit through Blackall Visitor Information Centre before the weekend. Use the park if the riverbank is wet.",
    checked: '2027-01-01',
  },
  {
    id: 'morven', place: /^Morven(?:$|\s*\()/i, kind: 'Value',
    name: "Morven Recreation Grounds",
    url: 'https://www.experiencecharleville.com.au/accommodation/morven-recreational-grounds',
    note: "Use a camping tag for the night. The visitor centre lists rates from $10 with hot showers, toilets and a dump point.",
    checked: '2027-01-01',
  },
  {
    id: 'roma', place: /^Roma(?:$|\s*\()/i, kind: 'Park',
    name: "Roma Big Rig Tourist Park",
    url: 'https://gdayparks.com.au/parks/queensland/roma/roma-big-rig-tourist-park/1833-powered-sites',
    note: "Choose a standard powered site with easy departure for the drive home. Pack down the night before.",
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
  if (link.reserveUrl) return link.reserveUrl;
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
