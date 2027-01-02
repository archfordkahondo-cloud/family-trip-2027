import { useEffect, useMemo, useRef } from 'react';
import { formatRange, plural } from '../lib/dates';
import { regionRuns } from '../lib/regions';
import type { Stop } from '../lib/types';
import { BookLink } from './StopCard';
import { MustSee, StatusBadge } from './StatusBadge';

export interface Filters {
  status: 'all' | 'Booked' | 'To book' | 'Flexible';
  mustSee: boolean;
  region: string;
}
export const DEFAULT_FILTERS: Filters = { status: 'all', mustSee: false, region: 'all' };

interface Props {
  stops: Stop[];
  filters: Filters;
  setFilters: (f: Filters) => void;
  selectedId: string | null;
  currentId: string | null;
  onSelect: (id: string) => void;
}

export function StopList({ stops, filters, setFilters, selectedId, currentId, onSelect }: Props) {
  const regions = useMemo(() => [...new Set(stops.map((s) => s.region))], [stops]);
  const filtered = stops.filter(
    (s) =>
      (filters.status === 'all' || s.status === filters.status) &&
      (!filters.mustSee || s.mustSee) &&
      (filters.region === 'all' || s.region === filters.region),
  );
  const groups = regionRuns(filtered);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    listRef.current?.querySelector(`[data-id="${CSS.escape(selectedId)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);
  const active = filters.status !== 'all' || filters.mustSee || filters.region !== 'all';

  return (
    <div className="stop-list" ref={listRef}>
      <div className="filters" role="group" aria-label="Filter stops">
        <label>
          <span>Status</span>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value as Filters['status'] })}>
            <option value="all">All</option>
            <option value="Booked">✓ Booked</option>
            <option value="To book">! To book</option>
            <option value="Flexible">~ Flexible</option>
          </select>
        </label>
        <label>
          <span>Region</span>
          <select value={filters.region} onChange={(e) => setFilters({ ...filters, region: e.target.value })}>
            <option value="all">All regions</option>
            {regions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={filters.mustSee} onChange={(e) => setFilters({ ...filters, mustSee: e.target.checked })} />
          <span>★ Must-see only</span>
        </label>
        {active && <button className="link-btn" onClick={() => setFilters(DEFAULT_FILTERS)}>Clear filters</button>}
      </div>
      <p className="muted small" aria-live="polite">
        Showing {filtered.length} of {stops.length} rows{stops.some((s) => s.isHome) ? ' (includes the final home arrival)' : ''}.
      </p>
      {groups.length === 0 && <p className="empty">No stops match these filters.</p>}
      {groups.map((g) => (
        <section key={g.key} className="region-group">
          <h3 className="region-title">
            {g.title} <span className="muted">· {plural(g.stops.reduce((n, s) => n + s.nights, 0), 'night')}</span>
          </h3>
          <ul>
            {g.stops.map((s) => (
              <li key={s.id} className="stop-choice">
                <button
                  data-id={s.id}
                  className={`stop-row${selectedId === s.id ? ' selected' : ''}${currentId === s.id ? ' current' : ''}`}
                  onClick={() => onSelect(s.id)}
                  aria-current={currentId === s.id ? 'location' : undefined}
                  aria-pressed={selectedId === s.id}
                >
                  <span className={`stop-num num-${s.isHome ? 'home' : s.status.replace(' ', '').toLowerCase() || 'none'}`} aria-hidden="true">
                    {s.isHome ? '⌂' : s.index}
                  </span>
                  <span className="stop-main">
                    <span className="stop-name">
                      {s.place} <MustSee stop={s} />
                      {s.mustSee && s.visited && <span className="visited-tag">✓ visited</span>}
                      {s.issues.length > 0 && <span className="warn-tag" title={s.issues.join('\n')}>⚠</span>}
                    </span>
                    <span className="stop-sub">
                      {formatRange(s.startDay, s.endDay)}
                      {!s.isHome && ` · ${plural(s.nights, 'night')}`}
                      {currentId === s.id && <strong className="today-tag"> · Today</strong>}
                    </span>
                  </span>
                  <StatusBadge stop={s} />
                </button>
                {s.bookingUrl && !s.isHome && <BookLink stop={s} compact />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
