#!/usr/bin/env python3
"""Build a candidate fixed Verbo art catalog and audit; never overwrites live data."""
import math, argparse, concurrent.futures, html, json, pathlib, re, time, unicodedata, urllib.request, urllib.parse
ROOT=pathlib.Path(__file__).resolve().parents[1]
LEVELS=json.loads((ROOT/'art-audit-levels.json').read_text())
CATALOG=json.loads(re.search(r'window\.VerboCatalog = (\[[\s\S]*?\]);',(ROOT/'catalog.js').read_text()).group(1))
IDS=['present','passe','imparfait','futur','conditionnel','subjonctif','bonus']
UA='VerboArtAudit/1.0 (https://github.com/vaku0004/Verbo; public-domain educational catalogue)'
def norm(s):
    return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',str(s or '')).encode('ascii','ignore').decode().lower()).strip()
def plain(s): return html.unescape(re.sub(r'<[^>]+>',' ',str(s or ''))).strip()
def safe(s):
    return not re.search(r'\b(nude|naked|nu|nue|baigneuse|bather|toilette|massacre|execution|martyr|dead body|suicide|viol|rape|battle|bataille|murder|crucifixion)\b',norm(s),re.I)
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
    req=urllib.request.Request(url+'?'+urllib.parse.urlencode(params),headers={'User-Agent':UA,'Accept':'application/json'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=35) as r:return json.load(r)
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
        d=get('https://collectionapi.metmuseum.org/public/collection/v1/search',{'q':artist,'artistOrCulture':'true','hasImages':'true','isHighlight':'false'})
    except Exception as e:errors.append('Met search: '+str(e));return out
    for oid in (d.get('objectIDs') or [])[:300]:
        try:
            a=get('https://collectionapi.metmuseum.org/public/collection/v1/objects/'+str(oid),{})
        except Exception as e:errors.append('Met object '+str(oid)+': '+str(e));continue
        if not (a.get('isPublicDomain') and a.get('primaryImageSmall') and norm(a.get('artistDisplayName'))==norm(artist) and allowed_painting(a.get('objectName'),a.get('medium'),a.get('title'))):continue
        out.append(dict(image=a['primaryImageSmall'],full=a.get('primaryImage') or a['primaryImageSmall'],title=a['title'],medium=a['medium'],artworkType='Painting',artist=artist,year=a.get('objectDate'),source='The Metropolitan Museum of Art',url=a['objectURL'],license='CC0',identity='met:'+str(oid)))
    return out
def collect(artist):
    errors=[];works=chicago(artist,errors)+commons(artist,errors)+met(artist,errors)
    return artist,works,errors
def check_image(p):
    try:
        req=urllib.request.Request(p['image'],headers={'User-Agent':UA},method='HEAD')
        with urllib.request.urlopen(req,timeout=20) as r:
            return r.status==200 and r.headers.get('Content-Type','').startswith('image/')
    except Exception:return False
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--check-images',action='store_true');ap.add_argument('--output',default='art-audit-output');ap.add_argument('--reserve',type=float,default=0.20);args=ap.parse_args()
    out=ROOT/args.output;out.mkdir(parents=True,exist_ok=True)
    artists=list(dict.fromkeys(a for _,_,names in LEVELS for a in names))
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:results=list(pool.map(collect,artists))
    works={a:w for a,w,e in results}; errors={a:e for a,w,e in results if e}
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
            if args.check_images and not check_image(p):broken+=1;continue
            seen_id.add(p['identity']);seen_title.add(k)
            if h:seen_hash.add(h)
            accepted.append(dict(p,level=level,movement=movement))
            if len(accepted)>=target:break
        assignments.update(zip(slots,accepted[:len(slots)]))
        reserve_works[level]=accepted[len(slots):]
        report[level]={'required':len(slots),'target_with_reserve':target,'assigned':min(len(slots),len(accepted)),'missing':max(0,len(slots)-len(accepted)),'reserve_found':len(reserve_works[level]),'reserve_shortfall':max(0,target-len(accepted)),'candidates':len(candidates)}
    result={'levels':report,'required':len(CATALOG)*len(IDS),'assigned':len(assignments),'missing':len(CATALOG)*len(IDS)-len(assignments),'reserve_target':sum(x['target_with_reserve']-x['required'] for x in report.values()),'reserve_found':sum(map(len,reserve_works.values())),'duplicate_candidates_rejected':duplicates,'unavailable_image_candidates_rejected':broken if args.check_images else None,'image_links_checked':args.check_images,'source_errors':errors,'limitations':['Artist classification is a proxy, not individual art-historical review.','Normalized artist/title, source IDs and available Commons SHA1 detect exact and some metadata duplicates; visual duplicates across differently titled or cropped images require additional review.','Title screening is preliminary, not visual content review.','Chicago and Met original image dimensions are not verified by this script.','Expanded artist list is provisional; individual dates and movements require review.','API pagination caps mean shortfalls are lower bounds on collected inventory, not proof of total scarcity.','Candidate mappings may differ from existing locally cached rewards; do not deploy without migration review.']}
    (out/'art-collection.candidate.json').write_text(json.dumps({'schema':2,'byKey':assignments,'reserve':reserve_works},ensure_ascii=False,indent=2))
    (out/'art-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
