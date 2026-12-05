# Family Trip 2027

Our 2027 caravan trip around Australia: a map of the whole route, every stop with its dates, nights and booking status, a
"where are we today" view, a bookings list, trip stats, and a full-screen presentation mode for walking family through
the trip. It works on phones (including with no signal, once saved) and full-screen on a laptop or TV.

The trip data lives in a Google Sheet that Archy and Lauren edit. The app only reads it; there is no editing inside the app.

- **Web address (once deployed):** https://archfordkahondo-cloud.github.io/family-trip-2027/
- **Template CSV to import into Google Sheets:** [`public/trip-template.csv`](public/trip-template.csv)
  (also served at https://archfordkahondo-cloud.github.io/family-trip-2027/trip-template.csv once deployed)
- Full brief and decisions: [`docs/brief.md`](docs/brief.md) · How the data and coordinates were prepared:
  [`docs/data-notes.md`](docs/data-notes.md)

> **This is a public page.** Anyone who has the link can open the app, and anyone who has the published CSV link can read
> the Sheet data. The page asks search engines not to index it (a `noindex` tag and `robots.txt`), but that does not stop
> people who have or guess the link. **Never put phone numbers, home addresses, medical details, payment details or real
> booking references in the Sheet.** For a booked site, write something like `Booked` in the status and keep the
> confirmation in your email.

---

## 1. Put the site online (one-time)

The site is built and published by GitHub automatically (GitHub Actions + GitHub Pages, both free).

1. On GitHub, open the repository **archfordkahondo-cloud/family-trip-2027** → **Settings** → **Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions** (not "Deploy from a branch").
3. Merge the pull request that adds this app into `main` (open the pull request → **Merge pull request** → **Confirm**).
4. Go to the **Actions** tab. A run called **Check, build and deploy** starts. Wait for both jobs (build, deploy) to show
   a green tick, usually 1–2 minutes.
5. Open https://archfordkahondo-cloud.github.io/family-trip-2027/. Until the Sheet is connected, it shows the bundled
   template data with a yellow "Template data" note.

From then on, every change pushed to `main` republishes the site. To republish by hand: **Actions → Check, build and
deploy → Run workflow → Branch: main → Run workflow**.

Pull requests are checked and built, but never published.

If a deploy fails with a message about the `github-pages` environment or Pages not being enabled, repeat step 2 and
then use **Run workflow**.

## 2. Set up the Google Sheet (one-time)

1. **Download the template.** On GitHub, open `public/trip-template.csv` and click the **Download raw file** button (↓).
2. **Create the Sheet.** Go to https://sheets.new (signed in to the Google account that will own the Sheet).
   Name it, for example, `Family Trip 2027`.
3. **Import.** **File → Import → Upload**, then choose `trip-template.csv`. In the import box choose:
   - Import location: **Replace current sheet**
   - Separator type: **Comma**
   - **Untick "Convert text to numbers, dates and formulas".** This keeps dates as `2027-04-03` and keeps book-by notes such as
     `Dec 2026` exactly as written.

   Click **Import data**. You should have 62 rows: 1 header row plus 61 stops.
4. **Name the tab.** Double-click the tab at the bottom and rename it **Itinerary**.
5. **Keep dates as plain text.** Click the column letter **F** (start_date), hold Shift and click **G** (end_date), then
   **Format → Number → Plain text**. Do the same for column **O** (book_by). This stops Google turning new entries into
   its own date format.
6. **Give Lauren edit access.** Click **Share** (top right), type Lauren's Google email, set her to **Editor**, then
   **Send**. Leave "General access" as **Restricted**. The app does not need the Sheet to be shared; it reads the
   published copy from step 7.
7. **Publish only the Itinerary tab as CSV.** **File → Share → Publish to web**. In the box:
   - First drop-down: **Itinerary** (not "Entire document")
   - Second drop-down: **Comma-separated values (.csv)**
   - Open **Published content and settings** and make sure **Automatically republish when changes are made** is ticked
   - Click **Publish**, then **OK**.

   Copy the link it shows. It looks like
   `https://docs.google.com/spreadsheets/d/e/2PACX-…/pub?gid=0&single=true&output=csv`.
   Check it by pasting it into a private browser window: it should download or show plain comma-separated text, not a
   sign-in page.
8. **Connect the app.** On GitHub, open `public/config.json` → click the **pencil (Edit)** icon → change it to:

   ```json
   {"sheetCsvUrl": "PASTE-THE-PUBLISHED-CSV-LINK-HERE"}
   ```

   Click **Commit changes…**, choose **Commit directly to the main branch**, then **Commit changes**. The site republishes
   in a minute or two (see the Actions tab). After that, the app shows **Source: Google Sheet**.

No Google API keys, service accounts or the Sheet's normal editing link are needed. Use only the
**Publish to web** CSV link.

### How updates reach the app

- The app downloads the published CSV when it opens, when you press **↻ Refresh**, and when you come back to the app
  while online (at most every 5 minutes).
- Google can take **up to about 5 minutes** to update the published CSV after an edit. If a change doesn't show yet,
  wait a few minutes and press Refresh.
- **Last fetched** is when this device last downloaded and checked the data. It is **not** when someone last edited the Sheet.
- If a download fails (no signal, Sheet unpublished, a broken edit), the app **keeps the last good copy**, shows what went
  wrong and when the saved copy was fetched. It never replaces good data with an empty list or an error page.
- If a row has a problem (for example, a date not in YYYY-MM-DD format), the app still loads. It shows a ⚠ next to that stop
  and explains the problem on the stop's card.

## 3. Everyday edits in the Sheet

| To… | Do this in the Itinerary tab |
|---|---|
| **Add a stop** | Insert a row where it belongs. Give it a new unique `id` (e.g. `kings-canyon`), an `order` number between its neighbours (e.g. `47.5`, or renumber), the `region`, `state` (NSW, VIC, SA, WA, NT, QLD), `place`, dates, `lat`/`lng` (in Google Maps, right-click the place and click the numbers to copy them), `stop_type` (`stay`, `transit` or `day trip`) and `status`. Adjust the neighbouring stops' dates so each departure equals the next arrival. |
| **Change dates** | Edit `start_date` (arrival) and `end_date` (departure) as `YYYY-MM-DD`. The departure date is the morning you leave, so it is the next stop's arrival date. Nights are calculated from the dates; update the `nights` column too or the app shows a ⚠ reminder. |
| **Record a booking** | Set `status` to `Booked`. Leave `booking_ref` blank, or write a non-secret note such as `In email`. Don't paste real reference numbers: the CSV is public. |
| **Set a booking reminder** | Type it in `book_by`: `Now`, a month such as `Feb 2027`, a date such as `15 Feb 2027`, or a date and time with a zone such as `5 Jan 2027 12pm AEST`. |
| **Edit work days** | Type anything in `work_days`, e.g. `Tue–Thu`, `Mon, Wed`, `No work`, `Half day`. |
| **Tick off a must-see** | Set `visited` to `Y`. (`must_see` = `Y` makes a stop a must-see.) |
| **Add a day trip** | Day trips live in their own list, not in the Itinerary tab. See "Day trips" below. |
| **Add an estimate or who's joining** | Fill `cost_est_aud` (numbers only, e.g. `450`), `joining`, `highlights` or `notes`. Writing `Lauren's parents` in `joining` on two stops in a row makes their MU-X and van tow with ours on that leg in presentation mode. |

### Day trips

Day trips are in [`public/day-trips.csv`](public/day-trips.csv), with one row per destination: `outing_id`,
`base_id` (the stop's `id`), `outing_title`, `date` (blank = to be decided), `lauren_parents` (`Y`, `N`, or blank to follow the
stop's `joining` column), `seq`, `destination`, `lat`, `lng`, `travel_mode` (`drive` or `ferry`) and `notes`. Day trips add no
nights, and their kilometres are kept separate from towing. Full details: [`docs/data-notes.md`](docs/data-notes.md).

To edit them from Google Sheets, add the file as a second tab:

1. **File → Import → Upload** `day-trips.csv` → **Insert new sheet(s)**, and untick "Convert text…".
2. Name the tab `DayTrips`.
3. **File → Share → Publish to web**, choose the `DayTrips` tab and **Comma-separated values**, then **Publish**.
4. Add the link to `public/config.json` as `"dayTripsCsvUrl"`, next to `sheetCsvUrl`.

Until then, the app uses the bundled file.

Road routes for the day trips are saved in `public/data/day-trip-routes.json` so they play offline. After changing a
destination, run `npm run routes` (needs internet) to refresh them. Until then, that leg is drawn as an illustrative
straight line with no distance.

Keep the header row exactly as it is. Columns can't be renamed, but you can add extra columns to the right and the app
will ignore them.

## 4. Install on your phone and get ready for no signal

Do this **while you have signal**:

- **iPhone / iPad (Safari):** open the web address → tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome):** open the web address → tap **⋮** → **Install app** (or **Add to Home screen**).
- **Laptop (Chrome or Edge):** click the install icon at the right of the address bar.

Then open the app once from the new icon, wait until the stop list appears, and press **↻ Refresh**. The app and the
latest trip data are now saved on that device. To test: turn on aeroplane mode, close the app completely and open it
again. You should see **Offline — showing saved data** with the time it was saved.

Each device saves its own copy. Press Refresh before heading somewhere remote so the saved copy is up to date.

**What works offline:** the stop list and cards, Today, Bookings, Stats, presentation mode, and a simple Australia outline
map with the route line and every numbered stop.
**What doesn't:** the detailed street and terrain map. It needs signal, so offline you only get the outline. If a device has
**never** opened the app while online, nothing is saved on it, so it cannot open the app offline.

## 5. Presentation mode (laptop or TV)

1. Open the app on the laptop (connected to the TV) and press **▶ Present**. It goes full screen.
2. Slides:
   - the title slide with the whole route
   - **Leaving home**: Brisbane, the departure date and the first drive
   - **one slide per stop** from Moree to Kununurra (stops 1–48). The map flies to the stop, then our white D-Max towing
     the caravan drives the leg in from the previous stop, drawing the route behind it. The panel shows the same details
     as tapping that stop's number.
     - When Lauren's parents are with us at both ends of a leg (from Echuca to Kununurra, going by the `joining` column),
       their white MU-X and caravan follow ours in single file.
   - **a slide for each day trip**, straight after its base and before the next overnight stop. That covers Rottnest
     after Perth, the Gibb River Road after Derby, Wolfe Creek after Halls Creek, and El Questro, Emma Gorge and Lake
     Argyle after Kununurra.
     - The caravans stay parked at camp. Only the cars that are going drive out, on a dotted green line, pause at each
       place, and drive back. Rottnest uses a ferry, shown as a dashed blue line.
     - After the last day trip from a base, the caravans are hitched up again.
     - Buttons on the slide: **▶ Play day trip**, **↻ Replay**, and **⏭ Skip day trips**, which jumps to the next
       overnight stop.
   - **NT & home** as one slide covering the run home from Timber Creek to Brisbane, with our D-Max and van driving the
     whole way
   - a trip-in-numbers slide
3. Next slide: **→**, **↓**, **Page Down**, **Space** or a presentation clicker. Back: **←**, **↑** or **Page Up**.
   **Home** and **End** jump to the first and last slides. On a phone or tablet, swipe left or right. You can also use the
   on-screen ‹ › buttons.
4. Exit with **Esc** or the **✕ Exit** button (top right).

If your device is set to reduce motion, the map jumps instead of flying, the route appears without animation, and the
vehicles are shown parked at each stop. Day trips are drawn in full and wait for **▶ Play day trip**.

## 6. Good to know

- **Map:** online, the map shows OpenStreetMap's standard tiles (© OpenStreetMap contributors) for the area you're
  looking at. They are never downloaded in advance or saved for offline use, because OpenStreetMap's tile policy forbids
  that. Offline, the map falls back to a bundled outline of Australia's states from Natural Earth (public domain). That
  outline shows the coast and state borders, but no roads or towns besides your stops. The route lines join stops in order
  as straight lines. They are an overview, **not road directions**.
- **Drive times** are the supplied kilometres ÷ 80 km/h, rounded to the nearest half hour. They are driving time only,
  with no breaks, fuel or roadworks.
- **Dates and time zones:** stays use plain calendar dates. "Today" is your device's own date, so when you cross into WA
  or the NT your phone's date is what counts. Arrival day is night 1, and the departure day belongs to the next stop.
  After the last night (from 28 Sep 2027) the app shows "Trip complete".
- **Booking reminders** are our own planning notes, copied exactly from the Sheet. They are not confirmed booking opening
  times, so check the park or campground's own website.
  - `Now` is shown at the top of Bookings.
  - A reminder with an exact date and time zone (e.g. `5 Jan 2027 12pm AEST`) is kept as written in AEST. The card also shows
    the same moment in your device's local time, and the reminder is flagged "Date passed" once that moment has gone.
    AEST is Queensland time, 2 hours ahead of WA.
  - A month-only reminder (e.g. `Dec 2026`) is never marked overdue, because no exact day was given. It shows "This month" or
    "Month passed".
- **Status** is always written as text with a symbol (✓ Booked, ! To book, ~ Flexible), as well as colour. Must-sees have a ★.

---

## For maintainers

```bash
npm ci              # install
npm run dev         # local dev server at http://localhost:5173/family-trip-2027/
npm test            # unit tests: all 61 rows / 178 nights, dates, bookings, CSV parsing, last-good-data
npm run typecheck   # TypeScript check
npm run build       # production build in dist/
npm run preview     # serve dist/ at http://localhost:4173/family-trip-2027/
npm run routes      # refresh saved road routes for day trips (needs internet)
npm run check:browser  # with preview running: phone, TV, presentation, Sheet refresh, offline reload (needs Playwright)
```

- Vite + React + TypeScript, Leaflet for the map, PapaParse for CSV, vite-plugin-pwa (Workbox) for the service worker.
  Everything is static: there is no backend, no paid map and no API keys.
- The site path is `/family-trip-2027/`. It is set once as `BASE` in `vite.config.ts`, which also sets the manifest
  `start_url`/`scope` and the service-worker scope.
- The service worker saves the app, `trip-template.csv` and `data/australia-states.geojson`. It fetches `config.json`
  network-first, keeping a saved copy for offline. The last good trip data is kept in the browser's `localStorage`. There
  is intentionally no caching rule for OpenStreetMap tiles.
- The deploy workflow is `.github/workflows/deploy.yml`.
