# Data notes

## Template CSV

`public/trip-template.csv` holds all 61 supplied rows in the original order (60 overnight stops plus the final
Brisbane home arrival) and totals **178 nights**, 3 April to 28 September 2027. `tests/data.test.ts` checks every row
against the itinerary in `docs/brief.md`.

How fields were filled:

- **id**: a stable slug per row. The two Esperance town visits are `esperance-1` and `esperance-2`.
- **order**: 1 to 61, as supplied.
- **state**: added for nights-per-state totals. Nullarbor Roadhouse is in SA; Eucla, Caiguna and Norseman are in WA; Timber Creek to Barkly Homestead are in NT; Mt Isa to Brisbane are in QLD.
- **start_date / end_date**: YYYY-MM-DD. Arrival is inclusive and departure is exclusive. The home row has no departure date and 0 nights.
- **nights**: copied from the brief. Every value matches its dates; the app recalculates nights from the dates and flags any difference.
- **drive_km_in**: copied from the brief. These are planning estimates, not measured road distances.
- **drive_hrs_in**: km ÷ 80 km/h, rounded to the nearest half hour. Driving time only, no breaks.
- **stop_type**: `transit` where the brief's note says Transit, `home` for Brisbane, otherwise `stay`.
- **status, book_by, must_see, joining, notes**: copied exactly from the brief.
- **work_days**: `Tue–Thu` for stays of 3+ nights; `No work` for Lucky Bay and Karijini; `Half day` for the first Esperance night (its note "half work day" is kept); blank for transit stops, short stays and home.
- **visited**: N everywhere. Change it to Y yourselves; the app never ticks a stop off because its date has passed.
- **booking_ref, cost_est_aud, highlights**: left blank. Nothing has been invented.

## Coordinates

Coordinates are town centres or the named campground or roadhouse area, to 3 decimal places (about 100 m).

