import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatDayDM, formatDayLong, formatRange, plural } from '../lib/dates';
import { TripMap, type OutingState } from '../lib/map';
import { outingDateLabel, summarizeOuting, type OutingView, type SavedRoute } from '../lib/outings';
import { parentsAt } from '../lib/convoy';
import { outingRouteText, outingWho } from './DayTrips';
import { presentationSlides, type PresentationSlide } from '../lib/regions';
import type { TripStats } from '../lib/stats';
import type { Stop } from '../lib/types';
import { StatsGrid } from './StatsView';
import { MustSee, StatusBadge } from './StatusBadge';
import { StopBadges, StopFacts, stopNumClass } from './StopCard';
import { travelsWithParents } from '../lib/convoy';
import { rigSvg, type Rig } from '../lib/vehicles';
import { photosByDestination, EMPTY_PHOTOS, type Gallery, type PhotoIndex, type PhotoManifest } from '../lib/photos';
import { PhotoGallery, type GalleryEnd } from './PhotoGallery';
import { PhotoCredits } from './PhotoPanels';

interface OpenGallery {
  gallery: Gallery;
  indices?: number[];
  place: string;
  dates: string;
  onEnd: (why: GalleryEnd) => void;
}

function Convoy({ rigs, text }: { rigs: Rig[]; text: string }) {
  return (
    <div className="pres-convoy">
      <span className="pres-convoy-icons" aria-hidden="true">
        {[...rigs].reverse().map((r, k) => <span key={k} dangerouslySetInnerHTML={{ __html: rigSvg(r, false, 0.8) }} />)}
      </span>
      <span>{text}</span>
    </div>
  );
}

const g5 = (g: Gallery) => `${g.photos.length} photos`;

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N']);
const PREV_KEYS = new Set(['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P']);

