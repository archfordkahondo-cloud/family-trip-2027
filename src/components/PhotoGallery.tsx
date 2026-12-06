import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { photoUrl, type Gallery, type Photo } from '../lib/photos';

const BASE = import.meta.env.BASE_URL;
const AUTOPLAY_MS = 6000;

export type GalleryEnd =
  /** Next pressed on the last photo (or autoplay finished). */
  | 'end'
  /** "Skip photos": carry on with the presentation. */
  | 'skip'
  /** "Back to map", Esc or ✕: close and stay where we are. */
  | 'close'
  /** Back pressed on the first photo. */
  | 'before';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Credit line for one photo: title, creator, licence and source, all linked. */
export function PhotoCreditText({ p }: { p: Photo }) {
  return (
    <>
      “{p.source_title.replace(/\.(jpe?g|png|tiff?)$/i, '')}” by {p.creator} ·{' '}
      <a href={p.license_url} target="_blank" rel="noreferrer">{p.license}</a> ·{' '}
      <a href={p.source_page} target="_blank" rel="noreferrer">source</a>
      {p.modifications && <> · {p.modifications}</>}
    </>
  );
}

/**
 * Full-screen photo story for one card. Shows `indices` of the gallery's
 * photos (all five, or the share for one day-trip destination), counted
 * out of the gallery's total. Only the current photo is mounted; the next
 * one is fetched ahead.
 */
