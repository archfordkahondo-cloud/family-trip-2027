#!/usr/bin/env python3
"""
Fetch the researched trip photos listed in public/trip-photo-galleries.json and
save them as WebP at public/<asset>.

- Files that already exist (for example copied from the photo pack) are kept.
- A file supplied with --from-dir is used when its SHA-256 matches the manifest.
- Downloads run one at a time with a pause between them, and a 429/503 waits for
  the server's Retry-After before trying the same image again. A failed image is
  reported and left missing: nothing is substituted.

Usage:  python3 scripts/fetch-trip-photos.py [--from-dir DIR] [--delay 2]
Needs Pillow with WebP support.
"""
import argparse, glob, hashlib, io, json, os, re, shutil, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, 'public')
UA = 'FamilyTrip2027PhotoFetch/1.0 (personal, non-commercial trip planner; one-off download)'


def sha(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def get(url: str, max_wait_total: int) -> bytes:
    waited = 0
    attempt = 0
    while True:
        attempt += 1
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and waited < max_wait_total:
                ra = e.headers.get('Retry-After', '')
                wait = int(ra) if ra.isdigit() else min(60 * attempt, 600)
                wait = min(wait, max_wait_total - waited) or 30
                print(f'  {e.code}: waiting {wait}s as asked (Retry-After {ra or "none"})', flush=True)
                time.sleep(wait)
                waited += wait
                continue
            raise
        except urllib.error.URLError:
            if attempt < 4:
                time.sleep(5 * attempt)
                continue
            raise


THUMB_BUCKETS = [960, 1280, 1920]


def candidates(p: dict) -> list:
    """
    URLs to try, best first. Wikimedia limits full-size original downloads from
    shared cloud addresses, so for an original on upload.wikimedia.org the same
    file's standard Wikimedia rendering is tried first (as their 429 response
    asks), at the smallest standard width that is at least the size we ship;
    it is then scaled to the shipped size. The original is the fallback.
    """
    url = p['download_url']
    m = re.match(r'https://upload\.wikimedia\.org/wikipedia/commons/([0-9a-f])/([0-9a-f]{2})/([^/?]+)$', url.split('?')[0])
    if not m or '/thumb/' in url:
        return [url]
    a, ab, name = m.groups()
    for w in THUMB_BUCKETS:
        if p['asset_width'] <= w:
            return [f'https://upload.wikimedia.org/wikipedia/commons/thumb/{a}/{ab}/{name}/{w}px-{name}', url]
    return [url]


def to_webp(raw: bytes, w: int, h: int) -> bytes:
    from PIL import Image, ImageOps
    im = Image.open(io.BytesIO(raw))
    im = ImageOps.exif_transpose(im)
    if im.mode not in ('RGB', 'RGBA'):
        im = im.convert('RGB')
    # Fit inside the pack's asset size; never enlarge, never crop.
    im.thumbnail((w, h), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, 'WEBP', quality=80, method=6)
    return out.getvalue()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--from-dir', action='append', default=[])
    ap.add_argument('--delay', type=float, default=2.0)
    ap.add_argument('--max-wait', type=int, default=3600, help='longest total Retry-After wait per image, seconds')
    a = ap.parse_args()

    man = json.load(open(os.path.join(PUBLIC, 'trip-photo-galleries.json'), encoding='utf-8'))
    photos = [p for g in man['galleries'] for p in g['photos']]
    supplied = {}
    for d in a.from_dir:
        for f in glob.glob(os.path.join(d, '**', '*.webp'), recursive=True):
            supplied[sha(open(f, 'rb').read())] = f

    log = []
    failed = []
    for i, p in enumerate(photos, 1):
        dest = os.path.join(PUBLIC, p['asset'])
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        if os.path.exists(dest):
            continue
        if p['sha256'] in supplied:
            shutil.copyfile(supplied[p['sha256']], dest)
            print(f'[{i}/{len(photos)}] {p["asset"]}: copied from the photo pack (checksum matches)', flush=True)
            log.append({'asset': p['asset'], 'source': 'photo pack', 'sha256': p['sha256']})
            continue
        err = None
        for url in candidates(p):
            print(f'[{i}/{len(photos)}] {p["asset"]} <- {url}', flush=True)
            try:
                raw = get(url, a.max_wait if url == p['download_url'] else 0)
                webp = to_webp(raw, p['asset_width'], p['asset_height'])
                open(dest, 'wb').write(webp)
                log.append({'asset': p['asset'], 'source': url, 'sha256': sha(webp), 'bytes': len(webp)})
                err = None
                break
            except Exception as e:
                err = e
                print(f'  failed: {e}', flush=True)
            finally:
                time.sleep(a.delay)
        if err is not None:  # report, never substitute
            print(f'  FAILED: {err}', flush=True)
            failed.append({'asset': p['asset'], 'url': p['download_url'], 'error': str(err)})

    out = os.path.join(ROOT, 'scripts', 'fetch-trip-photos.log.json')
    prev = json.load(open(out)) if os.path.exists(out) else {'fetched': []}
    prev['fetched'] = prev.get('fetched', []) + log
    prev['failed'] = failed
    json.dump(prev, open(out, 'w'), indent=1)
    missing = [p['asset'] for p in photos if not os.path.exists(os.path.join(PUBLIC, p['asset']))]
    print(f'Done. {len(photos) - len(missing)}/{len(photos)} present; {len(missing)} missing.')
    for m in missing:
        print('  missing:', m)
    sys.exit(1 if missing else 0)


if __name__ == '__main__':
    main()