**Verification status:** the build environment could not reach online gazetteers (OpenStreetMap Nominatim, Wikipedia and
GeoNames were blocked by its network policy). The values below were compiled from general geographic knowledge, then
cross-checked against the public-domain Natural Earth 1:10m populated-places dataset where that dataset has the town.
34 rows could be cross-checked. Most agree within about 3 km, and Kalbarri within 5 km. Natural Earth's points for Derby and Halls Creek are coarse,
rounded values (Derby's sits about 36 km east of the town, out on the highway), so those two use the known town positions instead. Please spot-check any
stop by opening it on a map; correcting a lat/lng in the Sheet fixes it in the app.

Combined destinations use a clearly labelled representative point, never an invented campsite.

| # | id | place | lat | lng | basis | Natural Earth check |
|---|---|---|---|---|---|---|
| 1 | `moree` | Moree | -29.465 | 149.844 | Town centre | 1.5 km |
| 2 | `orange` | Orange | -33.284 | 149.100 | Town centre | 0.4 km |
| 3 | `wagga-wagga` | Wagga Wagga | -35.118 | 147.369 | Town centre | 2.7 km |
| 4 | `melbourne` | Melbourne | -37.814 | 144.963 | Town centre | 1.0 km |
| 5 | `echuca` | Echuca | -36.130 | 144.752 | Town centre | 0.2 km |
| 6 | `swan-hill` | Swan Hill | -35.338 | 143.554 | Town centre | 1.3 km |
| 7 | `mildura` | Mildura | -34.185 | 142.163 | Town centre | 1.1 km |
| 8 | `renmark` | Renmark | -34.176 | 140.747 | Town centre | not in dataset |
| 9 | `barossa` | Barossa | -34.524 | 138.959 | Representative: Tanunda, central Barossa Valley town (no campground chosen yet) | not in dataset |
| 10 | `adelaide` | Adelaide | -34.929 | 138.601 | Town centre | 0.5 km |
| 11 | `melrose` | Melrose | -32.825 | 138.188 | Town centre | not in dataset |
| 12 | `wilpena-pound` | Wilpena Pound | -31.528 | 138.605 | Wilpena Pound Resort / campground area, Ikara-Flinders Ranges NP | not in dataset |
| 13 | `whyalla` | Whyalla | -33.033 | 137.584 | Town centre | 2.3 km |
| 14 | `port-lincoln-coffin-bay` | Port Lincoln & Coffin Bay | -34.728 | 135.873 | Representative: Port Lincoln town centre. Combined destination; Coffin Bay is about 45 km west. No campsite chosen | 0.8 km |
| 15 | `streaky-bay` | Streaky Bay | -32.797 | 134.211 | Town centre | 1.7 km |
| 16 | `ceduna` | Ceduna | -32.127 | 133.676 | Town centre | 3.4 km |
| 17 | `nullarbor-roadhouse` | Nullarbor Roadhouse | -31.448 | 130.899 | Nullarbor Roadhouse, Eyre Highway | not in dataset |
| 18 | `eucla` | Eucla | -31.677 | 128.889 | Town centre | not in dataset |
| 19 | `caiguna` | Caiguna | -32.270 | 125.489 | Caiguna Roadhouse, Eyre Highway | not in dataset |
| 20 | `norseman` | Norseman | -32.197 | 121.779 | Town centre | 1.2 km |
| 21 | `esperance-1` | Esperance (town) | -33.861 | 121.891 | Esperance town centre | 0.5 km |
| 22 | `lucky-bay` | Lucky Bay (Cape Le Grand NP) | -33.994 | 122.232 | Lucky Bay campground area, Cape Le Grand NP | not in dataset |
| 23 | `esperance-2` | Esperance (town) | -33.861 | 121.891 | Esperance town centre | 0.5 km |
| 24 | `hopetoun` | Hopetoun | -33.950 | 120.126 | Town centre | not in dataset |
| 25 | `albany` | Albany | -35.023 | 117.881 | Town centre | 1.2 km |
| 26 | `denmark` | Denmark | -34.961 | 117.353 | Town centre | not in dataset |
| 27 | `walpole` | Walpole | -34.977 | 116.731 | Town centre | not in dataset |
| 28 | `pemberton` | Pemberton | -34.444 | 116.036 | Town centre | not in dataset |
| 29 | `margaret-river-busselton` | Margaret River & Busselton | -33.955 | 115.075 | Representative: Margaret River town centre. Combined destination; Busselton is about 45 km north. No campsite chosen | not in dataset |
| 30 | `perth` | Perth | -31.952 | 115.861 | Town centre | 2.2 km |
| 31 | `cervantes` | Cervantes | -30.497 | 115.067 | Town centre | not in dataset |
| 32 | `geraldton` | Geraldton | -28.774 | 114.615 | Town centre | 1.7 km |
| 33 | `kalbarri` | Kalbarri | -27.711 | 114.165 | Town centre | 5.0 km |
| 34 | `monkey-mia` | Monkey Mia | -25.792 | 113.716 | Monkey Mia resort and beach area, Shark Bay | not in dataset |
| 35 | `carnarvon` | Carnarvon | -24.884 | 113.661 | Town centre | 2.1 km |
| 36 | `coral-bay` | Coral Bay | -23.142 | 113.770 | Coral Bay settlement | not in dataset |
| 37 | `exmouth` | Exmouth (town) | -21.931 | 114.123 | Exmouth town centre | 0.0 km |
| 38 | `cape-range-np` | Cape Range NP | -22.027 | 113.924 | Representative: Milyering Discovery Centre area, west coast of Cape Range NP. Campground not chosen | not in dataset |
| 39 | `nanutarra-roadhouse` | Nanutarra Roadhouse | -22.544 | 115.497 | Nanutarra Roadhouse, North West Coastal Highway | not in dataset |
| 40 | `tom-price` | Tom Price | -22.694 | 117.795 | Town centre | 0.2 km |
| 41 | `karijini-dales` | Karijini (Dales campground) | -22.479 | 118.548 | Dales campground area, Karijini NP | not in dataset |
| 42 | `port-hedland` | Port Hedland | -20.311 | 118.606 | Town centre | 0.1 km |
| 43 | `eighty-mile-beach` | Eighty Mile Beach | -19.756 | 120.668 | Eighty Mile Beach caravan park area | not in dataset |
| 44 | `broome` | Broome | -17.955 | 122.240 | Town centre | 1.2 km |
| 45 | `derby` | Derby | -17.304 | 123.629 | Town centre | 35.8 km (Natural Earth point is coarse; not used) |
| 46 | `fitzroy-crossing` | Fitzroy Crossing | -18.196 | 125.567 | Town centre | not in dataset |
| 47 | `halls-creek` | Halls Creek | -18.225 | 127.669 | Town centre | 11.3 km (Natural Earth point is coarse; not used) |
| 48 | `kununurra` | Kununurra | -15.773 | 128.739 | Town centre | 0.9 km |
| 49 | `timber-creek` | Timber Creek | -15.648 | 130.481 | Town centre | not in dataset |
| 50 | `katherine` | Katherine | -14.465 | 132.264 | Town centre | 0.3 km |
| 51 | `mataranka` | Mataranka | -14.923 | 133.064 | Town centre | not in dataset |
| 52 | `daly-waters` | Daly Waters | -16.254 | 133.369 | Town centre | not in dataset |
| 53 | `tennant-creek` | Tennant Creek | -19.648 | 134.190 | Town centre | 1.1 km |
| 54 | `barkly-homestead` | Barkly Homestead | -19.711 | 135.828 | Barkly Homestead roadhouse, Barkly Highway | not in dataset |
| 55 | `mt-isa` | Mt Isa | -20.726 | 139.492 | Town centre | 0.3 km |
| 56 | `winton` | Winton | -22.389 | 143.038 | Town centre | 1.3 km |
| 57 | `longreach` | Longreach | -23.442 | 144.249 | Town centre | 0.9 km |
| 58 | `blackall` | Blackall | -24.424 | 145.465 | Town centre | not in dataset |
| 59 | `morven` | Morven | -26.416 | 147.112 | Town centre | not in dataset |
| 60 | `roma` | Roma | -26.570 | 148.787 | Town centre | 1.2 km |
| 61 | `brisbane-home` | Brisbane (home) | -27.470 | 153.025 | Representative: Brisbane city centre (deliberately not a home address) | 2.0 km |

## Booking links

- Optional itinerary columns `booking_url` and `booking_name`. A Sheet without them loads with no warning. Only `http(s)` links are shown; anything else is ignored and flagged on that stop.
- Built-in official pages (`src/lib/bookingLinks.ts`), checked 1 Jan 2027: WA Parks (DBCA) pages for Lucky Bay, Cape Range NP and Dales (Karijini), which book through Park Stay WA, and wilpenapound.com.au, which redirects to the Discovery Parks Wilpena Pound page. The 180-day booking window note is quoted from the Lucky Bay and Dales pages only.
- Not filled: every other stop. RAC Monkey Mia and Eighty Mile Beach timed out, and rottnestisland.com refused automated access, so no link was added rather than an unchecked one.

## Day trips (`public/day-trips.csv`)

Day trips are a separate, linked dataset with one row per destination. They are not rows in the itinerary, so the 61 stops
and 178 nights are unchanged, and their kilometres are never added to the towing total.

| Column | Meaning |
|---|---|
| `outing_id` | The same id on every row of one outing |
| `base_id` | The `id` of the overnight stop we leave from and return to |
| `outing_title` | Name of the outing (first filled row counts) |
| `date` | Blank means "Date to be decided". No dates have been set. |
| `lauren_parents` | `Y` or `N` for this outing; blank follows the base stop's `joining` column |
| `seq` | Order of destinations within the outing |
| `destination`, `lat`, `lng` | The place, and where it is |
| `travel_mode` | How we get to this destination from the previous point: `drive` or `ferry` |
| `notes` | Free text |

The way back retraces only the points where the travel mode changes. So a drive-only loop returns straight to the base,
and the ferry trip returns by ferry. If a ferry terminal is added later as a `drive` row before the ferry row, the cars
drive to the terminal, the ferry crosses, and the trip comes back the same way.

### Planned outings in the bundled file

| Base (stay) | Outing | Destinations | Lat, Lng (from OpenStreetMap / Nominatim) | Road route, return |
|---|---|---|---|---|
| Perth (22 Jun – 3 Jul) | Rottnest Island | Rottnest Island, by ferry | -32.007, 115.521 | No route: the ferry line is illustrative, and the departure terminal is to be decided |
| Derby (20–24 Aug) | Gibb River Road: Windjana Gorge & Tunnel Creek | Windjana Gorge → Tunnel Creek | -17.407, 124.948 · -17.611, 125.144 | about 366 km |
| Halls Creek (26–29 Aug) | Wolfe Creek Crater | Wolfe Creek Meteorite Crater | -19.171, 127.795 | about 303 km |
| Kununurra (29 Aug – 8 Sep) | El Questro | El Questro Station | -16.008, 127.981 | about 207 km |
| Kununurra | Emma Gorge | Emma Gorge | -15.901, 128.130 | about 160 km |
| Kununurra | Lake Argyle | Lake Argyle village | -16.111, 128.741 | about 142 km |

All dates are blank (to be decided), and `lauren_parents` is blank, so it follows each base's joining column. That
puts Lauren's parents on every outing for now. El Questro and Emma Gorge are separate outings, not one day.

### Road routes (`public/data/day-trip-routes.json`)

- Every drive leg has a road route made by `npm run routes` (`scripts/build-day-trip-routes.ts`). It asks the public
  OSRM demo server, which routes on OpenStreetMap data (© OpenStreetMap contributors, ODbL). The routes were
  retrieved in December 2026.
- They are simplified for an overview map and saved with the app, so day trips play back offline.
- The distances are what the router measured along those roads. We have not checked them against signs or maps, and no
  driving times are shown.
- A leg without a saved route (for example after the Sheet changes a destination, until `npm run routes` is run again) is
  drawn as a straight line. It is labelled "Illustrative map line, not a road route" and shows no distance.
- Ferry legs are always illustrative straight lines with no distance or time.

## Vehicles in presentation mode

- Our white Isuzu D-Max towing our caravan drives every leg.
- Lauren's parents' white Isuzu MU-X towing their caravan follows in single file on a leg only when the `joining` column
  mentions "Lauren's parents" at **both** ends of that leg. With the template, that is Echuca → Swan Hill through
  Halls Creek → Kununurra. The leg into Echuca (where they join) and the leg out of Kununurra are just us.
- On a day trip, the caravans stay parked at the base. Only the cars that are going drive out, with the MU-X following the
  D-Max when Lauren's parents come. They pause at each place and drive back. If Lauren's parents don't come, their MU-X
  stays parked at camp. After the last outing from a base, the caravans are hitched up again for the next towing leg.
- On the ferry trip, the cars stay parked and a ferry crosses.
- The drawings are simple shapes with no badges or logos.

## Destination photos (`public/trip-photo-galleries.json`)

- Source: the photo content pack prepared from the brief (research checked 6 December 2026), with its credits in
  [`PHOTO_CREDITS.md`](PHOTO_CREDITS.md) and captions and official visitor links in [`PHOTO_RESEARCH.csv`](PHOTO_RESEARCH.csv).
  The JSON is the pack's own file, minified; the only changes are listed below.
- 53 galleries of exactly five distinct photos: 47 for main-trip stops (Moree to Kununurra), with the two Esperance town
  stays sharing `esperance`, and six for the planned day trips. That's 48 stop bindings, six day-trip bindings, 54 cards,
  265 photos and 270 photo slots. No home-leg galleries (Timber Creek onwards).
- **Stop bindings** match on `match_existing_stop.place` + `start_date` (case and spacing ignored) to the app's own stop
  ids. A binding that doesn't match exactly one stop is reported as a data note and shows nothing.
- **Day trips** use the `gallery_id` column in `day-trips.csv`. A Sheet tab without that column still works: the manifest's
  day trip is then matched by its base stop and name.
- **Gibb River Road** (Windjana Gorge & Tunnel Creek) is one gallery. Its photos are shared between the two places by
  title: 1–3 at Windjana Gorge and 4–5 at Tunnel Creek, counted 1/5 to 5/5, with none repeated.
- **Images** are local WebP files under `public/trip-photos/<gallery>/0N.webp`, shown whole (`contain`) on a blurred copy of
  the same photo, and never cropped, stretched or enlarged beyond the file's size.
  - 15 files are the pack's own WebP files, checked against the pack's SHA-256.
  - The other 250 were downloaded from each photo's `download_url` with `scripts/fetch-trip-photos.py`, resized to the
    pack's listed size and saved as WebP (quality 80). Wikimedia refuses full-size *original* downloads from shared cloud
    addresses (HTTP 429), and its response asks for its standard thumbnail sizes instead. So for the photos whose
    `download_url` is an original, the same file was downloaded at Wikimedia's standard size (960/1280/1920 px) and then
    resized.
  - For each re-made file, the entry's `asset_bytes`, `asset_width`/`asset_height` and `sha256` describe the file we ship.
    `fetched_from` gives the exact URL, and `modifications` says what was done. No photo was replaced, cropped or edited.
- Research notes (seasons, closures, rough walks, optional paid tours) are shown in **Visitor ideas** on the stop card and
  under each day trip, not on the slides.

## Map data and licences

- **Offline outline**: `public/data/australia-states.geojson`, extracted from Natural Earth 1:10m admin-1 states and provinces,
  coordinates rounded to 0.001°. Natural Earth is public domain: "You may use the maps in any manner, including modifying
  the content and design, electronic dissemination" (Natural Earth terms, as published in its GitHub repository LICENSE).
  It is bundled with the app and saved for offline use.
- **Detailed online map**: OpenStreetMap standard tiles (`https://tile.openstreetmap.org`), © OpenStreetMap contributors.
  They are shown **only while online**, only for the area you are looking at, and are **never** prefetched or saved by the
  app for offline use. The OSMF Tile Usage Policy (checked December 2026) says: "Offline use is not permitted on
  tile.openstreetmap.org" and "Bulk downloading … or offer prefetch features" is prohibited. Browsers may keep their own normal
  short-term HTTP cache of viewed tiles, which the policy allows. Attribution is always visible on the map.
- **Free detailed offline maps were not implemented.** A free provider that explicitly allows offline packaging could be added later
  (for example, self-hosted vector tiles), but nothing in this version claims detailed offline coverage.