export function Presentation({
  stops,
  stats,
  outings = [],
  routes = {},
  photos = EMPTY_PHOTOS,
  manifest = null,
  onExit,
}: {
  stops: Stop[];
  stats: TripStats;
  outings?: OutingView[];
  routes?: Record<string, SavedRoute>;
  photos?: PhotoIndex;
  manifest?: PhotoManifest | null;
  onExit: () => void;
}) {
  const slides = useMemo<PresentationSlide[]>(() => presentationSlides(stops, outings), [stops, outings]);
  const [i, setI] = useState(0);
  const [outingState, setOutingState] = useState<OutingState>('ready');
  const rootRef = useRef<HTMLDivElement>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<TripMap | null>(null);
  const [gallery, setGalleryState] = useState<OpenGallery | null>(null);
  const [credits, setCredits] = useState(false);
  /** +1 after moving forwards, -1 backwards, 0 after a jump. Arrivals and photo stories only play going forwards. */
  const dirRef = useRef(1);
  const photosRef = useRef(photos);
  photosRef.current = photos;
  /** Kept in step synchronously, so keys pressed straight after closing aren't lost. */
  const galleryOpen = useRef(false);
  const creditsOpen = useRef(false);
  creditsOpen.current = credits;
  const setGallery = useCallback((g: OpenGallery | null) => {
    galleryOpen.current = !!g;
    setGalleryState(g);
  }, []);
  /** Set by "Skip photos" during a day trip, so its later destinations don't open photos either. */
  const skipOutingPhotos = useRef(false);
  const slide = slides[Math.min(i, slides.length - 1)];
  const home = stops.find((s) => s.isHome) ?? null;
  const prevOf = (stop: Stop) => {
    const k = stops.findIndex((s) => s.id === stop.id);
    return k > 0 ? stops[k - 1] : home;
  };

  const go = useCallback((d: number) => {
    dirRef.current = Math.sign(d);
    setI((x) => Math.max(0, Math.min(slides.length - 1, x + d)));
  }, [slides.length]);
  const jump = useCallback((k: number) => {
    dirRef.current = 0;
    setI(k);
  }, []);
  /** Past the remaining day trips of this base, to the next overnight stop. */
  const skipDayTrips = useCallback(() => {
    dirRef.current = 1;
    setI((x) => {
      let k = x + 1;
      while (k < slides.length - 1 && slides[k].kind === 'outing') k++;
      return Math.min(k, slides.length - 1);
    });
  }, [slides]);

  const stopGallery = (stop: Stop, g: Gallery): OpenGallery => ({
    gallery: g,
    place: stop.place,
    dates: formatRange(stop.startDay, stop.endDay),
    onEnd: (why) => {
      setGallery(null);
      if (why === 'end' || why === 'skip') go(1);
    },
  });
  const replayOuting = () => {
    skipOutingPhotos.current = false;
    mapRef.current?.playOuting();
  };

  const exit = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onExit();
  }, [onExit]);

  useEffect(() => {
    rootRef.current?.focus();
    rootRef.current?.requestFullscreen?.().catch(() => {
      /* Fullscreen can be refused (e.g. iPhone); the overlay still fills the window. */
    });
    const onFs = () => {
      mapRef.current?.invalidate();
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      // The photo story has its own keys; Home and End still jump (and close it).
      if ((galleryOpen.current || creditsOpen.current) && e.key !== 'Home' && e.key !== 'End') return;
      if ((e.key === 'Home' || e.key === 'End') && galleryOpen.current) setGallery(null);
      // Enter or Space on a focused button or link presses it, not next slide.
      if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement)?.closest?.('button, a[href]')) return;
      if (NEXT_KEYS.has(e.key)) { e.preventDefault(); go(1); }
      else if (PREV_KEYS.has(e.key)) { e.preventDefault(); go(-1); }
      else if (e.key === 'Home') { e.preventDefault(); jump(0); }
      else if (e.key === 'End') { e.preventDefault(); jump(slides.length - 1); }
      else if (e.key === 'Escape') { e.preventDefault(); exit(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, jump, exit, slides.length]);

  // Touch swipe: left = next, right = previous.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    touch.current = null;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  useEffect(() => {
    if (!mapEl.current) return;
    const m = new TripMap(mapEl.current, { interactive: false });
    mapRef.current = m;
    m.setStops(stops);
    return () => {
      m.destroy();
      mapRef.current = null;
    };
  }, [stops]);

  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    m.invalidate();
    if (galleryOpen.current) setGallery(null);
    const forward = dirRef.current > 0;
    const wide = window.innerWidth >= 900;
    const padding: [number, number] = wide ? [60, 60] : [30, 30];
    if (slide.kind === 'group') m.showGroup(slide.stops.map((s) => s.id), { padding });
    else if (slide.kind === 'stop') {
      const g = photosRef.current.byStop.get(slide.stop.id);
      const stop = slide.stop;
      // Arrive, then open the stop's photos; after the fifth photo, carry on to the next slide.
      m.showStop(stop.id, {
        padding,
        animate: forward,
        onArrived: forward && g ? () => setGallery(stopGallery(stop, g)) : undefined,
      });
    }
    else if (slide.kind === 'depart') m.showDeparture({ padding });
    else if (slide.kind === 'outing') {
      const o = slide.outing;
      const sum = summarizeOuting(o, routes);
      const atBase = parentsAt(o.base);
      const g = photosRef.current.byOuting.get(o.id);
      const names = o.destinations.filter((d) => d.lat != null && d.lng != null).map((d) => d.name);
      const shares = g ? photosByDestination(g, names) : [];
      skipOutingPhotos.current = false;
      m.showOuting(
        {
          base: o.base,
          legs: sum.legs,
          cars: o.withParents ? ['ute', 'suv'] : ['ute'],
          campCars: atBase && !o.withParents ? ['suv'] : [],
          vans: atBase ? 2 : 1,
          hitch: o.pos === o.count ? (atBase ? ['ute-van', 'suv-van'] : ['ute-van']) : null,
        },
        {
          padding,
          autoplay: forward,
          still: forward ? 'ready' : 'done',
          // The cars wait at each destination while its photos show, then drive back to camp.
          onArrive: (place, resume) => {
            const share = shares[names.indexOf(place)] ?? [];
            if (!g || !share.length || skipOutingPhotos.current) return resume();
            setGallery({
              gallery: g,
              indices: share,
              place: `${g.name} · day trip from ${o.base.place}`,
              dates: outingDateLabel(o),
              onEnd: (why) => {
                setGallery(null);
                if (why === 'skip') skipOutingPhotos.current = true;
                resume();
              },
            });
          },
        },
        setOutingState,
      );
    }
    else m.showGroup(null, { padding });
  }, [slide, routes]);

  return (
    <div
      className="presentation"
      ref={rootRef}
      tabIndex={-1}
      role="region"
      aria-roledescription="slideshow"
      aria-label="Trip presentation"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="pres-map" ref={mapEl} aria-hidden="true" />
      <div className="pres-panel" aria-live="polite">
        {slide.kind === 'title' && (
          <div className="pres-title">
            <div className="pres-kicker">Our caravan lap of Australia</div>
            <h1>Family Trip 2027</h1>
            {stats.firstDay != null && stats.lastDay != null && (
              <p className="pres-sub">{formatDayLong(stats.firstDay)} → {formatDayLong(stats.lastDay)}</p>
            )}
            <StatsGrid stats={stats} large />
          </div>
        )}
        {slide.kind === 'depart' && (
          <div className="pres-depart">
            <div className="pres-kicker">The start</div>
            <h2><span className="stop-num num-home pres-num" aria-hidden="true">⌂</span> Leaving home</h2>
            <p className="pres-sub">
              {slide.home.place.replace(/\s*\(home\)\s*$/i, '')}
              {slide.first.startDay != null && <> · {formatDayLong(slide.first.startDay)}</>}
            </p>
            <Convoy rigs={['ute-van']} text="Our D-Max and van, hitched up and ready" />
            <dl className="facts pres-facts">
              <dt>First stop</dt>
              <dd>{slide.first.place}</dd>
              <dt>First drive</dt>
              <dd>
                {slide.first.driveKm != null ? `${slide.first.driveKm.toLocaleString('en-AU')} km` : '—'}
                {slide.first.driveHrs != null && <> · about {slide.first.driveHrs} h driving</>}
              </dd>
              <dt>Away for</dt>
              <dd>{plural(stats.totalNights, 'night')} · {stats.overnightStops} overnight stops</dd>
              {stats.lastDay != null && (<><dt>Home again</dt><dd>{formatDayLong(stats.lastDay)}</dd></>)}
            </dl>
          </div>
        )}
        {slide.kind === 'stop' && (
          <div className="pres-stop">
            <div className="pres-kicker">{slide.groupTitle} · {slide.pos} of {slide.count}</div>
            <h2>
              <span className={`${stopNumClass(slide.stop)} pres-num`} aria-hidden="true">{slide.stop.index}</span>{' '}
              {slide.stop.place} <MustSee stop={slide.stop} />
            </h2>
            <p className="pres-sub">
              Stop {slide.stop.index} · {formatRange(slide.stop.startDay, slide.stop.endDay)} · {plural(slide.stop.nights, 'night')}
            </p>
            <StopBadges stop={slide.stop} />
            {photos.byStop.get(slide.stop.id) && (
              <button className="btn pres-photos-btn" onClick={() => setGallery(stopGallery(slide.stop, photos.byStop.get(slide.stop.id)!))}>
                📷 {g5(photos.byStop.get(slide.stop.id)!)}
              </button>
            )}
            {travelsWithParents(prevOf(slide.stop), slide.stop) ? (
              <Convoy rigs={['ute-van', 'suv-van']} text="Our D-Max and van, with Lauren’s parents’ MU-X and van following" />
            ) : (
              <Convoy rigs={['ute-van']} text={slide.stop.joining && /lauren/i.test(slide.stop.joining) ? 'Our D-Max and van (Lauren’s parents meet us here)' : 'Our D-Max and van'} />
            )}
            {outings.some((o) => o.base.id === slide.stop.id) && (
              <Convoy
                rigs={['ute']}
                text={`Day trips from here, next: ${outings.filter((o) => o.base.id === slide.stop.id).map((o) => o.title).join(' · ')}`}
              />
            )}
            <div className="pres-facts">
              <StopFacts stop={slide.stop} showIssues={false} />
            </div>
          </div>
        )}
        {slide.kind === 'outing' && (() => {
          const o = slide.outing;
          const sum = summarizeOuting(o, routes);
          const k = stops.findIndex((x) => x.id === o.base.id);
          const nextStop = k >= 0 ? stops[k + 1] : undefined;
          const ferryOnly = sum.hasFerry && !sum.driveLegs;
          return (
            <div className="pres-outing">
              <div className="pres-kicker">Day trip from {o.base.place} · {o.pos} of {o.count}</div>
              <h2><span className="pres-outing-icon" aria-hidden="true">{sum.hasFerry ? '⛴' : '⚑'}</span> {o.title}</h2>
              <p className="pres-sub">
                {outingDateLabel(o)}
                {o.base.startDay != null && <> · during our stay, {formatRange(o.base.startDay, o.base.endDay)}</>}
              </p>
              <Convoy rigs={ferryOnly ? ['ferry'] : o.withParents ? ['ute', 'suv'] : ['ute']} text={outingWho(o, sum)} />
              <div className="pres-outing-controls" role="group" aria-label="Day trip controls">
                <button className="btn btn-primary" onClick={replayOuting} disabled={outingState !== 'ready'}>▶ Play day trip</button>
                <button className="btn" onClick={replayOuting} disabled={outingState === 'ready'}>↻ Replay</button>
                {photos.byOuting.get(o.id) && (
                  <button
                    className="btn pres-photos-btn"
                    disabled={outingState === 'playing'}
                    onClick={() => {
                      const g = photos.byOuting.get(o.id)!;
                      setGallery({ gallery: g, place: `${g.name} · day trip from ${o.base.place}`, dates: outingDateLabel(o), onEnd: () => setGallery(null) });
                    }}
                  >
                    📷 {g5(photos.byOuting.get(o.id)!)}
                  </button>
                )}
                <button className="btn" onClick={skipDayTrips}>⏭ Skip day trips</button>
                <span className="pres-outing-state" aria-live="polite">
                  {outingState === 'playing' ? 'Playing…' : outingState === 'done' ? (o.pos === o.count ? 'Back at camp, hitched up' : 'Back at camp') : ''}
                </span>
              </div>
              <dl className="facts pres-facts">
                <dt>Places</dt>
                <dd>{o.destinations.map((d) => d.name).join(' → ')} → back to {o.base.place}</dd>
                <dt>Route</dt>
                <dd>{outingRouteText(sum)}.</dd>
                {o.destinations.some((d) => d.notes) && (<><dt>Notes</dt><dd>{o.destinations.map((d) => d.notes).filter(Boolean).join(' · ')}</dd></>)}
                {o.pos === o.count && nextStop && (
                  <><dt>Afterwards</dt><dd>Caravans hitched up again for the drive to {nextStop.place}</dd></>
                )}
              </dl>
              <p className="pres-legend fine">
                <span className="lg lg-drive" aria-hidden="true" /> day-trip driving{' '}
                {sum.hasFerry && <><span className="lg lg-ferry" aria-hidden="true" /> ferry{' '}</>}
                <span className="lg lg-tow" aria-hidden="true" /> towing route
              </p>
            </div>
          );
        })()}
        {slide.kind === 'group' && (
          <div className="pres-group">
            <h2>{slide.title}</h2>
            <p className="pres-sub">
              {slide.stops[0]?.startDay != null && formatDayDM(slide.stops[0].startDay)}
              {slide.stops.length > 1 && slide.stops[slide.stops.length - 1].startDay != null &&
                ` – ${formatDayDM((slide.stops[slide.stops.length - 1].endDay ?? slide.stops[slide.stops.length - 1].startDay)!)}`}
              {' · '}
              {plural(slide.stops.reduce((n, s) => n + s.nights, 0), 'night')}
            </p>
            <ol className={`pres-stops${slide.stops.length > 8 ? ' compact' : ''}`}>
              {slide.stops.map((s) => (
                <li key={s.id}>
                  <span className={`stop-num num-${s.isHome ? 'home' : s.status.replace(' ', '').toLowerCase() || 'none'}`} aria-hidden="true">{s.isHome ? '⌂' : s.index}</span>
                  <span className="pres-stop-main">
                    <span className="pres-stop-name">{s.place} <MustSee stop={s} /></span>
                    <span className="pres-stop-sub">
                      {formatRange(s.startDay, s.endDay)}
                      {!s.isHome && ` · ${plural(s.nights, 'night')}`}
                    </span>
                  </span>
                  <StatusBadge stop={s} />
                </li>
              ))}
            </ol>
          </div>
        )}
        {slide.kind === 'stats' && (
          <div className="pres-stats">
            <h2>The trip in numbers</h2>
            <StatsGrid stats={stats} large />
            <ul className="status-counts large">
              <li><span className="badge badge-booked">✓ Booked</span> {stats.booked}</li>
              <li><span className="badge badge-tobook">! To book</span> {stats.toBook}</li>
              <li><span className="badge badge-flexible">~ Flexible</span> {stats.flexible}</li>
            </ul>
            <div className="pres-states">
              {stats.nightsByState.map((s) => (
                <span key={s.state} className="pres-state"><strong>{s.state}</strong> {plural(s.nights, 'night')}</span>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="pres-controls">
        <button className="pres-btn" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous slide">‹</button>
        <span className="pres-count">{i + 1} / {slides.length}</span>
        <button className="pres-btn" onClick={() => go(1)} disabled={i === slides.length - 1} aria-label="Next slide">›</button>
      </div>
      <button className="pres-exit" onClick={exit}>✕ Exit</button>
      {gallery && (
        <PhotoGallery
          key={`${gallery.gallery.id}-${gallery.indices?.join('.') ?? 'all'}`}
          gallery={gallery.gallery}
          indices={gallery.indices}
          place={gallery.place}
          dates={gallery.dates}
          onEnd={gallery.onEnd}
          suspended={credits}
          onCredits={manifest ? () => setCredits(true) : undefined}
        />
      )}
      {credits && manifest && <PhotoCredits manifest={manifest} onClose={() => setCredits(false)} />}
    </div>
  );
}
