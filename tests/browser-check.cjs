/*
 * Browser checks against the production build served at /family-trip-2027/.
 * Needs Playwright with Chromium. Usage:
 *   npm run build && npx vite preview --port 4173 &
 *   node tests/browser-check.cjs [outDir]
 */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:4173/family-trip-2027/';
const OUT = process.argv[2] || 'test-results';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
// Detailed OSM tiles are not reachable from the test sandbox; block them so only the bundled outline is used.
const blockTiles = (ctx) => ctx.route(/tile\.openstreetmap\.org/, (r) => r.abort());
// Most checks use the bundled template, whatever Sheet the real config.json points to.
const useTemplate = (ctx) =>
  ctx.route('**/family-trip-2027/config.json', (r) => r.fulfill({ contentType: 'application/json', body: '{"sheetCsvUrl": ""}' }));

async function rowCountText(page) {
  return (await page.locator('.stop-list > p.muted').first().textContent()) || '';
}

async function swipe(page, selector, dx) {
  await page.evaluate(({ selector, dx }) => {
    const el = document.querySelector(selector);
    const mk = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 });
    el.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(200)], changedTouches: [mk(200)], bubbles: true }));
    el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [mk(200 + dx)], bubbles: true }));
  }, { selector, dx });
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  // ---------- 1. Phone layout, filters, selection, views ----------
  {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await blockTiles(ctx);
    await useTemplate(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`phone: ${e.message}`));
    await page.goto(BASE);
    await page.waitForSelector('.stop-row');
    check('phone: 61 rows listed', (await page.locator('.stop-row').count()) === 61, await rowCountText(page));
    check('phone: template banner shown', await page.locator('.banner-template').isVisible());
    check('phone: last fetched shown', /Last fetched: .*20\d\d/.test(await page.locator('.data-meta').textContent()));
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    check('phone: no horizontal overflow', width <= 390, `scrollWidth ${width}`);
    check('phone: 61 numbered markers', (await page.locator('.leaflet-marker-pane .pin').count()) === 61);
    check('phone: route line drawn', (await page.locator('.leaflet-overlay-pane path.leaflet-interactive, .leaflet-overlay-pane path').count()) >= 1);
    await page.waitForFunction(() => document.querySelectorAll('.leaflet-outline-pane path').length >= 7, null, { timeout: 5000 }).catch(() => {});
    check('phone: bundled Australia outline drawn', (await page.locator('.leaflet-outline-pane path').count()) >= 7);
    await shot(page, '01-phone-main');

    await page.selectOption('.filters select >> nth=0', 'To book');
    check('filter: To book = 17', (await page.locator('.stop-row').count()) === 17);
    await page.selectOption('.filters select >> nth=0', 'all');
    await page.check('.filters input[type=checkbox]');
    check('filter: must-see = 8', (await page.locator('.stop-row').count()) === 8);
    await page.uncheck('.filters input[type=checkbox]');
    await page.selectOption('.filters select >> nth=1', 'Kimberley');
    check('filter: Kimberley region = 5', (await page.locator('.stop-row').count()) === 5);
    await page.click('text=Clear filters');
    check('filter: cleared = 61', (await page.locator('.stop-row').count()) === 61);

    await page.click('.stop-row[data-id="lucky-bay"]');
    await page.waitForSelector('.stop-card');
    const card = await page.locator('.stop-card').textContent();
    check('list select: card opens with details', card.includes('Lucky Bay') && card.includes('No work') && card.includes('Booked') && card.includes('3 nights'));
    check('list select: marker highlighted', (await page.locator('.pin-selected').count()) === 1);
    await shot(page, '02-phone-card');
    await page.click('.stop-card .icon-btn');
    check('card closes', (await page.locator('.stop-card').count()) === 0);
    await page.click('.stop-row[data-id="kununurra"]');
    await page.waitForSelector('.stop-card .daytrips');
    const kTrips = await page.locator('.stop-card .daytrips li').allTextContents();
    check('stop card: Kununurra lists three separate outings', kTrips.length === 3 && kTrips[0].includes('El Questro') && kTrips[1].includes('Emma Gorge') && kTrips[2].includes('Lake Argyle'), JSON.stringify(kTrips.map((t) => t.slice(0, 40))));
    check('stop card: road distance shown only from the saved route', kTrips.every((t) => /About \d+ km return by road \(OpenStreetMap route\)/.test(t)));
    await page.locator('.stop-card').screenshot({ path: path.join(OUT, '02b-phone-card-kununurra.png') }).catch(() => {});
    await page.click('.stop-card .icon-btn');
    await page.click('.stop-row[data-id="lucky-bay"]');
    check('stop card: no day-trip list where there are none', (await page.locator('.stop-card .daytrips').count()) === 0);
    await page.click('.stop-card .icon-btn');

    // Map marker -> card
    await page.click('.map-fit');
    await page.waitForTimeout(600);
    await page.locator('.leaflet-marker-icon[title^="Stop 30:"]').click({ force: true });
    await page.waitForSelector('.stop-card');
    check('map select: marker opens card', (await page.locator('.stop-card h2').textContent()).includes('Perth'));
    const perthTrips = (await page.locator('.stop-card .daytrips').textContent().catch(() => '')) || '';
    check('stop card: Perth lists the Rottnest ferry day trip, date to be decided', perthTrips.includes('Day trips from here') && perthTrips.includes('Rottnest Island') &&
      /by ferry/.test(perthTrips) && perthTrips.includes('Date to be decided') && /terminal to be decided/i.test(perthTrips), perthTrips.slice(0, 200));
    await page.click('.stop-card .icon-btn');

    await page.click('.tab:has-text("Today")');
    const today = await page.locator('.today-view').textContent();
    check('today: countdown before departure', /days? until we leave/.test(today) && today.includes('Sat 3 April 2027'), today.slice(0, 120));
    await shot(page, '03-phone-today');

    await page.click('.tab:has-text("Bookings")');
    const bk = await page.locator('.bookings-view').textContent();
    check('bookings: Now group first', bk.indexOf('Book now') < bk.indexOf('Reminders with a date'));
    check('bookings: AEST reminder verbatim', bk.includes('5 Jan 2027 12pm AEST') && bk.includes('31 Jan 2027 2am AEST'));
    check('bookings: month-only kept verbatim', bk.includes('Dec 2026'));
    check('bookings: Lucky Bay in Booked list', /Booked \(1\)[\s\S]*Lucky Bay/.test(bk));
    await shot(page, '04-phone-bookings');

    await page.click('.tab:has-text("Stats")');
    const stt = await page.locator('.stats-view').textContent();
    check('stats: 178 nights, 60 stops + home', stt.includes('178') && stt.includes('overnight stops + home') && stt.includes('60'));
    check('stats: nights per state', /WA110 nights/.test(stt.replace(/\s+/g, '')) || stt.includes('110 nights'));
    await shot(page, '05-phone-stats');

    // Presentation on phone
    await page.click('text=▶ Present');
    await page.waitForSelector('.presentation');
    check('present (phone): opens on title slide', (await page.locator('.pres-count').textContent()).trim() === '1 / 58');
    await page.waitForTimeout(800);
    await shot(page, '06-phone-present-title');
    await swipe(page, '.presentation', -150);
    await page.waitForTimeout(300);
    check('present (phone): swipe left = next (leaving home)', (await page.locator('.pres-count').textContent()).trim() === '2 / 58' && (await page.locator('.pres-depart h2').textContent()).includes('Leaving home'));
    await swipe(page, '.presentation', 150);
    await page.waitForTimeout(300);
    check('present (phone): swipe right = previous', (await page.locator('.pres-count').textContent()).trim() === '1 / 58');
    await page.click('.pres-btn[aria-label="Next slide"]');
    await page.waitForTimeout(400);
    await shot(page, '06b-phone-present-depart');
    await page.click('.pres-btn[aria-label="Next slide"]');
    await page.waitForTimeout(2500);
    check('present (phone): stop slide shows card details', /Moree/.test(await page.locator('.pres-stop h2').textContent()) && (await page.locator('.pres-stop .facts').textContent()).includes('470 km'));
    await shot(page, '07-phone-present-stop');
    await page.click('.pres-exit');
    check('present (phone): exit button closes', (await page.locator('.presentation').count()) === 0);
    await ctx.close();
  }

  // ---------- 2. TV / laptop presentation ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block' });
    await blockTiles(ctx);
    await useTemplate(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`tv: ${e.message}`));
    await page.goto(BASE);
    await page.waitForSelector('.stop-row');
    await page.waitForTimeout(500);
    await shot(page, '10-tv-main');
    await page.click('.stop-row[data-id="cape-range-np"]');
    await page.waitForTimeout(1000);
    await shot(page, '11-tv-card');
    await page.click('text=▶ Present');
    await page.waitForSelector('.presentation');
    await page.waitForTimeout(3000);
    await shot(page, '12-tv-title');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(2200);
    check('present (tv): slide 2 is leaving home', (await page.locator('.pres-depart').textContent()).includes('Leaving home') &&
      (await page.locator('.pres-depart').textContent()).includes('Moree'));
    check('present (tv): home marker highlighted on departure', (await page.locator('.presentation .pin-home.pin-selected').count()) === 1);
    await shot(page, '12b-tv-depart');
    const seen = [];
    for (let k = 0; k < 54; k++) {
      await page.keyboard.press(k % 3 === 0 ? 'ArrowRight' : k % 3 === 1 ? 'PageDown' : ' ');
      await page.waitForTimeout(60);
      const [st0, tr0] = await page.evaluate(() => ['.pres-stop h2', '.pres-outing h2'].map((q) => document.querySelector(q)?.textContent || ''));
      const st = st0.replace(/[★\s]+$/, '').trim();
      const tr = tr0.trim();
      seen.push(st || (tr ? `trip: ${tr.replace(/^\S+\s/, '')}` : ''));
    }
    const stopsSeen = seen.filter((x) => /^\d/.test(x));
    check('present (tv): one slide per stop for stops 1–48', stopsSeen.length === 48 && stopsSeen[0].startsWith('1 Moree') && stopsSeen[21].startsWith('22 Lucky Bay') && stopsSeen[47].startsWith('48 Kununurra'), `${stopsSeen.length}: ${stopsSeen[0]} … ${stopsSeen[47]}`);
    const at = (p) => seen.findIndex((x) => x.startsWith(p));
    check('present (tv): day trips follow their base, before the next stop', seen[at('30 Perth') + 1] === 'trip: Rottnest Island' && seen[at('31 Cervantes') - 1] === 'trip: Rottnest Island' &&
      seen[at('45 Derby') + 1] === 'trip: Gibb River Road: Windjana Gorge & Tunnel Creek' && seen[at('47 Halls Creek') + 1] === 'trip: Wolfe Creek Crater' &&
      seen.slice(at('48 Kununurra') + 1, at('48 Kununurra') + 4).join('|') === 'trip: El Questro|trip: Emma Gorge|trip: Lake Argyle', seen.slice(44).join(' | '));
    // Back to Kununurra (slide 53) for its card facts.
    for (let k = 0; k < 3; k++) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(2500);
    await shot(page, '13-tv-stop-kununurra');
    check('present (tv): stop slide has card facts', (await page.locator('.pres-stop .facts').textContent()).includes('Dec 2026') && (await page.locator('.pres-stop').textContent()).includes('Broome & Kimberley · 5 of 5'));
    check('present (tv): base slide says day trips come next', (await page.locator('.pres-stop').textContent()).includes('Day trips from here, next: El Questro · Emma Gorge · Lake Argyle'));
    check('present (tv): current stop highlighted on map', (await page.locator('.presentation .pin-selected').count()) === 1);
    // Back to Lucky Bay (slide 24) to check the card details there.
    for (let k = 0; k < 29; k++) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(2600);
    check('present (tv): Lucky Bay slide shows No work and Booked', /No work/.test(await page.locator('.pres-stop').textContent()) && /Booked/.test(await page.locator('.pres-stop').textContent()));
    await shot(page, '13b-tv-stop-luckybay');
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(2800);
    check('present (tv): NT & home kept as one combined slide', (await page.locator('.pres-group h2').textContent()) === 'NT & home' && (await page.locator('.pres-stops li').count()) === 13);
    await shot(page, '13c-tv-region-nt');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(400);
    check('present (tv): final stats slide', (await page.locator('.pres-stats h2').textContent()) === 'The trip in numbers');
    await page.waitForTimeout(2500);
    await shot(page, '14-tv-stats');
    await page.keyboard.press('PageUp');
    check('present (tv): PageUp goes back', (await page.locator('.pres-count').textContent()).trim() === '57 / 58');
    await page.keyboard.press('Home');
    check('present (tv): Home key to title', (await page.locator('.pres-count').textContent()).trim() === '1 / 58');
    check('present (tv): map attribution visible', await page.locator('.presentation .leaflet-control-attribution').isVisible());
    await page.keyboard.press('Escape');
    check('present (tv): Escape exits', (await page.locator('.presentation').count()) === 0);
    await ctx.close();
  }


  // ---------- 2b. Vehicles: D-Max + van, convoy with the MU-X, cars-only day trips ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, serviceWorkers: 'block' });
    await blockTiles(ctx);
    await useTemplate(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`vehicles: ${e.message}`));
    await page.goto(BASE);
    await page.waitForSelector('.stop-row');
    await page.click('text=▶ Present');
    await page.waitForSelector('.presentation');
    const goTo = async (n) => {
      await page.keyboard.press('Home');
      for (let k = 1; k < n; k++) await page.keyboard.press('ArrowRight');
    };
    const rigs = () => page.locator('.presentation .rig svg').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    const rigX = () => page.locator('.presentation .rig').first().evaluate((e) => e.getBoundingClientRect().x);

    await goTo(2);
    await page.waitForTimeout(2600);
    let r = await rigs();
    check('vehicles: leaving home shows our D-Max towing the van', r.length === 1 && /D-Max towing/.test(r[0]), JSON.stringify(r));
    check('vehicles: depart panel says D-Max and van', (await page.locator('.pres-depart .pres-convoy').textContent()).includes('D-Max'));

    await goTo(4); // stop 2 Narrabri: solo leg
    await page.waitForTimeout(2000);
    r = await rigs();
    check('vehicles: solo leg shows one rig', r.length === 1 && /D-Max towing/.test(r[0]), JSON.stringify(r));
    const x1 = await rigX();
    await page.waitForTimeout(900);
    const x2 = await rigX();
    check('vehicles: rig moves along the leg', Math.abs(x2 - x1) > 3, `${x1} → ${x2}`);

    await goTo(8); // stop 6 Swan Hill: towing together
    await page.waitForTimeout(2300);
    r = await rigs();
    check('vehicles: convoy leg shows D-Max and MU-X, both towing', r.length === 2 && r.some((x) => /D-Max towing/.test(x)) && r.some((x) => /MU-X towing/.test(x)), JSON.stringify(r));
    check('vehicles: convoy panel mentions the MU-X following', (await page.locator('.pres-stop .pres-convoy').first().textContent()).includes('MU-X'));
    await shot(page, '12c-tv-convoy-swanhill');
    // Melrose (slide 13), a long convoy leg: the two rigs stay close while driving, then both pull up at the stop.
    await goTo(13);
    let maxGap = 0;
    for (let t = 0; t < 22; t++) {
      await page.waitForTimeout(120);
      const bx = await page.locator('.presentation .rig').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((b) => [b.left, b.right, b.top, b.bottom]));
      if (bx.length !== 2) continue;
      const [a, c] = bx;
      maxGap = Math.max(maxGap, Math.hypot(Math.max(0, Math.max(a[0], c[0]) - Math.min(a[1], c[1])), Math.max(0, Math.max(a[2], c[2]) - Math.min(a[3], c[3]))));
    }
    check('convoy: no big space between the rigs while driving', maxGap <= 20, `largest gap ${Math.round(maxGap)} px`);
    await page.waitForTimeout(2500);
    const pin = await page.locator('.presentation .pin-wrap:has(.pin-selected)').first().evaluate((e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    const arrived = await page.locator('.presentation .rig').evaluateAll((els) => els.map((e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }));
    check('convoy: both rigs arrive at the stop', arrived.length === 2 && arrived.every(([x, y]) => Math.abs(x - pin[0]) < 6 && Math.abs(y - pin[1]) < 70), JSON.stringify({ pin, arrived }));

    const state = () => page.locator('.pres-outing-state').textContent();
    const waitDone = () => page.waitForFunction(() => /Back at camp/.test(document.querySelector('.pres-outing-state')?.textContent || ''), null, { timeout: 25000 }).then(() => true).catch(() => false);
    const pinXY = (n) => page.locator(`.presentation .pin-wrap:has(.pin-selected)`).first().evaluate((e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    const rigBoxes = () => page.locator('.presentation .rig').evaluateAll((els) => els.map((e) => { const b = e.getBoundingClientRect(); return { label: e.querySelector('svg').getAttribute('aria-label'), x: b.x + b.width / 2, y: b.y + b.height }; }));

    // Cars-only return outing from Derby (slide 49).
    await goTo(48);
    await page.waitForTimeout(1500);
    check('outing: Derby base slide comes first', /45\s*Derby/.test(await page.locator('.pres-stop h2').textContent()));
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.pres-outing-state')?.textContent === 'Playing…', null, { timeout: 6000 }).catch(() => {});
    check('outing: Derby day trip slide autoplays', (await state()) === 'Playing…', await state());
    check('outing: Play is disabled while playing, Replay available', await page.locator('button:has-text("Play day trip")').isDisabled() && await page.locator('button:has-text("Replay")').isEnabled());
    const base = await pinXY();
    const samples = [];
    for (let k = 0; k < 14; k++) {
      await page.waitForTimeout(500);
      samples.push(await rigBoxes());
    }
    const moving = samples.map((r) => r.filter((x) => !/Caravan/.test(x.label)));
    const allLabels = [...new Set(samples.flat().map((x) => x.label))];
    check('outing: caravans stay parked at camp, never towed', samples.every((r) => r.filter((x) => x.label === 'Caravan, parked').length === 2) && !allLabels.some((l) => /towing/.test(l)), JSON.stringify(allLabels));
    check('outing: both cars go, MU-X following the D-Max', allLabels.includes('Our white D-Max') && allLabels.includes('Lauren’s parents’ white MU-X'));
    const far = Math.max(...moving.map((r) => Math.max(...r.map((x) => Math.hypot(x.x - base[0], x.y - base[1])))));
    check('outing: cars drive out away from base', far > 150, `max ${Math.round(far)} px from base`);
    await shot(page, '12d-tv-daytrip-derby');
    const done1 = await waitDone();
    check('outing: Derby trip finishes back at camp', done1, await state());
    const end = await rigBoxes();
    check('outing: last outing at a base hitches the caravans up again', end.length === 2 && end.every((x) => /towing/.test(x.label)) && end.every((x) => Math.hypot(x.x - base[0], x.y - base[1]) < 140), JSON.stringify(end));
    check('outing: road-routed day-trip line drawn, separate style from towing', (await page.locator('.presentation path.outing-drive.outing-road').count()) === 3 && (await page.locator('.presentation path.outing-drive').first().getAttribute('stroke-dasharray')) === '1 7');
    check('outing: destination flags', (await page.locator('.presentation .trip-flag').allTextContents()).join('|').includes('Windjana Gorge'));
    check('outing: panel shows km from the saved road route only', /About \d+ km return by road \(OpenStreetMap route\)/.test(await page.locator('.pres-outing').textContent()));
    await shot(page, '12d2-tv-daytrip-derby-done');
    await page.click('button:has-text("Replay")');
    await page.waitForTimeout(300);
    check('outing: Replay restarts the day trip', (await state()) === 'Playing…' && (await page.locator('.presentation .rig svg[aria-label="Caravan, parked"]').count()) === 2);

    // Ferry exception: Rottnest from Perth (slide 33).
    await goTo(33);
    await page.waitForFunction(() => [...document.querySelectorAll('.presentation .rig svg')].some((e) => e.getAttribute('aria-label') === 'Passenger ferry'), null, { timeout: 8000 }).catch(() => {});
    let fl = await rigBoxes();
    check('ferry: a ferry crosses to Rottnest', fl.some((x) => x.label === 'Passenger ferry'), JSON.stringify(fl.map((x) => x.label)));
    const pbase = await pinXY();
    check('ferry: cars stay parked at camp, nobody drives across the water', fl.filter((x) => /D-Max|MU-X/.test(x.label)).every((x) => Math.hypot(x.x - pbase[0], x.y - pbase[1]) < 140) && !fl.some((x) => /towing/.test(x.label)));
    await shot(page, '12f-tv-ferry-rottnest');
    await waitDone();
    check('ferry: ferry line dashed blue, no drive line', (await page.locator('.presentation path.outing-ferry').count()) === 2 && (await page.locator('.presentation path.outing-drive').count()) === 0);
    const ptxt = await page.locator('.pres-outing').textContent();
    check('ferry: panel says terminal to be decided and illustrative, no km', /terminal to be decided/i.test(ptxt) && /Ferry line is illustrative/.test(ptxt) && !/\d+ km/.test(ptxt), ptxt.slice(0, 300));
    check('ferry: date to be decided, during the stay window', ptxt.includes('Date to be decided') && ptxt.includes('22 Jun') && ptxt.includes('3 Jul'));

    // Skip from the first Kununurra outing (54) goes to the next overnight slide (57 NT & home).
    await goTo(54);
    await page.waitForTimeout(400);
    await page.click('button:has-text("Skip day trips")');
    await page.waitForTimeout(300);
    check('outing: Skip day trips jumps to the next overnight stop', (await page.locator('.pres-count').textContent()).trim() === '57 / 58' && (await page.locator('.pres-group h2').textContent()) === 'NT & home');

    await goTo(53); // Kununurra: Lauren's parents still towing with us
    await page.waitForTimeout(6000);
    r = await rigs();
    check('vehicles: Kununurra leg ends with both rigs', r.length === 2, JSON.stringify(r));
    await goTo(57); // NT & home: solo
    await page.waitForTimeout(3000);
    r = await rigs();
    check('vehicles: run home is just us', r.length === 1 && /D-Max towing/.test(r[0]), JSON.stringify(r));
    await shot(page, '12e-tv-nt-home');
    await ctx.close();
  }

  // ---------- 2c. An outing without Lauren's parents (lauren_parents = N) ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, serviceWorkers: 'block' });
    await blockTiles(ctx);
    await useTemplate(ctx);
    const csv = fs.readFileSync(path.join(__dirname, '..', 'public', 'day-trips.csv'), 'utf8')
      .replace('kununurra-lake-argyle,kununurra,Lake Argyle,,,', 'kununurra-lake-argyle,kununurra,Lake Argyle,,N,');
    await ctx.route('**/family-trip-2027/day-trips.csv', (r) => r.fulfill({ contentType: 'text/csv', body: csv }));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`no-parents: ${e.message}`));
    await page.goto(BASE);
    await page.waitForSelector('.stop-row');
    await page.click('text=▶ Present');
    await page.keyboard.press('End');
    for (let k = 0; k < 2; k++) await page.keyboard.press('ArrowLeft'); // 56: Lake Argyle
    await page.waitForFunction(() => document.querySelector('.pres-outing-state')?.textContent === 'Playing…', null, { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const labels = await page.locator('.presentation .rig svg').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    const txt = await page.locator('.pres-outing').textContent();
    check('no parents: only our D-Max goes on the Lake Argyle outing', labels.filter((l) => l === 'Our white D-Max').length === 1 && labels.filter((l) => /MU-X/.test(l)).length === 1 && labels.filter((l) => l === 'Caravan, parked').length === 2, JSON.stringify(labels));
    check('no parents: panel says D-Max only, Lauren’s parents stay at camp', txt.includes('Our D-Max only') && txt.includes('Lauren’s parents stay at camp'), txt.slice(0, 200));
    await shot(page, '12g-tv-daytrip-no-parents');
    const mux = await page.locator('.presentation .rig:has(svg[aria-label="Lauren’s parents’ white MU-X"])').first().boundingBox();
    await page.waitForTimeout(1500);
    const mux2 = await page.locator('.presentation .rig:has(svg[aria-label="Lauren’s parents’ white MU-X"])').first().boundingBox();
    check('no parents: the MU-X stays parked at camp', mux && mux2 && Math.abs(mux.x - mux2.x) < 1 && Math.abs(mux.y - mux2.y) < 1);
    await ctx.close();
  }

  // ---------- 3. Reduced motion ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await blockTiles(ctx);
    await useTemplate(ctx);
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('.stop-row');
    await page.click('text=▶ Present');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(150);
    const pts = await page.evaluate(() => {
      const p = [...document.querySelectorAll('.presentation .leaflet-overlay-pane path')].map((x) => x.getAttribute('d') || '');
      return p.map((d) => (d.match(/L/g) || []).length);
    });
    check('reduced motion: route to the stop drawn immediately', pts.some((n) => n >= 2), JSON.stringify(pts));
    check('reduced motion: rig parked at the stop', (await page.locator('.presentation .rig').count()) === 1);
    for (let k = 0; k < 45; k++) await page.keyboard.press('ArrowRight'); // slide 49: Derby day trip
    await page.waitForTimeout(400);
    check('reduced motion: day trip waits, drawn in full, with Play enabled', (await page.locator('.pres-outing-state').textContent()) === '' &&
      await page.locator('button:has-text("Play day trip")').isEnabled() && (await page.locator('.presentation path.outing-drive').count()) === 3);
    await page.click('button:has-text("Play day trip")');
    await page.waitForTimeout(200);
    check('reduced motion: Play day trip starts it on request', (await page.locator('.pres-outing-state').textContent()) === 'Playing…');
    await ctx.close();
  }

  // ---------- 4. Google Sheet refresh and last-good-data recovery ----------
  {
    const SHEET = 'https://sheet.example.test/pub?output=csv';
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
    await blockTiles(ctx);
    let mode = 'good';
    const template = fs.readFileSync(path.join(__dirname, '..', 'public', 'trip-template.csv'), 'utf8');
    const edited = template.replace('albany,25,South-west WA,WA,Albany,2027-06-02,2027-06-07,5,300,4,-35.023,117.881,stay,To book', 'albany,25,South-west WA,WA,Albany,2027-06-02,2027-06-07,5,300,4,-35.023,117.881,stay,Booked');
    await ctx.route('**/family-trip-2027/config.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ sheetCsvUrl: SHEET }) }));
    await ctx.route(SHEET, (r) => {
      if (mode === 'good') return r.fulfill({ contentType: 'text/csv', body: edited, headers: { 'access-control-allow-origin': '*' } });
      if (mode === 'html') return r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><html><body>Sign in - Google Accounts</body></html>', headers: { 'access-control-allow-origin': '*' } });
      return r.abort('internetdisconnected');
    });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('.stop-row');
    await page.waitForFunction(() => document.querySelector('.data-meta')?.textContent?.includes('Google Sheet'));
    check('sheet: data loaded from configured CSV', (await page.locator('.stop-row[data-id="albany"] .badge').textContent()).includes('Booked'));
    check('sheet: template banner gone', (await page.locator('.banner-template').count()) === 0);
    const fetched1 = await page.locator('.data-meta time').getAttribute('datetime');

    mode = 'html';
    await page.waitForTimeout(1100);
    await page.click('text=↻ Refresh');
    await page.waitForSelector('.banner-error');
    check('sheet: HTML response rejected with message', (await page.locator('.banner-error').textContent()).includes('web page instead of CSV'));
    check('sheet: last good data kept after bad response', (await page.locator('.stop-row').count()) === 61 &&
      (await page.locator('.stop-row[data-id="albany"] .badge').textContent()).includes('Booked'));
    check('sheet: last fetched unchanged after failure', (await page.locator('.data-meta time').getAttribute('datetime')) === fetched1);
    await shot(page, '20-sheet-bad-response');

    mode = 'down';
    await page.click('text=↻ Refresh');
    await page.waitForSelector('.banner-offline');
    check('sheet: network failure shows offline banner with saved time', /Offline — showing saved data.*saved/.test(await page.locator('.banner-offline').textContent()));
    await page.reload();
    await page.waitForSelector('.stop-row');
    await page.waitForSelector('.banner-offline');
    check('sheet: reload with Sheet unreachable shows saved data', (await page.locator('.stop-row').count()) === 61);

    mode = 'good';
    await page.click('text=↻ Refresh');
    await page.waitForFunction(() => !document.querySelector('.banner-offline') && !document.querySelector('.banner-error'));
    check('sheet: recovers on next good refresh', true);
    await ctx.close();
  }

  // ---------- 5. Service worker + full offline reload ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await blockTiles(ctx);
    await useTemplate(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`offline: ${e.message}`));
    await page.goto(BASE);
    await page.waitForSelector('.stop-row');
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return { scope: reg.scope, script: reg.active && reg.active.scriptURL };
    });
    check('sw: registered with /family-trip-2027/ scope', sw.scope === BASE && sw.script === `${BASE}sw.js`, JSON.stringify(sw));
    // Second load so the page is controlled and config.json lands in the runtime cache.
    await page.reload();
    await page.waitForSelector('.stop-row');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.waitForTimeout(1000);
    const cacheInfo = await page.evaluate(async () => {
      const names = await caches.keys();
      const urls = [];
      for (const n of names) for (const r of await (await caches.open(n)).keys()) urls.push(r.url);
      return { names, urls };
    });
    check('sw: precache includes app, template, outline', ['index.html', 'trip-template.csv', 'data/australia-states.geojson'].every((u) => cacheInfo.urls.some((x) => x.includes(u))));
    check('sw: day trips and their road routes saved for offline', ['day-trips.csv', 'data/day-trip-routes.json'].every((u) => cacheInfo.urls.some((x) => x.includes(u))));
    check('saved day trips present before going offline', await page.evaluate(() => !!localStorage.getItem('family-trip-2027:last-good-day-trips:v1')));
    check('sw: config.json cached for offline', cacheInfo.urls.some((u) => u.endsWith('/config.json')));
    check('sw: no OSM tiles cached', !cacheInfo.urls.some((u) => u.includes('openstreetmap')));
    check('saved data present before going offline', await page.evaluate(() => !!localStorage.getItem('family-trip-2027:last-good-data:v1')));

    await ctx.setOffline(true);
    const external = [];
    page.on('request', (r) => { if (!r.url().startsWith('http://localhost')) external.push(r.url()); });
    await page.reload();
    await page.waitForSelector('.stop-row', { timeout: 15000 });
    check('offline reload: app shell loads', true);
    check('offline reload: 61 stops listed', (await page.locator('.stop-row').count()) === 61);
    check('offline reload: banner shows saved timestamp', /Offline — showing saved data.*saved .*20\d\d/.test(await page.locator('.banner-offline').textContent()));
    await page.waitForFunction(() => document.querySelectorAll('.leaflet-outline-pane path').length >= 7, null, { timeout: 8000 }).catch(() => {});
    check('offline reload: Australia outline drawn from bundle', (await page.locator('.leaflet-outline-pane path').count()) >= 7);
    check('offline reload: 61 markers', (await page.locator('.leaflet-marker-pane .pin').count()) === 61);
    const routeD = await page.evaluate(() => [...document.querySelectorAll('.map .leaflet-overlay-pane path')].map((p) => (p.getAttribute('d') || '').length));
    check('offline reload: route line drawn', routeD.some((n) => n > 100), JSON.stringify(routeD));
    check('offline reload: no detailed tiles requested', !external.some((u) => u.includes('openstreetmap')), `${external.length} external requests`);
    check('offline reload: offline map note shown', await page.locator('.map-offline-note').isVisible());
    await page.click('.stop-row[data-id="karijini-dales"]');
    await page.waitForSelector('.stop-card');
    check('offline: stop card works', (await page.locator('.stop-card').textContent()).includes('31 Jan 2027 2am AEST'));
    await shot(page, '30-offline-reload');
    await page.click('.stop-card .icon-btn');
    await page.click('text=▶ Present');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(2500);
    check('offline: presentation works', (await page.locator('.pres-depart h2').textContent()).includes('Leaving home'));
    await shot(page, '31-offline-presentation');
    for (let k = 0; k < 47; k++) await page.keyboard.press('ArrowRight'); // slide 49: Derby day trip
    await page.waitForFunction(() => /Back at camp/.test(document.querySelector('.pres-outing-state')?.textContent || ''), null, { timeout: 25000 }).catch(() => {});
    check('offline: day trip plays back on saved road routes', (await page.locator('.presentation path.outing-drive.outing-road').count()) === 3 && /Back at camp/.test(await page.locator('.pres-outing-state').textContent()));
    await shot(page, '32-offline-daytrip');
    await page.keyboard.press('Escape');

    // A brand-new tab, still offline, also opens from the cache.
    const p2 = await ctx.newPage();
    await p2.goto(BASE);
    await p2.waitForSelector('.stop-row', { timeout: 15000 });
    check('offline: new tab opens from cache', (await p2.locator('.stop-row').count()) === 61);
    await ctx.close();
  }

  await browser.close();
  check('no uncaught page errors', errors.length === 0, errors.join(' | '));
  const failed = results.filter((r) => !r.ok);
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
