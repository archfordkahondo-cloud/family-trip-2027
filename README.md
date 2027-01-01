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
| **Add a booking link** | Add two columns to the right of `work_days`, headed `booking_url` and `booking_name` (only needed once). Paste the caravan park's or booking site's web address (starting `https://`) into `booking_url`, and optionally its name into `booking_name`. A "Book ↗" button then shows on the stop card, the Bookings list and the presentation. A link in the Sheet replaces the built-in one (see "Booking links" below). |
| **Set a booking reminder** | Type it in `book_by`: `Now`, a month such as `Feb 2027`, a date such as `15 Feb 2027`, or a date and time with a zone such as `5 Jan 2027 12pm AEST`. |
| **Edit work days** | Type anything in `work_days`, e.g. `Tue–Thu`, `Mon, Wed`, `No work`, `Half day`. |
| **Tick off a must-see** | Set `visited` to `Y`. (`must_see` = `Y` makes a stop a must-see.) |
| **Add a day trip** | Day trips live in their own list, not in the Itinerary tab. See "Day trips" below. |
| **Add an estimate or who's joining** | Fill `cost_est_aud` (numbers only, e.g. `450`), `joining`, `highlights` or `notes`. Writing `Lauren's parents` in `joining` on two stops in a row makes their MU-X and van tow with ours on that leg in presentation mode. |

### Booking links

Four stops come with an official booking page built in, so they show a "Book ↗" button without any Sheet changes. Each page was opened and checked on 1 Jan 2027:

| Stop | Page | What the page says |
|---|---|---|
| Lucky Bay (Cape Le Grand NP) | WA Parks: Lucky Bay Campground, booked through Park Stay WA | Bookings essential, up to 180 days (about six months) before arrival, one campsite per booking |
| Cape Range NP | WA Parks: Cape Range National Park, which lists each bookable campground and links to Park Stay WA | — |
| Karijini (Dales campground) | WA Parks: Dales Campground, booked through Park Stay WA | Bookings essential, up to 180 days (about six months) before arrival, one campsite per booking |
| Wilpena Pound | wilpenapound.com.au, which now opens the Discovery Parks Wilpena Pound page | — |

Nothing else is filled in, because a page was only added once it could be opened and checked. Many stops have no single obvious park, and RAC Monkey Mia, Eighty Mile Beach and the Rottnest Island site didn't load for the check. For those, paste your chosen park's link into `booking_url`. The links say where to book, not that anything is booked or open for booking. The built-in list is in `src/lib/bookingLinks.ts`. A link only attaches when both the stop `id` and the place name still match.

### Day trips

Day trips are in [`public/day-trips.csv`](public/day-trips.csv), with one row per destination: `outing_id`,
`base_id` (the stop's `id`), `outing_title`, `date` (blank = to be decided), `lauren_parents` (`Y`, `N`, or blank to follow the
stop's `joining` column), `seq`, `destination`, `lat`, `lng`, `travel_mode` (`drive` or `ferry`), `notes` and, optionally,
`gallery_id` (the day trip's photo gallery; a tab without this column still works). Day trips add no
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

### Destination photos

Each main-trip stop from Moree to Kununurra, and each of the six planned day trips, has five researched destination photos.
Tap a stop to see its photo cover and **📷 5 photos**; in presentation mode the photos open on arrival.

- The photos and captions are in [`public/trip-photo-galleries.json`](public/trip-photo-galleries.json), with the image
  files in `public/trip-photos/`. They are kept separate from the Sheet, so nothing needs adding to the Itinerary tab.
- Photos are matched to stops by **place name + arrival date**. If you change a stop's name or arrival date in the Sheet, its
  photos stop showing and a data note says so (nothing wrong is shown). Update `match_existing_stop` in the JSON to match.
- The run home (Timber Creek to Brisbane) has no photos, on purpose.
- Credits for every photo are in the app (**📷 Photos → Photo credits**, or the link at the bottom of the page) and in
  [`docs/PHOTO_CREDITS.md`](docs/PHOTO_CREDITS.md). The captions and official visitor links are in
  [`docs/PHOTO_RESEARCH.csv`](docs/PHOTO_RESEARCH.csv). The activities are ideas, not bookings, and the photos are
  previews from different years. Recheck access and tours with the linked official sources before going.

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
**Photos offline:** photos are *not* saved automatically (all of them are about 40 MB). While you have signal, press
**📷 Photos** and download a region, or **Whole main trip**. It shows the size and progress, and has **↻ Retry** if any fail.
**🗑 Clear downloaded photos** frees the space again. Offline, a photo that wasn't downloaded shows its caption and a
**Skip this photo** button instead of the picture.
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
     - On arrival, the stop's **five photos** fill the screen, one at a time, with the place, dates, what it is and a
       short caption. Next/back moves through the photos, and next after photo 5 goes on to the next stop. Back from
       photo 1 returns to the map. Going backwards through the slides never replays an arrival or reopens photos.
       **📷 5 photos** on the slide opens them again.
     - Photo buttons: **▶ Autoplay** (about 6 seconds a photo) and **⏸ Pause**, **Hide captions** (or press **C**),
       **⏭ Skip photos** (on to the next slide), **✕ Back to map** (or **Esc**), and **ⓘ Photo credit**.
   - **a slide for each day trip**, straight after its base and before the next overnight stop. That covers Rottnest
     after Perth, the Gibb River Road after Derby, Wolfe Creek after Halls Creek, and El Questro, Emma Gorge and Lake
     Argyle after Kununurra.
     - The caravans stay parked at camp. Only the cars that are going drive out, on a dotted green line, pause at each
       place, and drive back. Rottnest uses a ferry, shown as a dashed blue line.
     - The cars wait at each place while its photos show, then drive back. The Gibb River Road trip shares its five
       photos between Windjana Gorge (1–3) and Tunnel Creek (4–5). For Rottnest, the photos show while the ferry is at
       the island; the cars and caravans stay on the mainland. **⏭ Skip photos** skips the rest of that day trip's photos.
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
vehicles are shown parked at each stop. Day trips are drawn in full and wait for **▶ Play day trip**. Photos change
without a fade.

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
python3 scripts/fetch-trip-photos.py      # download any photo in the manifest that's missing (needs internet, Pillow)
python3 scripts/update-photo-manifest.py  # then record the files' sizes and checksums in the manifest
npm run check:browser  # with preview running: phone, TV, presentation, Sheet refresh, offline reload (needs Playwright)
```

- Vite + React + TypeScript, Leaflet for the map, PapaParse for CSV, vite-plugin-pwa (Workbox) for the service worker.
  Everything is static: there is no backend, no paid map and no API keys.
- The site path is `/family-trip-2027/`. It is set once as `BASE` in `vite.config.ts`, which also sets the manifest
  `start_url`/`scope` and the service-worker scope.
- The service worker saves the app, `trip-template.csv` and `data/australia-states.geojson`. It fetches `config.json`
  network-first, keeping a saved copy for offline. The last good trip data is kept in the browser's `localStorage`. There
  is intentionally no caching rule for OpenStreetMap tiles.
- `trip-photo-galleries.json` is precached; the photos are not. They're saved only when someone downloads them, into the
  versioned `trip-photos-v1` cache (`src/lib/photoCache.ts`), which the service worker reads first for
  `/family-trip-2027/trip-photos/`. Viewing a photo never saves it. Photo URLs carry `?v=<checksum>` so a changed file
  is never served from an old copy.
- The deploy workflow is `.github/workflows/deploy.yml`.
