import { useState } from 'react';
import { parkSearch } from '../lib/bookingLinks';
import { deviceTimeLabel, parseReminder, reminderState } from '../lib/bookings';
import { formatRange, plural } from '../lib/dates';
import type { OutingView, SavedRoute } from '../lib/outings';
import type { Stop } from '../lib/types';
import { DayTripsFromHere } from './DayTrips';
import { MustSee, StatusBadge } from './StatusBadge';
import { ReminderText } from './ReminderText';
import type { Gallery } from '../lib/photos';
import { PhotoCover, VisitorIdeas } from './PhotoCover';

export function stopNumClass(stop: Stop): string {
  return `stop-num num-${stop.isHome ? 'home' : stop.status.replace(' ', '').toLowerCase() || 'none'}`;
}

/** Status and other tags shown under a stop's name. */
export function StopBadges({ stop, isCurrent = false }: { stop: Stop; isCurrent?: boolean }) {
  return (
    <div className="stop-card-badges">
      <StatusBadge stop={stop} />
      {isCurrent && <span className="badge badge-today">● You are here</span>}
      {stop.mustSee && stop.visited && <span className="badge badge-visited">✓ Visited</span>}
      {stop.stopType === 'transit' && <span className="badge badge-plain">Transit</span>}
    </div>
  );
}

function phoneUrl(phone: string) {
  return 'tel:' + phone.replace(/\s/g, '');
}

export function bookingAction(stop: Stop) {
  if (stop.callFirst && stop.bookingPhone) return { href: phoneUrl(stop.bookingPhone), label: 'Call to book' };
  const label = stop.status === 'Booked' ? 'Booking page'
    : stop.stayKind === 'Free' ? 'Camp info'
    : stop.stayKind === 'Arrival' ? 'Arrival info'
    : stop.id === 'blackall' && stop.stayKind === 'Value' ? 'Permit info'
    : stop.stayKind === 'Check' ? 'Enquire' : 'Book now';
  return { href: stop.bookingUrl, label };
}

/** Ordinary same-tab links also work in mobile browsers without popup support. */
export function BookLink({ stop, compact = false }: { stop: Stop; compact?: boolean }) {
  if (!stop.bookingUrl) return null;
  const { href, label } = bookingAction(stop);
  return (
    <a className={compact ? 'book-link book-link-compact' : 'book-link'} href={href}
      rel="noreferrer" aria-label={label + ' for ' + stop.place + (stop.bookingName ? ' · ' + stop.bookingName : '')}>
      {label}{!compact && stop.callFirst && ' · ' + stop.bookingPhone} <span aria-hidden="true">→</span>
    </a>
  );
}

function CopyLink({ url }: { url: string }) {
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready');
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
      window.setTimeout(() => setState('ready'), 2500);
    } catch {
      setState('manual');
    }
  }
  return (
    <>
      <button type="button" className="stay-tool" onClick={copy} aria-live="polite">
        {state === 'copied' ? 'Link copied' : 'Copy link'}
      </button>
      {state === 'manual' && <label className="manual-url">Press and hold to copy the link
        <input readOnly value={url} onFocus={e => e.currentTarget.select()} />
      </label>}
    </>
  );
}

export function BookingActions({ stop }: { stop: Stop }) {
  if (!stop.bookingUrl) {
    if (stop.status !== 'To book' || stop.isHome) return null;
    return <div className="park-actions">
      <a className="park-search" href={parkSearch(stop.place, stop.state)} rel="noreferrer">Find parks →</a>
    </div>;
  }
  const backup = stop.status === 'Booked' ? undefined : stop.bookingBackup;
  const kind = stop.stayKind;
  const { href } = bookingAction(stop);
  const labels = { Free: 'Free if eligible', Value: 'Low cost', Check: 'Check first', Arrival: 'On arrival', Park: 'Suggested park' };
  return (
    <div className="park-actions">
      {kind && <span className={'stay-type stay-' + kind}>{labels[kind]}</span>}
      {stop.bookingName && <a className="park-name" href={href} rel="noreferrer">{stop.bookingName}</a>}
      {kind === 'Check' && <div className="fine park-note">{stop.bookingNote}</div>}
      <BookLink stop={stop} />
      <div className="stay-tools">
        {stop.bookingPhone && !stop.callFirst && <a className="stay-tool" href={phoneUrl(stop.bookingPhone)}>Call {stop.bookingPhone}</a>}
        {stop.callFirst && <a className="stay-tool" href={stop.bookingUrl} rel="noreferrer">{stop.parkInfoUrl ? 'Book online' : 'Park website'}</a>}
        {stop.parkInfoUrl && <a className="stay-tool" href={stop.parkInfoUrl} rel="noreferrer">Park info</a>}
        <CopyLink key={stop.bookingUrl} url={stop.bookingUrl} />
      </div>
      {kind !== 'Check' && stop.bookingNote && <div className="fine park-note">{stop.bookingNote}</div>}
      {stop.stayRules && <a className="stay-tool" href={stop.stayRules.url} rel="noreferrer">{stop.stayRules.name} →</a>}
      {backup && <a className="park-search backup" href={backup.url} rel="noreferrer">Backup · {backup.name} →</a>}
    </div>
  );
}

