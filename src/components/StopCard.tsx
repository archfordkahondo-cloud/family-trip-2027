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

/** Opens the stop's booking page in a new tab. Renders nothing without a link. */
export function BookLink({ stop, compact = false }: { stop: Stop; compact?: boolean }) {
  if (!stop.bookingUrl) return null;
  const label = stop.status === 'Booked' ? 'Booking page'
    : stop.stayKind === 'Free' ? 'Camp info'
    : stop.stayKind === 'Arrival' ? 'Arrival info'
    : stop.stayKind === 'Check' ? 'Enquire'
    : stop.stayKind ? 'View site' : 'Book';
  let host = '';
  try { host = new URL(stop.bookingUrl).hostname.replace(/^www\./, ''); } catch { /* shown without host */ }
  return (
    <a
      className={compact ? 'book-link book-link-compact' : 'book-link'}
      href={stop.bookingUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} for ${stop.place} (opens ${host || 'website'} in a new tab)`}
    >
      {label} ↗{!compact && host && <span className="book-host"> {host}</span>}
    </a>
  );
}

/** Keep the map search visually separate from an actual park link. */
export function BookingActions({ stop }: { stop: Stop }) {
  if (!stop.bookingUrl) {
    if (stop.status !== 'To book' || stop.isHome) return null;
    return (
      <div className="park-actions">
        <span className="fine">Park to choose</span>
        <a className="park-search" href={parkSearch(stop.place, stop.state)} target="_blank" rel="noopener noreferrer"
          aria-label={`Find caravan parks in ${stop.place} on Google Maps (new tab)`}>Find parks ↗</a>
      </div>
    );
  }
  const backup = stop.status === 'Booked' ? undefined : stop.bookingBackup;
  const kind = stop.stayKind;
  const labels = { Free: 'Free if eligible', Value: 'Low cost', Check: 'Check first', Arrival: 'On arrival', Park: 'Suggested park' };
  return (
    <div className="park-actions">
      {kind && <span className={'stay-type stay-' + kind}>{labels[kind]}</span>}
      {stop.bookingName && <strong className="park-name">{stop.bookingName}</strong>}
      <BookLink stop={stop} compact={!!stop.bookingName} />
      {stop.bookingNote && <div className="fine park-note">
        {stop.bookingNote.split(/(0\d \d{4} \d{4}|04\d{2} \d{3} \d{3})/).map((part, i) =>
          i % 2 ? <a key={i} href={'tel:' + part.replace(/ /g, '')}>{part}</a> : part)}
        {stop.stayRules && <> <a href={stop.stayRules.url} target="_blank" rel="noopener noreferrer">{stop.stayRules.name} ↗</a></>}
      </div>}
      {backup && <a className="park-search backup" href={backup.url} target="_blank" rel="noopener noreferrer">
        Backup · {backup.name} ↗
      </a>}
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
