import { formatDayLong, plural } from '../lib/dates';
import { dayTripDriving, type OutingView, type SavedRoute } from '../lib/outings';
import type { TripStats } from '../lib/stats';

export function StatsGrid({ stats, large = false }: { stats: TripStats; large?: boolean }) {
  return (
    <div className={`stats-grid${large ? ' large' : ''}`}>
      <div className="stat"><div className="stat-value">{stats.totalNights}</div><div className="stat-label">nights away</div></div>
      <div className="stat"><div className="stat-value">{stats.towingKm.toLocaleString('en-AU')}</div><div className="stat-label">km towing (planned)</div></div>
      <div className="stat">
        <div className="stat-value">{stats.overnightStops}</div>
        <div className="stat-label">overnight stops{stats.hasHome ? ' + home' : ''}</div>
      </div>
      <div className="stat">
        <div className="stat-value">{stats.mustSeesVisited}/{stats.mustSees.length}</div>
        <div className="stat-label">★ must-sees visited</div>
      </div>
    </div>
  );
}

export function DayTripDriving({ outings, routes }: { outings: OutingView[]; routes: Record<string, SavedRoute> }) {
  if (!outings.length) return null;
  const d = dayTripDriving(outings, routes);
  const ferries = outings.filter((o) => o.destinations.some((x) => x.mode === 'ferry')).length;
  return (
    <div className="daytrip-stats">
      <p>
        <strong>{plural(outings.length, 'day trip')}</strong>, no extra nights.
        {d.routed > 0 && <> About <strong>{d.km.toLocaleString('en-AU')} km</strong> of day-trip driving on {plural(d.routed, 'road-routed outing')}.</>}
        {d.unrouted > 0 && <> {plural(d.unrouted, 'outing')} without a road route, so no distance is given.</>}
        {ferries > 0 && <> {plural(ferries, 'ferry outing')}.</>}
      </p>
      <p className="fine">Kept separate from the towing kilometres. Road distances come from OpenStreetMap routes, without our own checking.</p>
    </div>
  );
}

export function StatsView({ stats, outings = [], routes = {} }: { stats: TripStats; outings?: OutingView[]; routes?: Record<string, SavedRoute> }) {
  const max = Math.max(1, ...stats.nightsByState.map((s) => s.nights));
  return (
    <div className="stats-view">
      <StatsGrid stats={stats} />
      {stats.firstDay != null && stats.lastDay != null && (
        <p className="small">{formatDayLong(stats.firstDay)} to {formatDayLong(stats.lastDay)}</p>
      )}
      {outings.length > 0 && (
        <>
          <h3>Day trips</h3>
          <DayTripDriving outings={outings} routes={routes} />
        </>
      )}
      <h3>Bookings</h3>
      <ul className="status-counts">
        <li><span className="badge badge-booked">✓ Booked</span> {stats.booked}</li>
        <li><span className="badge badge-tobook">! To book</span> {stats.toBook}</li>
        <li><span className="badge badge-flexible">~ Flexible</span> {stats.flexible}</li>
        {stats.noStatus > 0 && <li><span className="badge badge-none">? No status</span> {stats.noStatus}</li>}
      </ul>
      <p className="fine">Counts the {stats.overnightStops} overnight stops; the home arrival has no status.</p>
      <h3>Nights per state</h3>
      <table className="state-table">
        <tbody>
          {stats.nightsByState.map((s) => (
            <tr key={s.state}>
              <th scope="row">{s.state}</th>
              <td className="bar-cell">
                <span className="bar" style={{ width: `${(s.nights / max) * 100}%` }} aria-hidden="true" />
              </td>
              <td className="num">{plural(s.nights, 'night')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>★ Must-sees</h3>
      <ul className="mustsee-list">
        {stats.mustSees.map((s) => (
          <li key={s.id}>
            <span aria-hidden="true">{s.visited ? '☑' : '☐'}</span> {s.place}
            <span className="sr-only">{s.visited ? ' (visited)' : ' (not visited yet)'}</span>
          </li>
        ))}
      </ul>
      <p className="fine">A must-see is ticked only when the visited column says Y in the Sheet, not just because its date has passed.</p>
    </div>
  );
}
