import { formatRange } from '../lib/dates';
import type { Gallery } from '../lib/photos';
import { outingDateLabel, summarizeOuting, type OutingSummary, type OutingView, type SavedRoute } from '../lib/outings';

/** Who goes, in words. */
export function outingWho(o: OutingView, s: OutingSummary): string {
  const stays = !o.withParents && o.parentsAtBase ? ' · Lauren’s parents stay at camp' : '';
  if (s.hasFerry && !s.driveLegs) return `${o.withParents ? 'Us and Lauren’s parents, by ferry' : 'Us, by ferry'}; the cars stay at camp${stays}`;
  return `${o.withParents ? 'Our D-Max, with Lauren’s parents’ MU-X following' : 'Our D-Max only'}; caravans stay at camp${stays}`;
}

/** How the route is drawn, and the distance only when it comes from a saved road route. */
export function outingRouteText(s: OutingSummary): string {
  const parts: string[] = [];
  if (s.driveLegs) {
    parts.push(
      s.driveKm != null
        ? `About ${s.driveKm.toLocaleString('en-AU')} km return by road (OpenStreetMap route)`
        : 'Illustrative map line, not a road route; no distance given',
    );
  }
  if (s.hasFerry) parts.push('Ferry line is illustrative; no distance or time given');
  return parts.join('. ');
}

export function DayTripsFromHere({
  outings,
  routes,
  compact = false,
  galleries,
  onOpenGallery,
}: {
  outings: OutingView[];
  routes: Record<string, SavedRoute>;
  compact?: boolean;
  galleries?: Map<string, Gallery>;
  onOpenGallery?: (g: Gallery, place: string, dates: string) => void;
}) {
  if (!outings.length) return null;
  const base = outings[0].base;
  return (
    <section className={`daytrips${compact ? ' compact' : ''}`} aria-label={`Day trips from ${base.place}`}>
      <h3>Day trips from here</h3>
      <ol>
        {outings.map((o) => {
          const s = summarizeOuting(o, routes);
          const places = o.destinations.map((d) => d.name).join(' → ');
          const notes = o.destinations.map((d) => d.notes).filter(Boolean);
          const g = galleries?.get(o.id);
          return (
            <li key={o.id} data-outing={o.id}>
              <div className="daytrip-title">
                <span className={`daytrip-mode mode-${s.hasFerry ? 'ferry' : 'drive'}`} aria-hidden="true">{s.hasFerry ? '⛴' : '🚙'}</span>
                <strong>{o.title}</strong>
              </div>
              <div className="daytrip-line">{places} → back to {base.place}</div>
              <div className="daytrip-line">
                <span className="daytrip-date">{outingDateLabel(o)}</span>
                {!o.date && base.startDay != null && <span className="muted"> (during our stay, {formatRange(base.startDay, base.endDay)})</span>}
              </div>
              <div className="daytrip-line">
                {outingWho(o, s)}
                {o.parentsSetting === null && o.parentsAtBase && !compact && <span className="fine"> (from this stop’s joining column)</span>}
              </div>
              {!compact && <div className="fine">{outingRouteText(s)}.</div>}
              {!compact && notes.length > 0 && <div className="fine">{notes.join(' · ')}</div>}
              {g && onOpenGallery && !compact && (
                <button className="btn btn-small daytrip-photos" onClick={() => onOpenGallery(g, `${g.name} · day trip from ${base.place}`, outingDateLabel(o))}>
                  📷 {g.photos.length} photos
                </button>
              )}
              {g?.research_note && !compact && <div className="fine">{g.research_note}</div>}
              {!compact && o.issues.length > 0 && (
                <div className="issues" role="note"><strong>⚠</strong> {o.issues.join(' ')}</div>
              )}
            </li>
          );
        })}
      </ol>
      {!compact && <p className="fine">Day trips add no nights. No outing dates or bookings are set.</p>}
    </section>
  );
}
