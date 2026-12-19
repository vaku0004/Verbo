#!/usr/bin/env python3
"""Build a candidate fixed Verbo art catalog and audit; never overwrites live data."""
import math, argparse, csv, io, hashlib, collections, urllib.error, concurrent.futures, html, json, pathlib, re, time, unicodedata, urllib.request, urllib.parse
from PIL import Image
ROOT=pathlib.Path(__file__).resolve().parents[1]
LEVELS=json.loads((ROOT/'art-french-levels.json').read_text())
CATALOG=json.loads(re.search(r'window\.VerboCatalog = (\[[\s\S]*?\]);',(ROOT/'catalog.js').read_text()).group(1))
IDS=['present','passe','imparfait','futur','conditionnel','subjonctif','bonus']
UA='VerboArtAudit/1.0 (https://github.com/vaku0004/Verbo; public-domain educational catalogue)'
def norm(s):
    return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',str(s or '')).encode('ascii','ignore').decode().lower()).strip()
def plain(s): return html.unescape(re.sub(r'<[^>]+>',' ',str(s or ''))).strip()
def safe(s):
    return not re.search(r'\b(nude|naked|nu|nue|baigneuse|bather|toilette|massacre|execution|martyr|dead|death|dying|mort de|la mort|lit de mort|deathbed|corpse|cadavre|guillotined|wounded|blesse|suicide|rape|viol|battle|bataille|combat|siege|murder|assassination|assassinat|crucifixion|descente de croix|entombment|tombeau|funeral|funerailles|hunt|hunting|chasse|battue|gibier|hare|hares|rabbit|rabbits|lievre|lapin|pheasant|partridge|fowl|vanneau|heron|herring|harengs|grondins|fish|meat|judith|holofernes|salome|sabine|abduction|enlevement|shipwreck|shipwrecked|naufrage|wreck|duel|captive|slave|brigands|poacher|witches|sabbat|prometheus|mazeppa|ghost)\b',norm(s),re.I)
EXCLUDED_ART = re.compile(r'\b(tapestr(?:y|ies)|gobelins?|gobelin|tapisserie|textile|woven|weaving|embroidery|needlework|carpet|rug|sculpture|statue|statuette|bronze|ceramic|porcelain|faience|pottery|engraving|etching|lithograph|woodcut|printmaking|gravure|estampe|photograph|photography|photo|drawing|dessin|sketch|esquisse|pencil|graphite|charcoal|fusain|crayon|furniture|decorative arts|frame|framed|detail|fragment|crop|cropped|reverse|verso|reproduction|replica|copy after)\b',re.I)
PAINTING_MEDIA = re.compile(r'\b(oil|huile|watercolou?r|aquarelle|tempera|gouache|pastel|acrylic|acrylique|encaustic|fresco|fresque|distemper|detrempe|egg tempera)\b',re.I)
def allowed_painting(kind, medium, title, filename=''):
    return norm(kind)=='painting' and bool(PAINTING_MEDIA.search(norm(medium))) and not EXCLUDED_ART.search(norm(' '.join(str(x or '') for x in (kind,medium,title,filename)))) and safe(title)
def commons_painting(value,title,filename):
    medium=value('Medium') or value('Technique')
    kind=value('ObjectType')
    if not (norm(kind) in ('painting','peinture','tableau','watercolor','watercolour','aquarelle','pastel','gouache','tempera') or (not kind and PAINTING_MEDIA.search(norm(medium)))):return None
    if not allowed_painting('Painting',medium,title,filename):return None
    if EXCLUDED_ART.search(norm(re.sub(r'Paintings by [^|]+','',value('Categories'),flags=re.I))):return None
    return medium
