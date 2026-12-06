#!/usr/bin/env python3
"""
After fetch-trip-photos.py: record each bundled photo's real size, pixel
dimensions and SHA-256 in public/trip-photo-galleries.json, and say where a
re-fetched file came from. Photos copied unchanged from the photo pack keep
their entries as they are. Writes nothing if a photo file is missing.
"""
import hashlib, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, 'public')
MANIFEST = os.path.join(PUBLIC, 'trip-photo-galleries.json')
LOG = os.path.join(ROOT, 'scripts', 'fetch-trip-photos.log.json')


def main():
    from PIL import Image
    man = json.load(open(MANIFEST, encoding='utf-8'))
    log = json.load(open(LOG)) if os.path.exists(LOG) else {'fetched': []}
    source = {e['asset']: e['source'] for e in log.get('fetched', [])}
    missing, changed = [], 0
    for g in man['galleries']:
        for p in g['photos']:
            f = os.path.join(PUBLIC, p['asset'])
            if not os.path.exists(f):
                missing.append(p['asset'])
                continue
            b = open(f, 'rb').read()
            h = hashlib.sha256(b).hexdigest()
            if h == p['sha256']:
                continue  # unchanged from the photo pack
            w, ht = Image.open(f).size
            src = source.get(p['asset'], p['download_url'])
            p.update(asset_bytes=len(b), sha256=h, asset_width=w, asset_height=ht, fetched_from=src)
            note = 'Resized and converted to WebP; no content added or removed.'
            if src != p['download_url']:
                note = ('Downloaded as Wikimedia’s standard-size rendering of the same file (full-size originals are rate-limited '
                        'for cloud downloads), then resized and converted to WebP; no content added or removed.')
            p['modifications'] = note
            changed += 1
    if missing:
        print(f'{len(missing)} photo(s) missing; manifest not changed:', *missing, sep='\n  ')
        sys.exit(1)
    json.dump(man, open(MANIFEST, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'Updated {changed} photo entries; {sum(len(g["photos"]) for g in man["galleries"]) - changed} unchanged from the pack.')


if __name__ == '__main__':
    main()
