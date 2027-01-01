import type React from 'react';
import { deviceTimeLabel, groupBookings, reminderState, parseReminder } from '../lib/bookings';
import { formatRange } from '../lib/dates';
import type { Stop } from '../lib/types';
import { MustSee, StatusBadge } from './StatusBadge';
import { ReminderText } from './ReminderText';
import { BookLink } from './StopCard';

function Row({ stop, onSelect, extra }: { stop: Stop; onSelect: (id: string) => void; extra?: React.ReactNode }) {
  const r = parseReminder(stop.bookBy);
  const state = reminderState(r);
  const local = deviceTimeLabel(r);
  return (
    <li className={`booking-row state-${state}`}>
      <button className="booking-btn" onClick={() => onSelect(stop.id)}>
        <span className="booking-main">
          <span className="stop-name">{stop.index}. {stop.place} <MustSee stop={stop} /></span>
          <span className="stop-sub">{formatRange(stop.startDay, stop.endDay)}</span>
        </span>
        <span className="booking-side">
          {stop.bookBy ? <ReminderText reminder={r} state={state} /> : <span className="muted">No reminder</span>}
          {local && <span className="fine">This device: {local}</span>}
          {extra}
        </span>
      </button>
      {stop.bookingUrl && <div className="booking-link-row"><BookLink stop={stop} /></div>}
    </li>
  );
}

export function BookingsView({ stops, onSelect }: { stops: Stop[]; onSelect: (id: string) => void }) {
  const g = groupBookings(stops);
  const toBookCount = g.now.length + g.exact.length + g.month.length + g.note.length + g.none.length;
  return (
    <div className="bookings-view">
      <p className="fine">
        "Book by" values are our own planning reminders, copied exactly from the Sheet. They are not confirmed booking opening
        times. Times marked AEST are Queensland time, which is 2 hours ahead of WA.
      </p>
      <p className="fine">
        "Book ↗" opens the official booking page in a new tab. Add or change a link with the Sheet's optional
        booking_url column.
      </p>
      <h3>To book <span className="muted">({toBookCount})</span></h3>
      {g.now.length > 0 && (
        <section className="booking-group now">
          <h4>⚡ Book now</h4>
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
            {s.bookingUrl && <div className="booking-link-row"><BookLink stop={s} /></div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
