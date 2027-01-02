import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookingsView } from './components/BookingsView';
import { MapView } from './components/MapView';
import { Presentation } from './components/Presentation';
import { StatsView } from './components/StatsView';
import { StopCard } from './components/StopCard';
import { DEFAULT_FILTERS, StopList, type Filters } from './components/StopList';
import { TodayView } from './components/TodayView';
import { formatTimestamp, todayDay } from './lib/dates';
import { DAY_TRIPS_KEY, loadTrip, readSaved, type LoadOutcome, type SavedData } from './lib/load';
import { linkOutings, parseOutingsCsv, type OutingView, type RouteFile } from './lib/outings';
import { parseTripCsv } from './lib/csv';
import { tripStats } from './lib/stats';
import { currentStopId, whereAreWe } from './lib/today';
import type { Stop } from './lib/types';
import { asManifest, bindPhotos, MANIFEST_PATH, type Gallery, type PhotoManifest } from './lib/photos';
import { dropOldPhotoCaches } from './lib/photoCache';
import { PhotoGallery } from './components/PhotoGallery';
import { PhotoCredits, PhotoDownloads } from './components/PhotoPanels';

type Tab = 'stops' | 'today' | 'bookings' | 'stats';
const FOCUS_REFRESH_MS = 5 * 60_000;

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

function useToday() {
  const [day, setDay] = useState(() => todayDay());
  useEffect(() => {
    const t = setInterval(() => setDay(todayDay()), 60_000);
    return () => clearInterval(t);
  }, []);
  return day;
}

interface DataState {
  data: SavedData | null;
  dayTrips: SavedData | null;
  dayTripsError: string | null;
  stops: Stop[];
  warnings: string[];
  error: string | null;
  networkError: boolean;
  loading: boolean;
}

function useTripData() {
  const [state, setState] = useState<DataState>(() => {
    const saved = readSaved(localStorage);
    const parsed = saved ? parseTripCsv(saved.csv) : null;
    return {
      data: saved,
      dayTrips: readSaved(localStorage, DAY_TRIPS_KEY),
      dayTripsError: null,
      stops: parsed?.stops ?? [],
      warnings: parsed?.warnings ?? [],
      error: null,
      networkError: false,
      loading: true,
    };
  });
  const lastAttempt = useRef(0);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    lastAttempt.current = Date.now();
    setState((s) => ({ ...s, loading: true }));
    let out: LoadOutcome;
    try {
      out = await loadTrip({ fetch: window.fetch.bind(window), storage: localStorage, baseUrl: import.meta.env.BASE_URL, now: () => new Date() });
    } catch (e) {
      out = { data: readSaved(localStorage), parsed: null, fresh: false, error: String(e), networkError: false, dayTrips: readSaved(localStorage, DAY_TRIPS_KEY) };
      out.parsed = out.data ? parseTripCsv(out.data.csv) : null;
    }
    inFlight.current = false;
    setState({
      data: out.data,
      dayTrips: out.dayTrips ?? null,
      dayTripsError: out.dayTripsError ?? null,
      stops: out.parsed?.stops ?? [],
      warnings: out.parsed?.warnings ?? [],
      error: out.error,
      networkError: out.networkError,
      loading: false,
    });
  }, []);

  useEffect(() => {
    refresh();
    const maybe = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - lastAttempt.current > FOCUS_REFRESH_MS) refresh();
    };
    const onOnline = () => {
      if (Date.now() - lastAttempt.current > 30_000) refresh();
    };
    document.addEventListener('visibilitychange', maybe);
    window.addEventListener('focus', maybe);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', maybe);
      window.removeEventListener('focus', maybe);
      window.removeEventListener('online', onOnline);
    };
  }, [refresh]);

  return { ...state, refresh };
}

/** Saved road routes for day trips (bundled, saved offline by the service worker). */
function useRoutes() {
  const [routes, setRoutes] = useState<RouteFile | null>(null);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/day-trip-routes.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setRoutes(j && typeof j === 'object' && j.routes ? (j as RouteFile) : null))
      .catch(() => setRoutes(null));
  }, []);
  return routes;
}

/** The researched photo manifest (saved offline with the app; the photos themselves are not). */
function usePhotoManifest() {
  const [m, setM] = useState<PhotoManifest | null>(null);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}${MANIFEST_PATH}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setM(asManifest(j)))
      .catch(() => setM(null));
    dropOldPhotoCaches().catch(() => {});
  }, []);
  return m;
}