def get(url,params):
    req=urllib.request.Request(url+('?' + urllib.parse.urlencode(params) if params else ''),headers={'User-Agent':UA,'Accept':'application/json'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=35) as r:return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code not in (429,500,502,503,504) or attempt==2:raise
            time.sleep(2**attempt)
        except Exception:
            if attempt==2:raise
            time.sleep(2**attempt)
def chicago(artist,errors):
    out=[]
    for page in range(1,11):
        try:
            d=get('https://api.artic.edu/api/v1/artworks/search',{'q':artist,'limit':100,'page':page,'fields':'id,title,artist_title,artist_display,image_id,is_public_domain,artwork_type_title,medium_display,date_display,date_start,date_end'})
        except Exception as e:errors.append(str(e));break
        for a in d.get('data',[]):
            if not(a.get('is_public_domain') and a.get('image_id') and norm(a.get('artist_title'))==norm(artist) and allowed_painting(a.get('artwork_type_title'),a.get('medium_display'),a.get('title'))):continue
            image=d.get('config',{}).get('iiif_url','https://www.artic.edu/iiif/2')+'/'+a['image_id']
            out.append(dict(image=image+'/full/843,/0/default.jpg',full=image+'/full/full/0/default.jpg',title=a['title'],medium=a.get('medium_display'),artworkType='Painting',artist=artist,year=a.get('date_display'),source='Art Institute of Chicago',url='https://www.artic.edu/artworks/'+str(a['id']),license='CC0',identity='aic:'+str(a['id'])))
        if page>=d.get('pagination',{}).get('total_pages',1):break
    return out
def commons(artist,errors):
    out=[]; cont={}
    for page in range(15):
        try:
            d=get('https://commons.wikimedia.org/w/api.php',dict(action='query',generator='search',gsrsearch='filetype:bitmap deepcat:"Paintings by '+artist+'"',gsrnamespace=6,gsrlimit=50,prop='imageinfo',iiprop='url|size|sha1|extmetadata',iiurlwidth=800,format='json',**cont))
        except Exception as e:errors.append(str(e));break
        for p in d.get('query',{}).get('pages',{}).values():
            i=(p.get('imageinfo') or [{}])[0];m=i.get('extmetadata',{})
            value=lambda k:plain(m.get(k,{}).get('value',''))
            title=value('ObjectName') or p.get('title','').removeprefix('File:')
            medium=commons_painting(value,title,p.get('title',''))
            if not(medium and i.get('thumburl') and i.get('width',0)>=800 and i.get('height',0)>=500 and norm(artist) in norm(value('Artist')) and value('LicenseShortName') in ('Public domain','CC0','PDM') and safe(title)):continue
            out.append(dict(image=i['thumburl'],full=i['url'],title=title,medium=medium,artworkType='Painting',artist=artist,year=value('DateTimeOriginal'),source='Wikimedia Commons',url=i['descriptionurl'],license=value('LicenseShortName'),identity='commons:'+str(p['pageid']),sha1=i.get('sha1'),width=i['width'],height=i['height']))
        cont=d.get('continue',{})
        if not cont:break
        time.sleep(.2)
    return out
def met(artist,errors):
    out=[]
    try:
        ids=[]
        for offset in range(0,300,100):
            d=get('https://collectionapi.metmuseum.org/public/collection/v1.1/search',{'q':artist,'artistOrCulture':'true','hasImages':'true','offset':offset,'limit':100})
            ids.extend(d.get('objectIDs') or [])
            if offset+100>=d.get('total',0):break
    except Exception as e:errors.append('Met search: '+str(e));return out
    for oid in ids:
        try:
            a=get('https://collectionapi.metmuseum.org/public/collection/v1/objects/'+str(oid),{})
        except Exception as e:errors.append('Met object '+str(oid)+': '+str(e));continue
        if not (a.get('isPublicDomain') and a.get('primaryImageSmall') and norm(a.get('artistDisplayName'))==norm(artist) and allowed_painting(a.get('objectName'),a.get('medium'),a.get('title'))):continue
        out.append(dict(image=a['primaryImageSmall'],full=a.get('primaryImage') or a['primaryImageSmall'],title=a['title'],medium=a['medium'],artworkType='Painting',artist=artist,year=a.get('objectDate'),source='The Metropolitan Museum of Art',url=a['objectURL'],license='CC0',identity='met:'+str(oid)))
    return out
def nga_bulk(artists):
    """One download per table; use only unrestricted primary images."""
    base='https://raw.githubusercontent.com/NationalGalleryOfArt/opendata/main/data/'
    def rows(name):
        req=urllib.request.Request(base+name+'.csv',headers={'User-Agent':UA})
        with urllib.request.urlopen(req,timeout=120) as r:
            reader=csv.DictReader(io.TextIOWrapper(r,encoding='utf-8-sig',newline=''))
            for row in reader:yield {k.lower():v for k,v in row.items() if k}
    images={}
    for p in rows('published_images'):
        if p.get('openaccess')!='1' or p.get('viewtype','').lower()!='primary' or not p.get('iiifurl'):continue
        images.setdefault(p.get('depictstmsobjectid'),p)
    names={norm(a):a for a in artists}
    aliases={'joseph mallord william turner':'j m w turner','jean baptiste camille corot':'jean baptiste camille corot','vincent van gogh':'vincent van gogh'}
    result=collections.defaultdict(list)
    for a in rows('objects'):
        name=norm(a.get('attribution')); artist=names.get(aliases.get(name,name))
        oid=a.get('objectid');im=images.get(oid)
        if not (artist and im and allowed_painting(a.get('classification'),a.get('medium'),a.get('title'))):continue
        baseimg=im['iiifurl'].rstrip('/')
        result[artist].append(dict(image=baseimg+'/full/!1000,1000/0/default.jpg',full=baseimg+'/full/full/0/default.jpg',title=a['title'],artist=artist,medium=a['medium'],artworkType='Painting',year=a.get('displaydate'),source='National Gallery of Art',url='https://www.nga.gov/artworks/'+oid,license='Public domain',identity='nga:'+oid))
    return result

def cleveland(artist,errors):
    out=[]
    for skip in range(0,1000,100):
        try:
            d=get('https://openaccess-api.clevelandart.org/api/artworks/',{'artists':artist,'type':'Painting','cc0':1,'has_image':1,'limit':100,'skip':skip})
        except Exception as e:errors.append('Cleveland: '+str(e));break
        for a in d.get('data',[]):
            creators=a.get('creators') or []
            matches=[c for c in creators if norm(re.split(r'\s+\(',c.get('description') or '')[0])==norm(artist) and not c.get('qualifier') and norm(c.get('role')) in ('artist','painter')]
            image=(a.get('images') or {}).get('web') or {}
            if len(creators)!=1 or not matches or a.get('share_license_status')!='CC0' or not image.get('url') or not allowed_painting(a.get('type'),a.get('technique'),a.get('title')):continue
            out.append(dict(image=image['url'],full=image['url'],title=a['title'],artist=artist,medium=a['technique'],artworkType='Painting',year=a.get('creation_date'),source='Cleveland Museum of Art',url=a['url'],license='CC0',identity='cma:'+str(a['id'])))
        if skip+100>=d.get('info',{}).get('total',0):break
        time.sleep(.5)
    return out

def wikidata_bulk(artists,errors):
    """Exact artist entity, painting type and material, plus independent Commons file rights."""
    result=collections.defaultdict(list)
    ids={}
    for artist in artists:
        try:
            d=get('https://www.wikidata.org/w/api.php',{'action':'wbsearchentities','search':artist,'language':'en','type':'item','limit':8,'format':'json'})
            matches=[x for x in d.get('search',[]) if norm(x.get('label'))==norm(artist) and re.search(r'\b(painter|artist)\b',x.get('description',''),re.I) and re.fullmatch(r'Q[0-9]+',x.get('id',''))]
            if len(matches)==1:ids[matches[0]['id']]=artist
        except Exception as e:
            errors.setdefault('Wikidata artist lookup',[]).append(str(e))
            if isinstance(e,urllib.error.HTTPError) and e.code in (403,429):break
        time.sleep(.25)
    for qid,artist in ids.items():
        query="""SELECT DISTINCT ?work ?workLabel ?image ?materialLabel ?date WHERE {
        ?work wdt:P170 wd:%s; wdt:P31 wd:Q3305213; wdt:P18 ?image; wdt:P186 ?material.
        OPTIONAL {?work wdt:P571 ?date.}
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fr". }
        } LIMIT 1800""" % qid
        try:
            d=get('https://query.wikidata.org/sparql',{'query':query,'format':'json'})
        except Exception as e:
            errors.setdefault('Wikidata paintings',[]).append(artist+': '+str(e))
            if isinstance(e,urllib.error.HTTPError) and e.code in (403,429):break
            continue
        grouped={}
        for row in d.get('results',{}).get('bindings',[]):
            v=lambda k:row.get(k,{}).get('value','')
            identity=v('work').rsplit('/',1)[-1]
            filename=urllib.parse.unquote(v('image').rsplit('/',1)[-1]).replace('_',' ')
            if not re.fullmatch(r'Q[0-9]+',identity) or not filename or not safe(v('workLabel')) or EXCLUDED_ART.search(norm(filename)):continue
            p=grouped.setdefault((identity,filename),{'title':v('workLabel'),'year':v('date')[:10],'materials':set()})
            p['materials'].add(v('materialLabel'))
        byfile={}
        for (identity,filename),p in grouped.items():
            medium='; '.join(sorted(p['materials']))
            if not allowed_painting('Painting',medium,p['title'],filename):continue
            byfile[filename]=dict(identity=identity,title=p['title'],year=p['year'],medium=medium)
        filenames=list(byfile)
        for start in range(0,len(filenames),30):
            batch=filenames[start:start+30]
            try:
                d=get('https://commons.wikimedia.org/w/api.php',{'action':'query','titles':'|'.join('File:'+n for n in batch),'prop':'imageinfo','iiprop':'url|size|sha1|extmetadata','iiurlwidth':1000,'format':'json'})
            except Exception as e:
                errors.setdefault('Wikidata Commons rights',[]).append(artist+': '+str(e));break
            for page in d.get('query',{}).get('pages',{}).values():
                name=page.get('title','').removeprefix('File:')
                p=byfile.get(name)
                if not p:continue
                i=(page.get('imageinfo') or [{}])[0];m=i.get('extmetadata',{})
                value=lambda k:plain(m.get(k,{}).get('value',''))
                license=value('LicenseShortName')
                if norm(license) not in ('public domain','cc0','pdm') or not i.get('thumburl') or not i.get('descriptionurl') or i.get('width',0)<750 or i.get('height',0)<350:continue
                if EXCLUDED_ART.search(norm(value('ObjectName')+' '+name)):continue
                result[artist].append(dict(image=i['thumburl'],full=i.get('url'),title=p['title'],artist=artist,medium=p['medium'],artworkType='Painting',year=p['year'],source='Wikimedia Commons / Wikidata',url=i['descriptionurl'],license=license,identity='wikidata:'+p['identity'],sha1=i.get('sha1'),wikidata='https://www.wikidata.org/wiki/'+p['identity']))
            time.sleep(.6)
        time.sleep(1)
    return result

def collect(artist):
    errors=[];works=cleveland(artist,errors)
    return artist,works,errors
def check_image(p):
    """Actual GET, full decoding, dimensions, exact pixel digest; distinguish network errors."""
    last='unknown'
    for url in dict.fromkeys([p.get('image'),p.get('full')]):
        if not url:continue
        for attempt in range(2):
            try:
                req=urllib.request.Request(url,headers={'User-Agent':UA,'Accept':'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8'},method='GET')
                with urllib.request.urlopen(req,timeout=30) as r:
                    payload=r.read(24*1024*1024+1)
                    if len(payload)>24*1024*1024:raise ValueError('image exceeds 24 MiB')
                with Image.open(io.BytesIO(payload)) as im:
                    im.load()
                    width,height=im.size
                    if max(width,height)<750 or min(width,height)<350:raise ValueError(f'low resolution {width}x{height}')
                    rgb=im.convert('RGB')
                    rgb.thumbnail((128,128))
                    digest=hashlib.sha256(str(rgb.size).encode()+rgb.tobytes()).hexdigest()
                return dict(ok=True,image=url,verified_width=width,verified_height=height,pixel_digest=digest)
            except urllib.error.HTTPError as e:
                last='HTTP '+str(e.code)
                if e.code not in (429,500,502,503,504):break
                time.sleep(1+attempt)
            except Exception as e:
                last=type(e).__name__+': '+str(e)[:120]
                if isinstance(e,ValueError):break
    return dict(ok=False,error=last)
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--check-images',action='store_true');ap.add_argument('--output',default='art-audit-output');ap.add_argument('--reserve',type=float,default=0.20);ap.add_argument('--prior',type=pathlib.Path);args=ap.parse_args()
    out=ROOT/args.output;out.mkdir(parents=True,exist_ok=True)
    artists=list(dict.fromkeys(a for _,_,names in LEVELS for a in names))
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:results=list(pool.map(collect,artists))
    works={a:w for a,w,e in results}; errors={a:e for a,w,e in results if e}
    try:
        for a,items in nga_bulk(artists).items():works[a].extend(items)
    except Exception as e:errors['National Gallery of Art bulk']=[str(e)]
    try:
        for a,items in wikidata_bulk(artists,errors).items():works[a].extend(items)
    except Exception as e:errors['Wikidata bulk']=[str(e)]
    if args.prior:
        prior=json.loads(args.prior.read_text())
        for p in list(prior.get('byKey',{}).values())+[p for items in prior.get('reserve',{}).values() for p in items]:
            if p.get('artist') in works and p.get('pixel_digest') and allowed_painting(p.get('artworkType'),p.get('medium'),p.get('title')):
                works[p['artist']].append(p)
    seen_pixels=set();image_errors=collections.Counter();rejected_images=[];source_counts=collections.Counter(p['source'] for pool in works.values() for p in pool)
    seen_id=set();seen_title=set();seen_hash=set();assignments={};reserve_works={};report={};duplicates=0;broken=0
    for level,movement,names in LEVELS:
        slots=[v['word']+'|'+t for v in CATALOG if v['level']==level for t in IDS]
        candidates=[]
        # Round-robin among artists; deterministic order within each artist.
        pools=[sorted(works[a],key=lambda p:p['identity']) for a in names]
        for i in range(max(map(len,pools),default=0)):
            for p in pools:
                if i<len(p):candidates.append(p[i])
        accepted=[]
        target=math.ceil(len(slots)*(1+args.reserve))
        for p in candidates:
            k=norm(p['artist'])+'|'+norm(p['title']);h=p.get('sha1')
            if p['identity'] in seen_id or k in seen_title or (h and h in seen_hash):duplicates+=1;continue
            if args.check_images:
                verdict=({'ok':True,'image':p['image'],'verified_width':p['verified_width'],'verified_height':p['verified_height'],'pixel_digest':p['pixel_digest']} if p.get('pixel_digest') and p.get('verified_width') and p.get('verified_height') else check_image(p))
                if not verdict['ok']:
                    broken+=1;image_errors[p['source']+' | '+verdict['error']]+=1
                    rejected_images.append(dict(identity=p['identity'],source=p['source'],image=p['image'],error=verdict['error']))
                    continue
                if verdict['pixel_digest'] in seen_pixels:duplicates+=1;continue
                seen_pixels.add(verdict['pixel_digest'])
                p=dict(p,**{k:v for k,v in verdict.items() if k!='ok'})
            seen_id.add(p['identity']);seen_title.add(k)
            if h:seen_hash.add(h)
            accepted.append(dict(p,level=level,movement=movement))
            if len(accepted)>=target:break
        assignments.update(zip(slots,accepted[:len(slots)]))
        reserve_works[level]=accepted[len(slots):]
        report[level]={'required':len(slots),'target_with_reserve':target,'assigned':min(len(slots),len(accepted)),'missing':max(0,len(slots)-len(accepted)),'reserve_found':len(reserve_works[level]),'reserve_shortfall':max(0,target-len(accepted)),'candidates':len(candidates)}
    result={'levels':report,'required':len(CATALOG)*len(IDS),'assigned':len(assignments),'missing':len(CATALOG)*len(IDS)-len(assignments),'reserve_target':sum(x['target_with_reserve']-x['required'] for x in report.values()),'reserve_found':sum(map(len,reserve_works.values())),'duplicate_candidates_rejected':duplicates,'unavailable_image_candidates_rejected':broken if args.check_images else None,'image_links_checked':args.check_images,'source_candidate_counts':dict(source_counts),'image_error_counts':dict(image_errors),'status':('complete' if args.check_images and len(assignments)==len(CATALOG)*len(IDS) and sum(map(len,reserve_works.values()))>=sum(x['target_with_reserve']-x['required'] for x in report.values()) else 'incomplete'),'source_errors':errors,'limitations':['Artist classification is a proxy, not individual art-historical review.','Normalized artist/title, source IDs and available Commons SHA1 detect exact and some metadata duplicates; visual duplicates across differently titled or cropped images require additional review.','Title screening is preliminary, not visual content review.','Chicago and Met original image dimensions are not verified by this script.','Expanded artist list is provisional; individual dates and movements require review.','API pagination caps mean shortfalls are lower bounds on collected inventory, not proof of total scarcity.','Candidate mappings may differ from existing locally cached rewards; do not deploy without migration review.']}
    (out/'art-collection.candidate.json').write_text(json.dumps({'schema':2,'byKey':assignments,'reserve':reserve_works},ensure_ascii=False,indent=2))
    (out/'art-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
    (out/'rejected-images.json').write_text(json.dumps(rejected_images,ensure_ascii=False,indent=2))
    print(json.dumps(result,ensure_ascii=False,indent=2))
    if result['status']!='complete':raise SystemExit(2)
if __name__=='__main__':main()
