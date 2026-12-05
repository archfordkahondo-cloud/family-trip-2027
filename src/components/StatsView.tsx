import { formatDayLong, plural } from '../lib/dates';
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

export function StatsView({ stats }: { stats: TripStats }) {
  const max = Math.max(1, ...stats.nightsByState.map((s) => s.nights));
  return (
    <div className="stats-view">
      <StatsGrid stats={stats} />
      {stats.firstDay != null && stats.lastDay != null && (
        <p className="small">{formatDayLong(stats.firstDay)} to {formatDayLong(stats.lastDay)}</p>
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
