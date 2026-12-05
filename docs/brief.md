# Project brief — Family Trip 2027

This file keeps the complete project brief, the full supplied itinerary and the
implementation decisions, so the project retains them. **The implementation
decisions (later sections) override any conflicting suggestion in the original
brief.** The itinerary rows remain the source for stops, dates, nights,
distances, booking reminders and notes.

The itinerary has 61 rows, including the final Brisbane home row, and totals
178 overnight stays from 3 April to 28 September 2027. These are planning
inputs, not independently verified booking-release dates, road distances,
opening conditions or availability.

---

## Original brief and complete itinerary

Build me a trip-planner web app for our 2027 family caravan trip around Australia. I'm not a developer, so make good default choices, explain anything I need to do (like Google Sheet setup or deploying) in plain steps, and keep it simple to maintain.

### What it's for
- A map of Australia showing our whole route, every stop, how many nights at each, and booking status.
- Two ways to use it: (1) on our phones on the road, sometimes with no signal; (2) presentation mode on a laptop or TV to walk family through the trip.
- Data lives in a Google Sheet that my husband Archy and I edit. The app reads from the sheet, so when we add stops or mark bookings as booked, the app updates automatically. No editing inside the app.
- Family (my parents, my sister, Archy's parents) get a view-only link.

### Tech requirements (suggestions; choose sensible equivalents)
- Static web app (e.g. Vite + React + TypeScript), free hosting (GitHub Pages, Netlify or Vercel), one shareable URL.
- Map: Leaflet or MapLibre with a free tile source that allows it. Draw the route as a line connecting stops in order, with numbered markers.
- Data: Google Sheet published to the web as CSV ("File > Share > Publish to web"). The app fetches the CSV on load; show a "last updated" time and a refresh button.
- Offline: make it an installable PWA. Cache the app, the last-loaded trip data, and map tiles at country and regional zoom levels along the route, so the map and stop list still work with no signal. Show a small "offline, showing saved data" banner when offline.
- Mobile-first layout that also looks good full-screen on a TV.
- Privacy: the published CSV is readable by anyone with the link, so remind me not to put sensitive personal info in the sheet. Keep the app URL unlisted (no search indexing).

### Google Sheet columns (create a template CSV I can import)
id, order, region, place, start_date, end_date, nights, drive_km_in, drive_hrs_in, lat, lng, stop_type (stay / transit / day trip), status (Booked / To book / Flexible), book_by (date or note), booking_ref, must_see (Y/N), highlights, notes, cost_est_aud, joining (who's with us), work_days
- Fill lat/lng for every place (look them up; use the town or campground).
- drive_hrs_in: estimate from km at about 80 km/h towing, rounded to 0.5 hr.
- work_days: default "Tue–Thu" for stays of 3+ nights, blank for transit stops; I'll edit it.

### Views
1. **Map + list (main view):** full route on the map. Tap a stop to see a card with dates, nights, drive in (km and hours), status badge, book-by date, must-see star, highlights, notes, cost, who's joining, work days. List view grouped by region and ordered by date, with filters for status, must-see and region.
2. **"Where are we today":** based on today's date, highlight the current stop, show "next stop in X days", and before the trip a countdown to departure (Sat 3 April 2027).
3. **Bookings view:** everything marked "To book", sorted by book-by date, with overdue items flagged red, plus a "Booked" list with booking refs.
4. **Trip stats:** total nights, total towing km, number of stops, booked / to book / flexible counts, nights per state, must-sees ticked off.
5. **Presentation mode:** full-screen slides. Title slide with the whole route. Then one slide per region (NSW/VIC, SA, Nullarbor, South-west WA, Perth, Coral Coast & Ningaloo, Pilbara & Karijini, Broome & Kimberley, NT & home): the map flies to that region, the route animates in, and the stops are listed with dates and nights. Then a summary stats slide. Navigate with arrow keys, clicker and swipe.
- Status colours: Booked = green, To book = orange, Flexible = grey. Must-sees get a star.
- Clean, friendly design with earthy outback tones (sand, rust, olive, ocean blue).

### Starting data (2027; use this to seed the template CSV)
Format: place | region | start | end | nights | drive km in | status | book by | must-see | joining | notes

```
Moree | NSW | 3 Apr | 4 Apr | 1 | 470 | Flexible | | N | | Transit
Orange | NSW | 4 Apr | 5 Apr | 1 | 510 | Flexible | | N | | Transit
Wagga Wagga | NSW | 5 Apr | 8 Apr | 3 | 280 | Flexible | | N | | Family visit
Melbourne | VIC | 8 Apr | 11 Apr | 3 | 460 | To book | Dec 2026 | N | | Family & friends, Vic school holidays
Echuca | VIC | 11 Apr | 14 Apr | 3 | 220 | To book | Dec 2026 | N | Lauren's parents join | School holidays
Swan Hill | VIC | 14 Apr | 16 Apr | 2 | 155 | To book | Dec 2026 | N | Lauren's parents |
Mildura | VIC | 16 Apr | 18 Apr | 2 | 220 | To book | Dec 2026 | N | Lauren's parents |
Renmark | SA | 18 Apr | 21 Apr | 3 | 140 | Flexible | | N | Lauren's parents | Riverland
Barossa | SA | 21 Apr | 26 Apr | 5 | 150 | Flexible | | N | Lauren's parents | Anzac Day 25 Apr
Adelaide | SA | 26 Apr | 3 May | 7 | 70 | Flexible | | N | Lauren's parents | Ute service, zoo, Glenelg
Melrose | SA | 3 May | 5 May | 2 | 270 | Flexible | | N | Lauren's parents | Mt Remarkable
Wilpena Pound | SA | 5 May | 10 May | 5 | 170 | To book | Dec 2026 | N | Lauren's parents | Flinders Ranges
Whyalla | SA | 10 May | 11 May | 1 | 240 | Flexible | | N | Lauren's parents | Transit
Port Lincoln & Coffin Bay | SA | 11 May | 17 May | 6 | 280 | Flexible | | N | Lauren's parents | Pharmacy stop ~14 May
Streaky Bay | SA | 17 May | 19 May | 2 | 300 | Flexible | | N | Lauren's parents | Sea lions at Baird Bay
Ceduna | SA | 19 May | 20 May | 1 | 110 | Flexible | | N | Lauren's parents | Eat fruit/veg before WA quarantine
Nullarbor Roadhouse | Nullarbor | 20 May | 21 May | 1 | 295 | Flexible | | N | Lauren's parents | Head of Bight
Eucla | Nullarbor | 21 May | 22 May | 1 | 200 | Flexible | | N | Lauren's parents |
Caiguna | Nullarbor | 22 May | 23 May | 1 | 340 | Flexible | | N | Lauren's parents |
Norseman | Nullarbor | 23 May | 24 May | 1 | 370 | Flexible | | N | Lauren's parents |
Esperance (town) | South-west WA | 24 May | 25 May | 1 | 205 | Flexible | | N | Lauren's parents | Night before Lucky Bay, half work day
Lucky Bay (Cape Le Grand NP) | South-west WA | 25 May | 28 May | 3 | 55 | Booked | | Y | Lauren's parents | 2 sites, no work, arrive early
Esperance (town) | South-west WA | 28 May | 31 May | 3 | 55 | Flexible | | N | Lauren's parents |
Hopetoun | South-west WA | 31 May | 2 Jun | 2 | 190 | Flexible | | N | Lauren's parents | Fitzgerald River NP
Albany | South-west WA | 2 Jun | 7 Jun | 5 | 300 | To book | Now | N | Lauren's parents | WA Day long weekend
Denmark | South-west WA | 7 Jun | 10 Jun | 3 | 55 | Flexible | | N | Lauren's parents |
Walpole | South-west WA | 10 Jun | 13 Jun | 3 | 65 | Flexible | | N | Lauren's parents | Valley of the Giants
Pemberton | South-west WA | 13 Jun | 15 Jun | 2 | 120 | Flexible | | N | Lauren's parents | Karri forests
Margaret River & Busselton | South-west WA | 15 Jun | 22 Jun | 7 | 130 | Flexible | | N | Lauren's parents, possibly Lauren's sister | Sister slot option
Perth | Perth | 22 Jun | 3 Jul | 11 | 270 | To book | Dec 2026 | Y | Lauren's parents, Archy's parents (~1 week) | Rottnest Island, friends
Cervantes | Coral Coast | 3 Jul | 5 Jul | 2 | 200 | To book | Now | N | Lauren's parents | Pinnacles, WA school holidays 3–18 Jul
Geraldton | Coral Coast | 5 Jul | 6 Jul | 1 | 220 | Flexible | | N | Lauren's parents |
Kalbarri | Coral Coast | 6 Jul | 9 Jul | 3 | 165 | To book | Now | N | Lauren's parents | Skywalk
Monkey Mia | Coral Coast | 9 Jul | 12 Jul | 3 | 400 | To book | Now | N | Lauren's parents | Dolphins
Carnarvon | Coral Coast | 12 Jul | 13 Jul | 1 | 330 | Flexible | | N | Lauren's parents | Pharmacy stop option
Coral Bay | Coral Coast | 13 Jul | 17 Jul | 4 | 230 | To book | Now | N | Lauren's parents |
Exmouth (town) | Coral Coast | 17 Jul | 20 Jul | 3 | 150 | To book | Now | N | Lauren's parents | Buffer before Cape Range
Cape Range NP | Coral Coast | 20 Jul | 27 Jul | 7 | 50 | To book | 5 Jan 2027 12pm AEST | Y | Lauren's parents | Whale shark swim
Nanutarra Roadhouse | Pilbara | 27 Jul | 28 Jul | 1 | 280 | Flexible | | N | Lauren's parents | Transit
Tom Price | Pilbara | 28 Jul | 30 Jul | 2 | 330 | Flexible | | N | Lauren's parents | Restock
Karijini (Dales campground) | Pilbara | 30 Jul | 4 Aug | 5 | 100 | To book | 31 Jan 2027 2am AEST | Y | Lauren's parents | No work days
Port Hedland | Pilbara | 4 Aug | 6 Aug | 2 | 330 | Flexible | | N | Lauren's parents |
Eighty Mile Beach | Pilbara | 6 Aug | 9 Aug | 3 | 250 | To book | Now | N | Lauren's parents |
Broome | Kimberley | 9 Aug | 20 Aug | 11 | 370 | To book | Now | Y | Lauren's parents | Pearl farm, Horizontal Falls, Broome Cup ~14 Aug
Derby | Kimberley | 20 Aug | 24 Aug | 4 | 220 | Flexible | | Y | Lauren's parents | Gibb River Rd day trip: Windjana & Tunnel Creek
Fitzroy Crossing | Kimberley | 24 Aug | 26 Aug | 2 | 260 | Flexible | | N | Lauren's parents | Geikie Gorge
Halls Creek | Kimberley | 26 Aug | 29 Aug | 3 | 290 | Flexible | | Y | Lauren's parents | Wolfe Creek Crater day trip
Kununurra | Kimberley | 29 Aug | 8 Sep | 10 | 360 | To book | Dec 2026 | Y | Lauren's parents | Gibb River Rd: El Questro, Emma Gorge; Lake Argyle
Timber Creek | NT & home | 8 Sep | 9 Sep | 1 | 225 | Flexible | | N | | Transit
Katherine | NT & home | 9 Sep | 14 Sep | 5 | 290 | Flexible | | N | | Nitmiluk Gorge; pharmacy stop ~14 Sep
Mataranka | NT & home | 14 Sep | 16 Sep | 2 | 110 | Flexible | | N | | Thermal pool
Daly Waters | NT & home | 16 Sep | 17 Sep | 1 | 165 | Flexible | | N | | Transit
Tennant Creek | NT & home | 17 Sep | 18 Sep | 1 | 400 | Flexible | | N | | Transit
Barkly Homestead | NT & home | 18 Sep | 19 Sep | 1 | 210 | Flexible | | N | | Transit
Mt Isa | NT & home | 19 Sep | 21 Sep | 2 | 450 | Flexible | | N | |
Winton | NT & home | 21 Sep | 23 Sep | 2 | 460 | Flexible | | N | | Dinosaurs
Longreach | NT & home | 23 Sep | 25 Sep | 2 | 180 | Flexible | | N | | Stockman's Hall of Fame
Blackall | NT & home | 25 Sep | 26 Sep | 1 | 210 | Flexible | | N | | Transit
Morven | NT & home | 26 Sep | 27 Sep | 1 | 300 | Flexible | | N | | Transit
Roma | NT & home | 27 Sep | 28 Sep | 1 | 200 | Flexible | | N | | Transit
Brisbane (home) | NT & home | 28 Sep | | 0 | 480 | | | N | | Home
```

### Deliverables
1. The working app, deployed, with the URL.
2. The template CSV, plus step-by-step instructions to import it into Google Sheets, publish it as CSV, and connect it to the app.
3. Short instructions for adding a stop, changing dates and marking something booked.
4. Test it on a phone-sized screen and in presentation mode before you finish, and check that offline mode works.

---

## Implementation decisions and acceptance checks

These decisions replace conflicting suggestions in the original brief. The original itinerary rows remain the source for stops, dates, nights, distances, booking reminders and notes.

### 1. Build and hosting
- Build using Vite, React and TypeScript in this existing repository.
- Host on GitHub Pages. Configure the app, navigation, assets, manifest, start URL and service worker scope for /family-trip-2027/.
- Create a GitHub Actions workflow that checks and builds the app, and deploys on pushes to main. Also support a manual Run workflow button. Pull-request checks must not deploy the site.
- Keep the app static and simple to maintain. No backend, paid map subscription or AI API is needed for this version.
- If account permissions block deployment or pull-request creation, finish and push all possible work, explain the exact blocker, and give the next clicks I must make. Do not claim the site is live until the deployment has actually succeeded.

### 2. Template and data integrity
- Create public/trip-template.csv containing all 61 supplied rows, in the same order. Give each row a unique, stable ID. Keep both Esperance town visits as separate stops.
- Preserve all original schema columns. Add state for nights-per-state statistics and visited (Y/N) for explicit must-see completion. Default visited to N; do not mark a stop visited just because its planned date has passed.
- Use YYYY-MM-DD for start_date and end_date. Arrival is inclusive; departure is exclusive. Calculate displayed nights from dates and flag inconsistent entered values without silently shifting dates.
- The Brisbane home row has zero nights and a blank departure date. Handle it without a date error. After the itinerary, display trip complete instead of a current campground.
- Verify 61 rows and 178 total nights. Label the final home row clearly so stop counts are understandable.
- Fill lat/lng from reliable place sources. For a combined destination such as Port Lincoln & Coffin Bay, use a clearly labelled representative location rather than inventing a booked campsite. Document unresolved coordinates instead of silently guessing.
- Keep supplied drive_km_in values as planning estimates. Estimate drive_hrs_in as distance divided by 80 km/h, rounded to the nearest half hour. Label these as driving-only estimates excluding breaks; the overview route line is not road navigation.
- Default work_days to Tue–Thu for stays of three nights or more, but override Lucky Bay and Karijini to No work. Preserve the Esperance half-work-day note. Leave transit work_days blank.
- Do not invent costs, confirmed bookings, booking references or additional stops. Leave unknown cost_est_aud values blank, not zero.

### 3. Bookings and reminders
- Keep each supplied book_by value verbatim, including Now, Dec 2026 and the time-zone-labelled reminders.
- Treat them as owner-supplied, unverified planning reminders, not confirmed booking opening times.
- Handle dated and undated reminders separately. Sort valid exact dates chronologically. Surface Now prominently, and retain month-only or other notes without inventing an exact date or marking them overdue on a fabricated deadline.
- Preserve AEST where explicitly given. Do not silently reinterpret an AEST reminder as WA local time.
- Keep booking_ref blank in the published seed CSV. The app must not require real references to mark a stop Booked.

### 4. Google Sheet connection
- Create public/config.json containing {"sheetCsvUrl": ""}.
- Read this file at runtime. When its URL is empty, use the bundled template and clearly label it as template data, not connected to Google Sheets.
- Once configured, fetch the published CSV on opening the app and pressing Refresh. Refresh when the app regains focus while online, with sensible throttling.
- Parse CSV properly, including quoted commas, blank fields and apostrophes. Validate required columns and values.
- Save the last successfully parsed trip data. If a fetch or validation fails, keep the last good data and show the problem. Never replace saved data with an empty list, a Google login page or an error response.
- Show Last fetched and the timestamp of the last successful fetch. Do not present that timestamp as the time someone last edited the Sheet.
- Provide exact Google Sheets import instructions, including preserving date text, sharing edit access with Lauren, publishing only the Itinerary tab as CSV, enabling automatic republishing, and entering that published URL into config.json.
- No service-account keys, Google API keys or ordinary spreadsheet editing URLs are needed for the published-CSV connection.

### 5. Offline map and PWA
- Make the app installable. Cache its essential assets, config and last successfully loaded trip data for a full offline reload.
- Use only map data or a provider whose licence and terms explicitly allow the proposed offline use. Check current terms and include the required attribution and licences.
- Do not bulk-download or prefetch tiles from OpenStreetMap's standard tile server.
- If detailed regional offline maps are not feasible for free, bundle a suitably licensed Australia overview that can show the route and all numbered stop markers offline. Clearly explain the reduced map detail. Do not claim detailed offline map coverage that has not been implemented and tested.
- The offline stop list, cards, route and presentation must remain usable without external tiles, fonts or other network assets. Show Offline — showing saved data and the saved-data timestamp.
- Explain how to install the app and save data while online before testing aeroplane mode. Report what remains available if a device has never loaded or saved the app before.

### 6. Required views and presentation
- Implement every view in the original brief: map/list, date-based current and next stop, bookings, trip statistics and presentation.
- Group presentation slides as follows: NSW and VIC together; SA; Nullarbor; South-west WA; Perth; Coral Coast & Ningaloo (Coral Coast rows); Pilbara & Karijini (Pilbara rows); Broome & Kimberley (Kimberley rows); NT & home.
- Include the whole-route title slide and final statistics slide. Support keyboard arrows, common clicker keys and touch swipes, with an obvious exit button.
- Keep text readable on a phone and a TV. Honour reduced-motion preferences, preserve map attribution and do not communicate booking status by colour alone.
- Current-stop and countdown calculations must treat itinerary dates as calendar dates. Document the timezone used so date parsing does not shift a stay by a day.

### 7. Public data
- This version has a public, view-only website and published CSV. Do not describe it as private or protected by an unlisted URL.
- Add a noindex directive to discourage search indexing, without claiming that this controls access or guarantees the site cannot be found.
- Keep personal contact details, home addresses, medical details and real booking references out of public files. Retain the supplied generic pharmacy-stop notes without adding medical information.
- Do not add an editing interface; Archy and Lauren update the Google Sheet.

### 8. Testing and handover
- Check that all 61 original rows were included and total 178 nights, date boundaries work, and the final home row is handled.
- Check the phone layout, filters, map/list selection, presentation controls, Sheet refresh and last-good-data recovery after a failed request.
- Check service-worker and asset paths under /family-trip-2027/ and perform a full reload with networking disabled after an initial successful save. Test the fallback map and route, not just the stop list.
- Report actual results. If a browser test or live deployment check cannot run in your environment, say so and provide the precise manual check rather than claiming a pass.
- Commit and push the completed app and documentation to the working branch, then open a pull request if permissions allow. Provide its link, the template CSV location, the deployment status and the live URL only if deployment has succeeded.
- Provide short instructions for adding a stop, changing dates, recording a booking, editing work days, marking a visit complete, installing on phones and running presentation mode.

---

## Earlier implementation decisions (first message)

Given before the full brief; consistent with the decisions above.

- Build this project using Vite, React and TypeScript. Host it on GitHub Pages in the family-trip-2027 repository.
- Create the GitHub Actions deployment workflow. Deploy on changes to main and support a manual Run workflow button.
- Configure the app, assets and PWA correctly for the GitHub Pages path /family-trip-2027/.
- Create public/trip-template.csv containing all 61 itinerary rows. The supplied itinerary totals 178 nights. Give each row a unique ID and use YYYY-MM-DD dates.
- Add a state column for accurate nights-per-state totals. Calculate nights from arrival and departure dates. Preserve the explicit no-work instructions for Lucky Bay and Karijini.
- Keep supplied booking deadlines as unverified reminders. Handle entries such as "Now" and "Dec 2026" without inventing exact dates.
- Leave booking_ref blank in the public data.
- Create public/config.json with a sheetCsvUrl setting, initially empty. Use the template until a Sheet URL is configured.
- Fetch the configured CSV on opening the app and on Refresh. Save the last successful data for offline use. If refresh fails, retain that saved data and clearly show when it was last fetched.
- Offline maps must use data or a provider that explicitly permits offline use. Do not bulk-download OpenStreetMap's standard tiles. If detailed offline maps cannot be provided for free, include a bundled, licensed Australia overview with the route and markers, and clearly explain that limitation.
- Test the mobile layout, presentation mode and a full reload with networking disabled. Report what passed and anything untested.
- Commit and push the completed work. Provide a pull request, the CSV file location, and clear deployment instructions.
