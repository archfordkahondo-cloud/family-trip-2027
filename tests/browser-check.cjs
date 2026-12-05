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

    // Map marker -> card
    await page.click('.map-fit');
    await page.waitForTimeout(600);
    await page.locator('.leaflet-marker-icon[title^="Stop 30:"]').click({ force: true });
    await page.waitForSelector('.stop-card');
    check('map select: marker opens card', (await page.locator('.stop-card h2').textContent()).includes('Perth'));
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
    check('present (phone): opens on title slide', (await page.locator('.pres-count').textContent()).trim() === '1 / 52');
    await page.waitForTimeout(800);
    await shot(page, '06-phone-present-title');
    await swipe(page, '.presentation', -150);
    await page.waitForTimeout(300);
    check('present (phone): swipe left = next (leaving home)', (await page.locator('.pres-count').textContent()).trim() === '2 / 52' && (await page.locator('.pres-depart h2').textContent()).includes('Leaving home'));
    await swipe(page, '.presentation', 150);
    await page.waitForTimeout(300);
    check('present (phone): swipe right = previous', (await page.locator('.pres-count').textContent()).trim() === '1 / 52');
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
    for (let k = 0; k < 48; k++) {
      await page.keyboard.press(k % 3 === 0 ? 'ArrowRight' : k % 3 === 1 ? 'PageDown' : ' ');
      await page.waitForTimeout(60);
      seen.push(((await page.locator('.pres-stop h2').textContent().catch(() => '')) || '').replace(/[★\s]+$/, '').trim());
    }
    check('present (tv): one slide per stop for stops 1–48', seen[0].startsWith('1 Moree') && seen[21].startsWith('22 Lucky Bay') && seen[47].startsWith('48 Kununurra') && seen.length === 48, `${seen[0]} … ${seen[47]}`);
    await page.waitForTimeout(2500);
    await shot(page, '13-tv-stop-kununurra');
    check('present (tv): stop slide has card facts', (await page.locator('.pres-stop .facts').textContent()).includes('Dec 2026') && (await page.locator('.pres-stop').textContent()).includes('Broome & Kimberley · 5 of 5'));
    check('present (tv): current stop highlighted on map', (await page.locator('.presentation .pin-selected').count()) === 1);
    // Back to Lucky Bay to check the card details there.
    for (let k = 0; k < 26; k++) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(2600);
    check('present (tv): Lucky Bay slide shows No work and Booked', /No work/.test(await page.locator('.pres-stop').textContent()) && /Booked/.test(await page.locator('.pres-stop').textContent()));
    await shot(page, '13b-tv-stop-luckybay');
    for (let k = 0; k < 27; k++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(2800);
    check('present (tv): NT & home kept as one combined slide', (await page.locator('.pres-group h2').textContent()) === 'NT & home' && (await page.locator('.pres-stops li').count()) === 13);
    await shot(page, '13c-tv-region-nt');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(400);
    check('present (tv): final stats slide', (await page.locator('.pres-stats h2').textContent()) === 'The trip in numbers');
    await page.waitForTimeout(2500);
    await shot(page, '14-tv-stats');
    await page.keyboard.press('PageUp');
    check('present (tv): PageUp goes back', (await page.locator('.pres-count').textContent()).trim() === '51 / 52');
    await page.keyboard.press('Home');
    check('present (tv): Home key to title', (await page.locator('.pres-count').textContent()).trim() === '1 / 52');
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

    await goTo(47); // stop 45 Derby: day trips
    await page.waitForFunction(() => [...document.querySelectorAll('.presentation .rig svg')].some((e) => e.getAttribute('aria-label') === 'Caravan, parked'), null, { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(1200);
    r = await rigs();
    const flags = await page.locator('.presentation .trip-flag').allTextContents();
    check('vehicles: Derby day-trip flags shown', flags.some((f) => f.includes('Windjana')) && flags.some((f) => f.includes('Tunnel Creek')), JSON.stringify(flags));
    check('vehicles: day trip shows the car without the van, van parked', r.includes('Our white D-Max') && r.includes('Caravan, parked') && !r.some((x) => /towing/.test(x)), JSON.stringify(r));
    check('vehicles: day-trip panel line', (await page.locator('.pres-stop').textContent()).includes('Day trips without the vans: Windjana Gorge, Tunnel Creek'));
    await shot(page, '12d-tv-daytrip-derby');
    await page.waitForTimeout(5000);
    r = await rigs();
    check('vehicles: after the day trip, both cars are hitched back up', r.length === 2 && r.every((x) => /towing/.test(x)), JSON.stringify(r));
    check('vehicles: day-trip line stays drawn', (await page.locator('.presentation path[stroke="#5f6d32"]').count()) >= 1);

    await goTo(50); // Kununurra: Lauren's parents still towing with us
    await page.waitForTimeout(6000);
    r = await rigs();
    check('vehicles: Kununurra leg ends with both rigs', r.length === 2, JSON.stringify(r));
    await goTo(51); // NT & home: solo
    await page.waitForTimeout(3000);
    r = await rigs();
    check('vehicles: run home is just us', r.length === 1 && /D-Max towing/.test(r[0]), JSON.stringify(r));
    await shot(page, '12e-tv-nt-home');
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