/** The details list shared by the stop card and presentation mode. */
export function StopFacts({ stop, showIssues = true }: { stop: Stop; showIssues?: boolean }) {
  const r = parseReminder(stop.bookBy);
  const local = deviceTimeLabel(r);
  return (
    <>
      <dl className="facts">
        <dt>Dates</dt>
        <dd>
          {formatRange(stop.startDay, stop.endDay)}
          {!stop.isHome && <> · {plural(stop.nights, 'night')}</>}
        </dd>
        <dt>Drive in</dt>
        <dd>
          {stop.driveKm != null ? `${stop.driveKm.toLocaleString('en-AU')} km` : '—'}
          {stop.driveHrs != null && <> · about {stop.driveHrs} h driving</>}
          <div className="fine">Planning estimate, driving time only, no breaks{stop.driveHrsEstimated ? ' (worked out at 80 km/h)' : ''}.</div>
        </dd>
        {!stop.isHome && (
          <>
            <dt>Book by</dt>
            <dd>
              {stop.bookBy ? <ReminderText reminder={r} state={reminderState(r)} /> : '—'}
              {local && <div className="fine">On this device: {local}</div>}
              {stop.bookBy && <div className="fine">Our own reminder, not a confirmed booking opening time.</div>}
            </dd>
          </>
        )}
        {!stop.isHome && (stop.bookingUrl || stop.status === 'To book') && (
          <>
            <dt>{stop.stayKind ? 'Where to stay' : stop.bookingUrl ? 'Where to book' : 'Find a park'}</dt>
            <dd><BookingActions stop={stop} /></dd>
          </>
        )}
        {stop.status === 'Booked' && (
          <>
            <dt>Booking ref</dt>
            <dd>{stop.bookingRef || <span className="muted">Not shown in the public data</span>}</dd>
          </>
        )}
        {stop.highlights && (<><dt>Highlights</dt><dd>{stop.highlights}</dd></>)}
        {stop.notes && (<><dt>Notes</dt><dd>{stop.notes}</dd></>)}
        <dt>Cost estimate</dt>
        <dd>{stop.cost != null ? `$${stop.cost.toLocaleString('en-AU')}` : <span className="muted">Not set</span>}</dd>
        {stop.joining && (<><dt>Joining us</dt><dd>{stop.joining}</dd></>)}
        {stop.workDays && (<><dt>Work days</dt><dd>{stop.workDays}</dd></>)}
      </dl>
      {showIssues && stop.issues.length > 0 && (
        <div className="issues" role="note">
          <strong>⚠ Data check</strong>
          <ul>{stop.issues.map((i) => <li key={i}>{i}</li>)}</ul>
        </div>
      )}
    </>
  );
}

export function StopCard({
  stop,
  isCurrent,
  onClose,
  outings = [],
  routes = {},
  gallery,
  outingGalleries,
  onOpenGallery,
}: {
  stop: Stop;
  isCurrent: boolean;
  onClose: () => void;
  outings?: OutingView[];
  routes?: Record<string, SavedRoute>;
  /** This stop's photo story (main-trip stops only). */
  gallery?: Gallery;
  outingGalleries?: Map<string, Gallery>;
  onOpenGallery?: (g: Gallery, place: string, dates: string) => void;
}) {
  return (
    <section className="stop-card" aria-label={`Details for ${stop.place}`}>
      <header className="stop-card-head">
        <span className={stopNumClass(stop)} aria-hidden="true">{stop.isHome ? '⌂' : stop.index}</span>
        <div className="stop-card-title">
          <h2>
            {stop.place} <MustSee stop={stop} />
          </h2>
          <div className="muted">
            {stop.isHome ? 'Final arrival: home' : `Stop ${stop.index}`} · {stop.region}
            {stop.state ? ` · ${stop.state}` : ''}
          </div>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close details">✕</button>
      </header>
      {stop.bookingUrl && <div className="card-book"><BookLink stop={stop} /></div>}
      {gallery && onOpenGallery && (
        <PhotoCover gallery={gallery} label={stop.place} onOpen={() => onOpenGallery(gallery, stop.place, formatRange(stop.startDay, stop.endDay))} />
      )}
      <StopBadges stop={stop} isCurrent={isCurrent} />
      <StopFacts stop={stop} />
      {gallery && <VisitorIdeas gallery={gallery} />}
      <DayTripsFromHere outings={outings} routes={routes} galleries={outingGalleries} onOpenGallery={onOpenGallery} />
    </section>
  );
}
