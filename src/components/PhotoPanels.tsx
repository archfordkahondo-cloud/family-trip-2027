import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cachesAvailable, clearSavedPhotos, downloadPhotos, savedPhotoUrls, type DownloadProgress } from '../lib/photoCache';
import { formatMB, galleryBytes, photoGroups, photoUrl, type Gallery, type PhotoManifest } from '../lib/photos';
import { PhotoCreditText } from './PhotoGallery';

const BASE = import.meta.env.BASE_URL;

function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
}

function Sheet({ title, onClose, children, label }: { title: string; onClose: () => void; children: React.ReactNode; label: string }) {
  useEscape(onClose);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

/** Every photo's title, creator, licence and source. */
export function PhotoCredits({ manifest, onClose }: { manifest: PhotoManifest; onClose: () => void }) {
  return (
    <Sheet title="Photo credits" label="Photo credits" onClose={onClose}>
      <p className="small">
        Destination previews from Wikimedia Commons and Flickr, used under the licences shown. Photos were taken on different dates, so
        they aren’t a promise of conditions or facilities in 2027. Activities are visitor ideas, not bookings. Research checked{' '}
        {manifest.researched_on || 'before the trip'}.
      </p>
      {manifest.galleries.map((g) => (
        <section key={g.id} className="credits-gallery">
          <h3>{g.name}</h3>
          <ol>
            {g.photos.map((p) => (
              <li key={p.id}>
                <strong>{p.title}</strong>: <PhotoCreditText p={p} />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </Sheet>
  );
}

type RowState = { busy: boolean; progress: DownloadProgress | null };

/** Download photo galleries for offline use, by region or for the whole main trip. */
export function PhotoDownloads({ manifest, onClose, onCredits }: { manifest: PhotoManifest; onClose: () => void; onCredits: () => void }) {
  const groups = photoGroups(manifest);
  const all: Gallery[] = manifest.galleries;
  const [saved, setSaved] = useState<Set<string> | null>(null);
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [msg, setMsg] = useState('');
  const abort = useRef<AbortController | null>(null);
  const ok = cachesAvailable();

  const urlsOf = (gs: Gallery[]) => gs.flatMap((g) => g.photos.map((p) => new URL(photoUrl(BASE, p), location.href).href));
  const refresh = useCallback(() => savedPhotoUrls().then(setSaved).catch(() => setSaved(new Set())), []);
  useEffect(() => {
    refresh();
    return () => abort.current?.abort();
  }, [refresh]);

  const run = async (key: string, gs: Gallery[], only?: string[]) => {
    setMsg('');
    abort.current = new AbortController();
    setRows((r) => ({ ...r, [key]: { busy: true, progress: null } }));
    try {
      const p = await downloadPhotos(only ?? urlsOf(gs), (progress) => setRows((r) => ({ ...r, [key]: { busy: true, progress } })), abort.current.signal);
      setRows((r) => ({ ...r, [key]: { busy: false, progress: p } }));
      if (p.failed.length) setMsg(`${p.failed.length} photo${p.failed.length > 1 ? 's' : ''} didn’t download. Check the connection and press Retry.`);
    } catch (e) {
      setRows((r) => ({ ...r, [key]: { busy: false, progress: null } }));
      setMsg(`Couldn’t save photos on this device: ${String(e)}`);
    }
    refresh();
  };

  const busy = Object.values(rows).some((r) => r.busy);
  const row = (key: string, title: string, gs: Gallery[], main = false) => {
    const urls = urlsOf(gs);
    const have = saved ? urls.filter((u) => saved.has(u)).length : 0;
    const st = rows[key];
    const failed = st && !st.busy ? st.progress?.failed ?? [] : [];
    const p = st?.busy ? st.progress : null;
    return (
      <li key={key} className={`dl-row${main ? ' dl-main' : ''}`} data-region={key}>
        <div className="dl-name">
          <strong>{title}</strong>
          <span className="small muted">
            {gs.length} galler{gs.length === 1 ? 'y' : 'ies'} · {urls.length} photos · {formatMB(galleryBytes(gs))}
          </span>
        </div>
        <div className="dl-state small" aria-live="polite">
          {p ? `${p.done} / ${p.total}` : saved ? (have === urls.length ? '✓ Saved' : have ? `${have} / ${urls.length} saved` : 'Not saved') : '…'}
        </div>
        {p && <progress className="dl-bar" max={p.total} value={p.done} aria-label={`${title} download progress`} />}
        <div className="dl-actions">
          {failed.length > 0 ? (
            <button className="btn" disabled={busy} onClick={() => run(key, gs, failed)}>↻ Retry {failed.length}</button>
          ) : (
            <button className="btn" disabled={busy || !ok || (saved != null && have === urls.length)} onClick={() => run(key, gs)}>
              ⤓ Download
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <Sheet title="Photos for offline use" label="Photos for offline use" onClose={onClose}>
      <p className="small">
        Photos load from this site as you view them. To see them with no signal, download a region or the whole main trip. They’re saved
        on this device only; the itinerary works offline either way.
      </p>
      {!ok && <p className="banner banner-error">This browser can’t save photos for offline use.</p>}
      <ul className="dl-list">
        {row('all', 'Whole main trip', all, true)}
        {groups.map((g) => row(g.key, g.title, g.galleries))}
      </ul>
      {msg && <p className="banner banner-error" role="alert">{msg}</p>}
      <div className="dl-foot">
        <button
          className="btn"
          disabled={busy || !ok || !saved?.size}
          onClick={async () => {
            await clearSavedPhotos();
            setRows({});
            setMsg('Downloaded photos cleared from this device.');
            refresh();
          }}
        >
          🗑 Clear downloaded photos
        </button>
        {busy && <button className="btn" onClick={() => abort.current?.abort()}>Stop</button>}
        <button className="btn" onClick={onCredits}>Photo credits</button>
      </div>
    </Sheet>
  );
}