export function PhotoGallery({
  gallery,
  indices,
  place,
  dates,
  start = 0,
  standalone = false,
  onEnd,
  onCredits,
  suspended = false,
}: {
  gallery: Gallery;
  indices?: number[];
  place: string;
  dates?: string;
  start?: number;
  /** Opened from a stop card rather than the presentation: no Skip, and Close instead of Back to map. */
  standalone?: boolean;
  onEnd: (why: GalleryEnd) => void;
  onCredits?: () => void;
  /** True while something is open on top (the credits list): keys go to that instead. */
  suspended?: boolean;
}) {
  const list = indices && indices.length ? indices : gallery.photos.map((_, k) => k);
  const [pos, setPos] = useState(Math.min(start, list.length - 1));
  const [prevPos, setPrevPos] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [credit, setCredit] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  const rootRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  /** Every way out goes through here, so keys pressed before the gallery unmounts aren't handled twice. */
  const end = useCallback(
    (why: GalleryEnd) => {
      if (closing.current) return;
      closing.current = true;
      onEnd(why);
    },
    [onEnd],
  );
  const reduced = prefersReducedMotion();

  const k = list[pos];
  const photo = gallery.photos[k];
  const url = photoUrl(BASE, photo);
  const nextPhoto = pos + 1 < list.length ? gallery.photos[list[pos + 1]] : null;

  const move = useCallback(
    (d: number) => {
      setCredit(false);
      if (pos + d >= list.length) return end('end');
      if (pos + d < 0) return end('before');
      setPrevPos(reduced ? null : pos);
      setPos(pos + d);
    },
    [pos, list.length, end, reduced],
  );

  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  // Fetch only the next photo ahead of time.
  useEffect(() => {
    if (!nextPhoto) return;
    const im = new Image();
    im.decoding = 'async';
    im.src = photoUrl(BASE, nextPhoto);
  }, [nextPhoto]);

  // Optional autoplay: about six seconds a photo, counted once the photo is showing.
  const ready = loaded.has(url) || failed.has(url);
  useEffect(() => {
    if (!playing || !ready || suspended) return;
    const t = window.setTimeout(() => move(1), AUTOPLAY_MS);
    return () => clearTimeout(t);
  }, [playing, ready, move, suspended]);

  useEffect(() => {
    if (suspended) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || closing.current) return;
      // Home/End belong to the presentation (which closes the gallery); later keys go there too.
      if (e.key === 'Home' || e.key === 'End') {
        closing.current = !standalone;
        return;
      }
      const onButton = !!(e.target as HTMLElement)?.closest?.('button, a');
      let used = true;
      if (['ArrowRight', 'ArrowDown', 'PageDown', 'n', 'N'].includes(e.key) || (!onButton && (e.key === ' ' || e.key === 'Enter'))) move(1);
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(e.key)) move(-1);
      else if (e.key === 'Escape') end('close');
      else if (e.key === 'c' || e.key === 'C') setCaptions((c) => !c);
      else if (e.key === 'k' || e.key === 'K') setPlaying((p) => !p);
      else used = false;
      if (used) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    // Capture phase, so the presentation's own keys wait while the gallery is open.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [move, end, suspended, standalone]);

  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    const s = touch.current;
    touch.current = null;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
  };

  const isFailed = failed.has(url);
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  const prev = prevPos != null ? gallery.photos[list[prevPos]] : null;
  const n = k + 1;
  const total = gallery.photos.length;

  return (
    <div
      className={`pg${captions ? '' : ' pg-nocap'}${reduced ? ' pg-reduced' : ''}`}
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`${place} photos`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      data-gallery={gallery.id}
      data-photo={photo.id}
    >
      {!isFailed && <div className="pg-backdrop" style={{ backgroundImage: `url("${url}")` }} aria-hidden="true" />}
      <div className="pg-stage">
        {/* The outgoing photo fades only under a photo that loads: never behind a "couldn't load" note. */}
        {prev && !isFailed && prev.id !== photo.id && !failed.has(photoUrl(BASE, prev)) && (
          <img key={`prev-${prev.id}`} className="pg-img pg-img-prev" src={photoUrl(BASE, prev)} alt="" aria-hidden="true" onAnimationEnd={() => setPrevPos(null)} />
        )}
        {isFailed ? (
          <div className="pg-missing" role="note">
            <strong>{offline ? 'This photo isn’t saved on this device.' : 'This photo couldn’t be loaded.'}</strong>
            <span>{offline ? 'Download photos for offline use from 📷 Photos when you’re online.' : 'Check the connection and try again.'}</span>
            <button className="btn" onClick={() => move(1)}>Skip this photo →</button>
          </div>
        ) : (
          <img
            key={photo.id}
            className={`pg-img${loaded.has(url) ? ' is-loaded' : ''}`}
            src={url}
            alt={photo.alt || photo.title}
            width={photo.asset_width}
            height={photo.asset_height}
            decoding="async"
            onLoad={() => setLoaded((s) => new Set(s).add(url))}
            onError={() => setFailed((s) => new Set(s).add(url))}
            onAnimationEnd={() => setPrevPos(null)}
          />
        )}
      </div>

      <div className="pg-top">
        <div className="pg-where">
          <span className="pg-place">{place}</span>
          {dates && <span className="pg-dates">{dates}</span>}
        </div>
        <div className="pg-tools">
          <button className="pg-tool" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
            {playing ? '⏸ Pause' : '▶ Autoplay'}
          </button>
          <button className="pg-tool" onClick={() => setCaptions((c) => !c)} aria-pressed={!captions}>
            {captions ? 'Hide captions' : 'Show captions'}
          </button>
          {!standalone && <button className="pg-tool" onClick={() => end('skip')}>⏭ Skip photos</button>}
          <button className="pg-tool pg-close" onClick={() => end('close')}>{standalone ? '✕ Close' : '✕ Back to map'}</button>
        </div>
      </div>

      <button className="pg-arrow pg-prev" onClick={() => move(-1)} aria-label="Previous photo">‹</button>
      <button className="pg-arrow pg-next" onClick={() => move(1)} aria-label={pos === list.length - 1 ? 'Finish photos' : 'Next photo'}>›</button>

      <div className="pg-caption" aria-live="polite">
        <div className="pg-count" aria-label={`Photo ${n} of ${total}`}>{n} / {total}</div>
        <div className="pg-text">
          <h3 className="pg-title">{photo.title}</h3>
          <p className="pg-cap">{photo.caption}</p>
        </div>
        <div className="pg-credit-wrap">
          <button className="pg-credit-btn" onClick={() => setCredit((c) => !c)} aria-expanded={credit}>ⓘ Photo credit</button>
          {credit && (
            <p className="pg-credit">
              <PhotoCreditText p={photo} />
              {onCredits && <> · <button className="linkish" onClick={onCredits}>All photo credits</button></>}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
