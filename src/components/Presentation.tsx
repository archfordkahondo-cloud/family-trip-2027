import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatDayDM, formatDayLong, formatRange, plural } from '../lib/dates';
import { TripMap } from '../lib/map';
import { presentationSlides, type PresentationSlide } from '../lib/regions';
import type { TripStats } from '../lib/stats';
import type { Stop } from '../lib/types';
import { StatsGrid } from './StatsView';
import { MustSee, StatusBadge } from './StatusBadge';
import { StopBadges, StopFacts, stopNumClass } from './StopCard';
import { travelsWithParents } from '../lib/convoy';
import { rigSvg, type Rig } from '../lib/vehicles';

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

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N']);
const PREV_KEYS = new Set(['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P']);

export function Presentation({ stops, stats, onExit }: { stops: Stop[]; stats: TripStats; onExit: () => void }) {
  const slides = useMemo<PresentationSlide[]>(() => presentationSlides(stops), [stops]);
  const [i, setI] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<TripMap | null>(null);
  const slide = slides[Math.min(i, slides.length - 1)];
  const home = stops.find((s) => s.isHome) ?? null;
  const prevOf = (stop: Stop) => {
    const k = stops.findIndex((s) => s.id === stop.id);
    return k > 0 ? stops[k - 1] : home;
  };

  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + d))), [slides.length]);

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
      if (NEXT_KEYS.has(e.key)) { e.preventDefault(); go(1); }
      else if (PREV_KEYS.has(e.key)) { e.preventDefault(); go(-1); }
      else if (e.key === 'Home') { e.preventDefault(); setI(0); }
      else if (e.key === 'End') { e.preventDefault(); setI(slides.length - 1); }
      else if (e.key === 'Escape') { e.preventDefault(); exit(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, exit, slides.length]);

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
    const wide = window.innerWidth >= 900;
    const padding: [number, number] = wide ? [60, 60] : [30, 30];
    if (slide.kind === 'group') m.showGroup(slide.stops.map((s) => s.id), { padding });
    else if (slide.kind === 'stop') m.showStop(slide.stop.id, { padding });
    else if (slide.kind === 'depart') m.showDeparture({ padding });
    else m.showGroup(null, { padding });
  }, [slide]);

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
            {travelsWithParents(prevOf(slide.stop), slide.stop) ? (
              <Convoy rigs={['ute-van', 'suv-van']} text="Our D-Max and van, with Lauren’s parents’ MU-X and van following" />
            ) : (
              <Convoy rigs={['ute-van']} text={slide.stop.joining && /lauren/i.test(slide.stop.joining) ? 'Our D-Max and van (Lauren’s parents meet us here)' : 'Our D-Max and van'} />
            )}
            {slide.stop.dayTrips.some((t) => t.lat != null) && (
              <Convoy
                rigs={travelsWithParents(prevOf(slide.stop), slide.stop) ? ['ute', 'suv'] : ['ute']}
                text={`Day trip${slide.stop.dayTrips.length > 1 ? 's' : ''} without the vans: ${slide.stop.dayTrips.map((t) => t.name).join(', ')}`}
              />
            )}
            <div className="pres-facts">
              <StopFacts stop={slide.stop} showIssues={false} />
            </div>
          </div>
        )}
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
    </div>
  );
}
