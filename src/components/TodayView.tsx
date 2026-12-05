import { formatDayLong, formatRange, plural } from '../lib/dates';
import type { TodayInfo } from '../lib/today';
import type { Stop } from '../lib/types';

function StopLink({ stop, onSelect }: { stop: Stop; onSelect: (id: string) => void }) {
  return <button className="link-btn strong" onClick={() => onSelect(stop.id)}>{stop.place}</button>;
}

export function TodayView({ info, today, onSelect }: { info: TodayInfo; today: number; onSelect: (id: string) => void }) {
  return (
    <div className="today-view">
      <p className="muted small">Today on this device: {formatDayLong(today)}</p>
      {info.phase === 'empty' && <p>No dated stops yet.</p>}
      {info.phase === 'before' && (
        <div className="big-card">
          <div className="big-number">{info.daysToGo}</div>
          <div className="big-label">{info.daysToGo === 1 ? 'day' : 'days'} until we leave</div>
          <p>
            Departure: <strong>{formatDayLong(info.first.startDay!)}</strong>
            <br />First night: <StopLink stop={info.first} onSelect={onSelect} />
          </p>
        </div>
      )}
      {info.phase === 'during' && (
        <div className="big-card current">
          <div className="big-label">We're at</div>
          <div className="big-place"><StopLink stop={info.current} onSelect={onSelect} /></div>
          <p>
            Night {info.nightNumber} of {info.current.nights} · {formatRange(info.current.startDay, info.current.endDay)}
          </p>
          {info.next && info.daysToNext != null && (
            <p className="next-line">
              Next stop{' '}
              {info.daysToNext <= 0 ? 'today' : info.daysToNext === 1 ? 'tomorrow' : `in ${info.daysToNext} days`}:{' '}
              <StopLink stop={info.next} onSelect={onSelect} />
              {info.next.driveKm != null && <span className="muted"> · {info.next.driveKm} km, about {info.next.driveHrs} h driving</span>}
            </p>
          )}
        </div>
      )}
      {info.phase === 'between' && (
        <div className="big-card">
          <div className="big-label">Between stops</div>
          <p>Next stop in {plural(info.daysToNext, 'day')}: <StopLink stop={info.next} onSelect={onSelect} /></p>
          <p className="muted small">There is a gap in the dates here. Check the Sheet.</p>
        </div>
      )}
      {info.phase === 'complete' && (
        <div className="big-card">
          <div className="big-place">Trip complete 🎉</div>
          <p>{info.home ? <>Home since {formatDayLong(info.home.startDay!)}.</> : 'All stops are in the past.'}</p>
        </div>
      )}
      <p className="fine">
        Uses calendar dates from the Sheet and this device's own date. Arrival day counts as the first night; the departure day
        belongs to the next stop.
      </p>
    </div>
  );
}
