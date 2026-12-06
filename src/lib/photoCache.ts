/**
 * Photos saved for offline use, only when someone asks: a versioned Cache
 * Storage cache that the service worker reads (see vite.config.ts). Nothing
 * here runs at start-up except removing caches left by older versions.
 */
export const PHOTO_CACHE = 'trip-photos-v1';
const PHOTO_CACHE_PREFIX = 'trip-photos-';

export function cachesAvailable(): boolean {
  return typeof caches !== 'undefined';
}

/** Remove photo caches from older versions of the app. */
export async function dropOldPhotoCaches(): Promise<void> {
  if (!cachesAvailable()) return;
  for (const k of await caches.keys()) if (k.startsWith(PHOTO_CACHE_PREFIX) && k !== PHOTO_CACHE) await caches.delete(k);
}

/** Absolute URLs of the photos saved on this device. */
export async function savedPhotoUrls(): Promise<Set<string>> {
  if (!cachesAvailable()) return new Set();
  if (!(await caches.has(PHOTO_CACHE))) return new Set();
  const c = await caches.open(PHOTO_CACHE);
  return new Set((await c.keys()).map((r) => r.url));
}

export interface DownloadProgress {
  done: number;
  total: number;
  failed: string[];
}

/**
 * Save photos into the offline cache, a few at a time. Photos already saved
 * are skipped. Failures are collected so they can be retried.
 */
export async function downloadPhotos(urls: string[], onProgress: (p: DownloadProgress) => void, signal?: AbortSignal): Promise<DownloadProgress> {
  const c = await caches.open(PHOTO_CACHE);
  // Ask the browser to keep the saved photos; it may say no, which is fine.
  navigator.storage?.persist?.().catch(() => {});
  const abs = urls.map((u) => new URL(u, location.href).href);
  const have = new Set((await c.keys()).map((r) => r.url));
  const todo = abs.filter((u) => !have.has(u));
  const p: DownloadProgress = { done: abs.length - todo.length, total: abs.length, failed: [] };
  onProgress({ ...p });
  let next = 0;
  const worker = async () => {
    while (next < todo.length && !signal?.aborted) {
      const u = todo[next++];
      try {
        const r = await fetch(u, { cache: 'reload', signal });
        if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) throw new Error(`HTTP ${r.status}`);
        await c.put(u, r);
        p.done++;
      } catch {
        if (!signal?.aborted) p.failed.push(u);
      }
      onProgress({ ...p, failed: [...p.failed] });
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return p;
}

export async function clearSavedPhotos(): Promise<void> {
  if (cachesAvailable()) await caches.delete(PHOTO_CACHE);
}
