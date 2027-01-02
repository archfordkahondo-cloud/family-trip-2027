import type React from 'react';
import { deviceTimeLabel, groupBookings, reminderState, parseReminder } from '../lib/bookings';
import { formatRange, plural } from '../lib/dates';
import type { Stop } from '../lib/types';
import { MustSee, StatusBadge } from './StatusBadge';
import { ReminderText } from './ReminderText';
import { BookingActions, bookingAction } from './StopCard';

function Row({ stop, onSelect, extra }: { stop: Stop; onSelect: (id: string) => void; extra?: React.ReactNode }) {
  const r = parseReminder(stop.bookBy);
  const state = reminderState(r);
  const local = deviceTimeLabel(r);
  const heading = (
    <>
      <span className="booking-main">
        <span className="stop-name">{stop.index}. {stop.place} <MustSee stop={stop} /></span>
        <span className="stop-sub">{formatRange(stop.startDay, stop.endDay)}{stop.nights > 0 && ` · ${plural(stop.nights, 'night')}`}</span>
      </span>
      <span className="booking-side">
        {stop.bookBy ? <ReminderText reminder={r} state={state} /> : <span className="muted">{stop.status === 'Flexible' ? 'Flexible' : 'No reminder'}</span>}
        {local && <span className="fine">This device: {local}</span>}
        {extra}
      </span>
    </>
  );
  return (
    <li data-stop={stop.id} className={`booking-row state-${state}`}>
      {stop.bookingUrl
        ? <a className="booking-btn" href={bookingAction(stop).href} rel="noreferrer">{heading}</a>
        : <button className="booking-btn" onClick={() => onSelect(stop.id)}>{heading}</button>}
      <div className="booking-link-row">
        <BookingActions stop={stop} />
        <button className="stay-tool trip-details" onClick={() => onSelect(stop.id)}>Trip details · {stop.place}</button>
      </div>
    </li>
  );
}

export function BookingsView({ stops, onSelect }: { stops: Stop[]; onSelect: (id: string) => void }) {
  const g = groupBookings(stops);
  const choices = stops.filter(s => !s.isHome && s.status !== 'Booked');
  const groups = [
    { title: 'Free camps', rows: choices.filter(s => s.stayKind === 'Free') },
    { title: 'Low-cost stays', rows: choices.filter(s => s.stayKind === 'Value') },
    { title: 'Other flexible stays', rows: choices.filter(s => s.status === 'Flexible' && s.stayKind !== 'Free' && s.stayKind !== 'Value') },
  ];
  const linked = stops.filter(s => !s.isHome && s.status === 'To book' && s.bookingUrl).length;
  const toBookCount = g.now.length + g.exact.length + g.month.length + g.note.length + g.none.length;
  return (
    <div className="bookings-view">
      {toBookCount > 0 && <div className="booking-overview">
        <strong>Book a stay</strong><span>{linked} of {toBookCount} with links</span>
        {linked < toBookCount && <span>{toBookCount - linked} without a link</span>}
      </div>}
      <p className="fine">Tap <strong>Book now</strong> to open the operator’s site. Check dates, guests and van length there.
        If it won’t open, copy the link into your browser.</p>
      {groups.some(group => group.rows.length > 0) && <section className="stay-planner" aria-label="Stay options">
        <h3>Stay options</h3>
        <p className="fine">Check water and waste rules for both vans. Prices and access can change. Stops marked “To book” also appear in the reminder list.</p>
        {groups.map(({ title, rows }) => rows.length > 0 && (
          <details className="booking-group" key={title}>
            <summary>{title} · {plural(rows.length, 'stop')} · {plural(rows.reduce((sum, s) => sum + s.nights, 0), 'night')}</summary>
            <ul>{rows.map(s => <Row key={s.id} stop={s} onSelect={onSelect} />)}</ul>
          </details>
        ))}
      </section>}
      <h3>To book <span className="muted">({toBookCount})</span></h3>
      {g.now.length > 0 && (
        <section className="booking-group now">
          <h4>⚡ Priority stops</h4>
          <ul>{g.now.map((s) => <Row key={s.id} stop={s} onSelect={onSelect} />)}</ul>
        </section>
      )}
      {g.exact.length > 0 && (
        <section className="booking-group">
          <h4>Reminders with a date</h4>
          <ul>{g.exact.map(({ stop }) => <Row key={stop.id} stop={stop} onSelect={onSelect} />)}</ul>
        </section>
      )}
      {g.month.length > 0 && (
        <section className="booking-group">
          <h4>Reminders with a month only</h4>
          <p className="fine">No exact day was given, so these are never marked overdue.</p>
          <ul>{g.month.map(({ stop }) => <Row key={stop.id} stop={stop} onSelect={onSelect} />)}</ul>
        </section>
      )}
      {g.note.length > 0 && (
        <section className="booking-group">
          <h4>Other reminder notes</h4>
          <ul>{g.note.map((s) => <Row key={s.id} stop={s} onSelect={onSelect} />)}</ul>
        </section>
      )}
      {g.none.length > 0 && (
        <section className="booking-group">
          <h4>No reminder set</h4>
          <ul>{g.none.map((s) => <Row key={s.id} stop={s} onSelect={onSelect} />)}</ul>
        </section>
      )}
      {toBookCount === 0 && <p className="empty">Nothing marked "To book". 🎉</p>}

      <h3>Booked <span className="muted">({g.booked.length})</span></h3>
      {g.booked.length === 0 && <p className="empty">Nothing booked yet.</p>}
      <ul className="booked-list">
        {g.booked.map((s) => (
          <li key={s.id}>
            <button className="booking-btn" onClick={() => onSelect(s.id)}>
              <span className="booking-main">
                <span className="stop-name">{s.index}. {s.place} <MustSee stop={s} /></span>
                <span className="stop-sub">{formatRange(s.startDay, s.endDay)}</span>
              </span>
              <span className="booking-side">
                <StatusBadge stop={s} />
                <span className="small">Ref: {s.bookingRef || <span className="muted">not in public data</span>}</span>
              </span>
            </button>
            {s.bookingUrl && <div className="booking-link-row"><BookingActions stop={s} /></div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
