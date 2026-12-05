import { useEffect, useRef } from 'react';
import { TripMap } from '../lib/map';
import type { Stop } from '../lib/types';

interface Props {
  stops: Stop[];
  selectedId: string | null;
  currentId: string | null;
  onSelect: (id: string) => void;
  online: boolean;
}

export function MapView({ stops, selectedId, currentId, onSelect, online }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<TripMap | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const fitted = useRef(false);

  useEffect(() => {
    if (!el.current) return;
    const m = new TripMap(el.current, { onSelect: (id) => onSelectRef.current(id) });
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidate());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.destroy();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.setStops(stops);
    m.setSelected(selectedId);
    m.setCurrent(currentId);
    if (!fitted.current && stops.length) {
      m.fitAll();
      fitted.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops]);

  useEffect(() => {
    map.current?.setSelected(selectedId);
    if (selectedId) map.current?.flyToStop(selectedId);
  }, [selectedId]);

  useEffect(() => {
    map.current?.setCurrent(currentId);
  }, [currentId]);

  useEffect(() => {
    map.current?.syncTiles();
  }, [online]);

  return (
    <div className="map-wrap">
      <div ref={el} className="map" role="application" aria-label="Map of the trip route with numbered stops" />
      <button className="map-fit" onClick={() => map.current?.fitAll(true)}>Whole trip</button>
      {online && (
        <p className="map-note"><span>Lines join stops in order: an overview, not road directions.</span></p>
      )}
      {!online && (
        <div className="map-offline-note" role="status">
          Offline: simple outline map only. Detailed map tiles need a connection. Lines join stops in order, not roads.
        </div>
      )}
    </div>
  );
}
