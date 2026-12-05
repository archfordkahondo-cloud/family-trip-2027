import type { Stop } from '../lib/types';

const INFO: Record<string, { cls: string; icon: string; label: string }> = {
  Booked: { cls: 'booked', icon: '✓', label: 'Booked' },
  'To book': { cls: 'tobook', icon: '!', label: 'To book' },
  Flexible: { cls: 'flexible', icon: '~', label: 'Flexible' },
  '': { cls: 'none', icon: '?', label: 'No status' },
};

/** Status is always shown as text and a symbol, never by colour alone. */
export function StatusBadge({ stop }: { stop: Stop }) {
  if (stop.isHome) return <span className="badge badge-home"><span aria-hidden="true">⌂</span> Home</span>;
  const i = INFO[stop.status] ?? INFO[''];
  return (
    <span className={`badge badge-${i.cls}`}>
      <span aria-hidden="true">{i.icon}</span> {i.label}
    </span>
  );
}

export function MustSee({ stop }: { stop: Stop }) {
  if (!stop.mustSee) return null;
  return (
    <span className="must-see" title={stop.visited ? 'Must-see, visited' : 'Must-see'}>
      <span aria-hidden="true">★</span>
      <span className="sr-only">Must-see{stop.visited ? ', visited' : ''}</span>
    </span>
  );
}
