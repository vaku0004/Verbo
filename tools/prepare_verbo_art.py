#!/usr/bin/env python3
"""Prepare the verified main Verbo collection from the successful level artifacts."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
from urllib.parse import urlsplit

LEVELS = ('A1', 'A2', 'B1', 'B2', 'C1')
SLOTS = ('present', 'passe', 'imparfait', 'futur', 'conditionnel', 'subjonctif', 'bonus')
FIELDS = ('title', 'artist', 'year', 'medium', 'artworkType', 'source', 'url', 'license', 'image', 'full')
LICENSES = {'public domain', 'cc0', 'pdm'}

def prepare(source, site):
    catalog_source = (site / 'catalog.js').read_text()
    catalog = json.loads(re.search(r'window\.VerboCatalog = (\[[\s\S]*?\]);', catalog_source).group(1))
    expected = {
        level: {f'{verb["word"]}|{slot}' for verb in catalog if verb['level'] == level for slot in SLOTS}
        for level in LEVELS
    }
    if sum(map(len, expected.values())) != 2100:
        raise ValueError('Expected 2,100 main artwork slots in the catalogue.')

    result = {}
    staged = {}
    duplicate_digests = set()
    for level in LEVELS:
        directory = source / f'french-static-{level}'
        manifest = json.loads((directory / 'manifest.json').read_text())
        report = json.loads((directory / 'report.json').read_text())
        entries = manifest['byKey']
        if report['level'] != level or report['errors'] or set(entries) != expected[level]:
            raise ValueError(f'Source archive does not cover every {level} artwork slot.')
        for key, entry in entries.items():
            image = entry['image']
            if entry['level'] != level or not re.fullmatch(rf'artworks/{level}/[A-Za-z0-9_-]+\.webp', image):
                raise ValueError(f'Unexpected image path for {key}.')
            if entry['artworkType'] != 'Painting' or entry['license'].lower() not in LICENSES or urlsplit(entry['url']).scheme != 'https':
                raise ValueError(f'Unexpected type, license or source for {key}.')
            path = directory / image
            data = path.read_bytes()
            if path.is_symlink() or data[:4] != b'RIFF' or data[8:12] != b'WEBP':
                raise ValueError(f'{image} is not a valid local WebP file.')
            digest = hashlib.sha256(data).hexdigest()
            if len(data) != entry['bytes'] or digest != entry['sha256']:
                raise ValueError(f'{image} does not match the verified archive.')
            if image in staged or digest in duplicate_digests:
                raise ValueError(f'Duplicate artwork file for {key}.')
            staged[image] = path
            duplicate_digests.add(digest)
            result[key] = {field: entry[field] for field in FIELDS if field in entry}
            result[key]['full'] = image
        print(f'{level}: verified {len(entries)} artwork files')

    previous_manifest = site / 'art-collection.json'
    if previous_manifest.exists():
        existing = json.loads(previous_manifest.read_text())['byKey']
        if any(result.get(key, {}).get('image') != entry['image'] for key, entry in existing.items()):
            raise ValueError('The import would change an already published artwork assignment.')
    for name, source_path in staged.items():
        destination = site / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source_path, destination)
    manifest = {'schema': 2, 'byKey': result}
    (site / 'art-collection.json').write_text(json.dumps(manifest, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'Prepared {len(result)} main artwork files for publication.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('site', type=Path)
    args = parser.parse_args()
    prepare(args.source, args.site)