export default function App() {
  const { data, dayTrips, dayTripsError, stops, warnings: tripWarnings, error, networkError, loading, refresh } = useTripData();
  const routeFile = useRoutes();
  const routes = useMemo(() => routeFile?.routes ?? {}, [routeFile]);
  const { outings, warnings } = useMemo(() => {
    const p = dayTrips ? parseOutingsCsv(dayTrips.csv) : null;
    const linked = linkOutings(p?.outings ?? [], stops);
    return {
      outings: linked.views,
      warnings: [
        ...tripWarnings,
        ...(p?.warnings ?? []),
        ...(stops.length ? linked.warnings : []),
        ...(dayTripsError ? [`Day trips couldn't be updated: ${dayTripsError}${dayTrips ? ' Showing the saved copy.' : ''}`] : []),
      ],
    };
  }, [dayTrips, dayTripsError, stops, tripWarnings]);
  const manifest = usePhotoManifest();
  const photos = useMemo(() => bindPhotos(manifest, stops, outings), [manifest, stops, outings]);
  const allWarnings = useMemo(() => [...warnings, ...(stops.length ? photos.warnings : [])], [warnings, photos, stops.length]);
  const [viewing, setViewing] = useState<{ g: Gallery; place: string; dates: string } | null>(null);
  const [photoPanel, setPhotoPanel] = useState<'downloads' | 'credits' | null>(null);
  const openGallery = useCallback((g: Gallery, place: string, dates: string) => setViewing({ g, place, dates }), []);
  const outingsFor = useCallback((id: string): OutingView[] => outings.filter((o) => o.base.id === id), [outings]);
  const online = useOnline();
  const today = useToday();
  const [tab, setTab] = useState<Tab>(() => window.location.pathname.endsWith('/bookings.html') ? 'bookings' : 'stops');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [presenting, setPresenting] = useState(false);

  const info = useMemo(() => whereAreWe(stops, today), [stops, today]);
  const currentId = currentStopId(info);
  const stats = useMemo(() => tripStats(stops), [stops]);
  const selected = stops.find((s) => s.id === selectedId) ?? null;

  const select = useCallback((id: string) => setSelectedId(id), []);
  const selectAndShow = useCallback((id: string) => {
    setSelectedId(id);
    setTab('stops');
  }, []);

  useEffect(() => {
    if (selectedId && !stops.some((s) => s.id === selectedId)) setSelectedId(null);
  }, [stops, selectedId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !presenting && !viewing && !photoPanel) setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presenting, viewing, photoPanel]);

  const offline = !online || networkError;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <h1>Family Trip 2027</h1>
          <span className="tagline">Our caravan lap of Australia</span>
        </div>
        <div className="top-actions">
          <button className="btn" onClick={() => {
            void refresh();
            // Ask for the latest application as well as the latest Sheet.
            // Offline or unsupported browsers still keep the saved itinerary.
            if (navigator.onLine && 'serviceWorker' in navigator) {
              void navigator.serviceWorker.getRegistration()
                .then(registration => registration?.update())
                .catch(() => undefined);
            }
          }} disabled={loading} aria-label="Refresh trip data">
            {loading ? 'Refreshing…' : '↻ Refresh'}
          </button>
          {manifest && (
            <button className="btn" onClick={() => setPhotoPanel('downloads')} aria-label="Photos: offline downloads and credits">
              📷<span className="btn-label"> Photos</span>
            </button>
          )}
          <button className="btn btn-primary" onClick={() => setPresenting(true)} disabled={!stops.length}>
            ▶ Present
          </button>
        </div>
      </header>

      <div className="status-strip" role="status" aria-live="polite">
        {offline && data && (
          <div className="banner banner-offline">
            <strong>Offline — showing saved data</strong> saved {formatTimestamp(data.fetchedAt)}
          </div>
        )}
        {error && !networkError && (
          <div className="banner banner-error">
            <strong>Couldn't update.</strong> {error} {data ? `Still showing the data saved ${formatTimestamp(data.fetchedAt)}.` : ''}
          </div>
        )}
        {error && networkError && !data && <div className="banner banner-error">{error} No saved data on this device yet.</div>}
        {data?.source === 'template' && (
          <div className="banner banner-template">
            <strong>Template data</strong>: not connected to Google Sheets yet. See the README to connect the Sheet.
          </div>
        )}
        <div className="data-meta small">
          <span>Source: {data ? (data.source === 'sheet' ? 'Google Sheet' : 'bundled template') : '—'}</span>
          <span>Day trips: {dayTrips ? (dayTrips.source === 'sheet' ? 'Google Sheet tab' : 'bundled file') : '—'}</span>
          <span>
            Last fetched: <time dateTime={data?.fetchedAt}>{formatTimestamp(data?.fetchedAt)}</time>
          </span>
          {allWarnings.length > 0 && (
            <details className="warn-details">
              <summary>⚠ {allWarnings.length} data note{allWarnings.length > 1 ? 's' : ''}</summary>
              <ul>{allWarnings.map((w) => <li key={w}>{w}</li>)}</ul>
            </details>
          )}
        </div>
      </div>

      {!stops.length && !loading ? (
        <main className="empty-state">
          <h2>No trip data yet</h2>
          <p>{error ?? 'Nothing to show.'}</p>
          <p>Connect to the internet and press Refresh. The app saves the data on this device for offline use.</p>
        </main>
      ) : (
        <main className={tab === 'bookings' ? 'layout booking-layout' : 'layout'}>
          <MapView stops={stops} selectedId={selectedId} currentId={currentId} onSelect={select} online={online} />
          {selected && (
            <div key={selected.id} className="card-dock">
              <StopCard
                stop={selected}
                isCurrent={selected.id === currentId}
                onClose={() => setSelectedId(null)}
                outings={outingsFor(selected.id)}
                routes={routes}
                gallery={photos.byStop.get(selected.id)}
                outingGalleries={photos.byOuting}
                onOpenGallery={openGallery}
              />
            </div>
          )}
          <aside className="side">
            <nav className="tabs" role="tablist" aria-label="Views">
              {(
                [
                  ['stops', 'Stops'],
                  ['today', 'Today'],
                  ['bookings', 'Bookings'],
                  ['stats', 'Stats'],
                ] as [Tab, string][]
              ).map(([k, label]) => (
                <button key={k} role="tab" aria-selected={tab === k} className={`tab${tab === k ? ' active' : ''}`} onClick={() => {
                  if (k === 'bookings') setSelectedId(null);
                  setTab(k);
                }}>
                  {label}
                </button>
              ))}
            </nav>
            {info.phase === 'during' && tab !== 'today' && (
              <button className="today-strip" onClick={() => setTab('today')}>
                ● Today: {info.current.place}
                {info.next && info.daysToNext != null && ` · next stop in ${info.daysToNext} day${info.daysToNext === 1 ? '' : 's'}`}
              </button>
            )}
            {info.phase === 'before' && tab !== 'today' && (
              <button className="today-strip" onClick={() => setTab('today')}>
                {info.daysToGo} days until we leave
              </button>
            )}
            {info.phase === 'complete' && tab !== 'today' && (
              <button className="today-strip" onClick={() => setTab('today')}>Trip complete: home</button>
            )}
            <div className="tab-panel" role="tabpanel">
              {tab === 'stops' && (
                <StopList stops={stops} filters={filters} setFilters={setFilters} selectedId={selectedId} currentId={currentId} onSelect={select} />
              )}
              {tab === 'today' && <TodayView info={info} today={today} onSelect={selectAndShow} />}
              {tab === 'bookings' && <BookingsView stops={stops} onSelect={selectAndShow} />}
              {tab === 'stats' && <StatsView stats={stats} outings={outings} routes={routes} />}
            </div>
            <footer className="foot fine">
              Public, view-only page: anyone with the link can see it and the Sheet data. Map: © OpenStreetMap contributors (online
              only) · outline from Natural Earth (public domain). Drive times are estimates.
              {manifest && (
                <>
                  {' '}Destination photos: Wikimedia Commons and Flickr contributors,{' '}
                  <button className="linkish" onClick={() => setPhotoPanel('credits')}>see photo credits</button>.
                </>
              )}
            </footer>
          </aside>
        </main>
      )}
      {presenting && (
        <Presentation stops={stops} stats={stats} outings={outings} routes={routes} photos={photos} manifest={manifest} onExit={() => setPresenting(false)} />
      )}
      {viewing && (
        <PhotoGallery
          key={viewing.g.id + viewing.place}
          gallery={viewing.g}
          place={viewing.place}
          dates={viewing.dates}
          standalone
          suspended={photoPanel != null}
          onEnd={() => setViewing(null)}
          onCredits={() => setPhotoPanel('credits')}
        />
      )}
      {photoPanel === 'downloads' && manifest && (
        <PhotoDownloads manifest={manifest} onClose={() => setPhotoPanel(null)} onCredits={() => setPhotoPanel('credits')} />
      )}
      {photoPanel === 'credits' && manifest && <PhotoCredits manifest={manifest} onClose={() => setPhotoPanel(null)} />}
    </div>
  );
}
