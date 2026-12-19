#!/usr/bin/env python3
"""Collect positive French painting candidates (flowers, landscapes, living animals, people) for visual review."""
import io, json, pathlib, re, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageOps
Image.MAX_IMAGE_PIXELS = 60_000_000
UA = 'VerboArtReview/1.0 (https://github.com/vaku0004/Verbo)'
LEVELS = {'A1': (1650, 1800), 'A2': (1795, 1850), 'B1': (1840, 1885), 'B2': (1860, 1895), 'C1': (1885, 1910)}
QUERIES = ['flowers', 'bouquet', 'roses', 'garden', 'landscape', 'river', 'village', 'meadow', 'harbor', 'spring',
           'summer', 'sheep', 'cows', 'horse', 'girl', 'woman', 'children', 'portrait', 'fruit', 'park']
NEG = re.compile(r"(death|dying|dead|\bmort|tomb|funeral|burial|entomb|lament|piet|deposition|crucif|calvary|passion|martyr|massacre|murder|assassin|kill|execution|guillotin|wound|bless[ée]|corpse|cadavre|skull|vanit|battle|bataille|combat|siege|si[eè]ge|war\b|guerre|attack|soldier|hunt|chasse|gibier|game\b|poach|hare|rabbit|lapin|li[eè]vre|partridge|pheasant|fowl|duck|heron|fish|poisson|herring|oyster|meat|butcher|carcass|slaughter|judith|holofernes|salom|sacrifice|cain|rape|abduct|enl[eè]vement|sabine|suicide|shipwreck|naufrag|storm|temp[eê]te|drown|deluge|plague|hell|enfer|satan|devil|demon|witch|sabbat|temptation|punish|prison|captive|slave|beggar|torture|duel|brigand|nude|naked|\bnu\b|\bnue\b|bather|baigneuse|toilette|venus|leda|bacchan|lion|tiger|wolf|fox|hawk|eagle|cat and|ruin|fire|incendie|night|nuit)", re.I)
PAINT = re.compile(r"\b(oil|huile|watercolou?r|aquarelle|tempera|gouache|pastel|acrylic|encaustic|fresco)\b", re.I)
def get(url, binary=False):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                data = r.read()
            return data if binary else json.loads(data)
        except Exception as e:
            if attempt == 3: raise
            time.sleep(5 * (attempt + 1))
def met(level, lo, hi):
    out = []
    for q in QUERIES:
        try:
            ids = get('https://collectionapi.metmuseum.org/public/collection/v1/search?' + urllib.parse.urlencode(
                {'q': q, 'hasImages': 'true', 'medium': 'Paintings', 'dateBegin': lo, 'dateEnd': hi})).get('objectIDs') or []
        except Exception as e:
            print('met search failed', q, e); continue
        for oid in ids[:60]:
            try: o = get(f'https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}')
            except Exception: continue
            time.sleep(0.15)
            if not (o.get('isPublicDomain') and o.get('primaryImage') and 'French' in (o.get('artistNationality') or '')): continue
            if o.get('classification') != 'Paintings' or not PAINT.search(o.get('medium') or ''): continue
            if not (lo <= (o.get('objectBeginDate') or 0) <= hi): continue
            out.append(dict(identity=f"met:{oid}", title=o['title'], artist=o.get('artistDisplayName') or '', year=o.get('objectDate') or '',
                            medium=o.get('medium'), artworkType='Painting', source='The Metropolitan Museum of Art',
                            url=o.get('objectURL'), license='CC0', download=o['primaryImage'], query=q))
    return out
def cma(level, lo, hi):
    out = []
    for q in QUERIES:
        try:
            d = get('https://openaccess-api.clevelandart.org/api/artworks/?' + urllib.parse.urlencode(
                {'q': q, 'type': 'Painting', 'has_image': 1, 'cc0': 1, 'created_after': lo, 'created_before': hi, 'limit': 60}))
        except Exception as e:
            print('cma search failed', q, e); continue
        for a in d.get('data', []):
            if not any('France' in c for c in (a.get('culture') or [])): continue
            img = ((a.get('images') or {}).get('print') or (a.get('images') or {}).get('web') or {}).get('url')
            if not img or not PAINT.search(a.get('technique') or ''): continue
            creator = (a.get('creators') or [{}])[0].get('description', '')
            out.append(dict(identity=f"cma:{a['id']}", title=a['title'], artist=re.sub(r'\s*\(.*', '', creator), year=a.get('creation_date') or '',
                            medium=a.get('technique'), artworkType='Painting', source='Cleveland Museum of Art',
                            url=a.get('url'), license='CC0', download=img, query=q))
    return out
def main(dest, existing):
    dest = pathlib.Path(dest); have = set()
    for w in json.loads(pathlib.Path(existing).read_text())['byKey'].values():
        m = re.search(r'(met|cma|nga)-(\d+)', w['image'])
        if m: have.add(f'{m[1]}:{m[2]}')
    report = {}
    for level, (lo, hi) in LEVELS.items():
        seen, kept = set(), []
        for w in met(level, lo, hi) + cma(level, lo, hi):
            if w['identity'] in seen or w['identity'] in have or NEG.search(w['title']): continue
            seen.add(w['identity'])
            try:
                with Image.open(io.BytesIO(get(w['download'], binary=True))) as src:
                    im = ImageOps.exif_transpose(src).convert('RGB')
                if max(im.size) < 700: continue
                im.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
                p = dest / level / (w['identity'].replace(':', '-') + '.webp'); p.parent.mkdir(parents=True, exist_ok=True)
                im.save(p, 'WEBP', quality=84, method=6)
                kept.append(dict(w, level=level, review_image=str(p), width=im.size[0], height=im.size[1]))
                print('OK', level, w['identity'], w['title'][:60], flush=True)
            except Exception as e:
                print('FAILED', w['identity'], e, flush=True)
            time.sleep(0.3)
        report[level] = kept
    (dest / 'candidates.json').write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print({k: len(v) for k, v in report.items()})
if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
