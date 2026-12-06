import { useState } from 'react';
import { photoUrl, type Gallery } from '../lib/photos';

const BASE = import.meta.env.BASE_URL;

/** A stop's photo cover: the first photo, whole, on a soft backdrop, with a "5 photos" button. */
export function PhotoCover({ gallery, label, onOpen }: { gallery: Gallery; label: string; onOpen: () => void }) {
  const p = gallery.photos[0];
  const url = photoUrl(BASE, p);
  const [failed, setFailed] = useState(false);
  return (
    <button className="photo-cover" onClick={onOpen} aria-label={`View ${gallery.photos.length} photos of ${label}`} data-gallery={gallery.id}>
      {!failed && <span className="photo-cover-bg" style={{ backgroundImage: `url("${url}")` }} aria-hidden="true" />}
      {failed ? (
        <span className="photo-cover-missing">{gallery.photos[0].title}: photo not saved on this device</span>
      ) : (
        <img src={url} alt={p.alt || p.title} loading="lazy" decoding="async" width={p.asset_width} height={p.asset_height} onError={() => setFailed(true)} />
      )}
      <span className="photo-cover-badge">📷 {gallery.photos.length} photos</span>
    </button>
  );
}

/** The photo research's visitor ideas: a short note and official links. Ideas only, not bookings. */
export function VisitorIdeas({ gallery }: { gallery: Gallery }) {
  if (!gallery.research_note && !gallery.activity_sources?.length) return null;
  return (
    <div className="visitor-ideas">
      <h3>Visitor ideas</h3>
      {gallery.research_note && <p className="small">{gallery.research_note}</p>}
      {!!gallery.activity_sources?.length && (
        <p className="fine">
          Check before going:{' '}
          {gallery.activity_sources.map((s, k) => (
            <span key={s.url}>
              {k > 0 && ' · '}
              <a href={s.url} target="_blank" rel="noreferrer">{s.title.replace(/\s*\.\.\.$/, '…')}</a>
            </span>
          ))}
        </p>
      )}
      <p className="fine">Photos are destination previews from different dates; activities are ideas, not bookings.</p>
    </div>
  );
}
