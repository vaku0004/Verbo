#!/usr/bin/env python3
"""Build one level of the reviewed-candidate collection; no live publication."""
import argparse, collections, hashlib, io, json, pathlib, re, time, urllib.parse, urllib.request, urllib.error
from PIL import Image, ImageOps, ImageDraw
from audit_french_art import allowed_painting, norm, UA
Image.MAX_IMAGE_PIXELS=60_000_000
HOSTS={'images.nga.gov','api.nga.gov','www.nga.gov','images.metmuseum.org','collectionapi.metmuseum.org','upload.wikimedia.org','openaccess-cdn.clevelandart.org','openaccess-api.clevelandart.org','www.clevelandart.org','images.clevelandart.org'}
LICENSES={'cc0','public domain','pdm'}
def trusted(url):
    u=urllib.parse.urlparse(url or '')
    if u.scheme != 'https' or u.username or u.password:
        return False
    if u.hostname == 'thumb.wikimedia.org':
        return u.path.startswith('/wikipedia/commons/thumb/')
    return u.hostname in HOSTS
class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not trusted(newurl):raise ValueError('unapproved redirect host')
        return super().redirect_request(req,fp,code,msg,headers,newurl)
opener=urllib.request.build_opener(SafeRedirect())
def pixel(im):
    thumb=im.copy();thumb.thumbnail((128,128))
    return hashlib.sha256(str(thumb.size).encode()+thumb.tobytes()).hexdigest()
def load(p):
    url=p['image']
    if not trusted(url):raise ValueError('unapproved host')
    req=urllib.request.Request(url,headers={'User-Agent':UA,'Accept':'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8'})
    for attempt in range(3):
        try:
            with opener.open(req,timeout=35) as r:
                data=r.read(24*1024*1024+1)
            break
        except urllib.error.HTTPError as e:
            if e.code==429:
                # Honor Retry-After, otherwise wait at least one minute; do not rotate hosts.
                delay=e.headers.get('Retry-After','60')
                try:delay=max(60,int(delay))
                except ValueError:
                    from email.utils import parsedate_to_datetime
                    try:delay=max(60,(parsedate_to_datetime(delay).timestamp()-time.time()))
                    except Exception:delay=120
                if delay>600 or attempt==2:raise
                time.sleep(delay)
            elif e.code in (500,502,503,504) and attempt<2:time.sleep(10*(attempt+1))
            else:raise
        except (TimeoutError,urllib.error.URLError):
            if attempt==2:raise
            time.sleep(10*(attempt+1))
    if len(data)>24*1024*1024:raise ValueError('oversize')
    with Image.open(io.BytesIO(data)) as src:
        src.load()
        rgb=src.convert('RGB')
        if max(rgb.size)<750 or min(rgb.size)<350:raise ValueError('low resolution')
        if pixel(rgb)!=p['pixel_digest']:raise ValueError('image differs from verified audit')
        im=ImageOps.exif_transpose(src).convert('RGB')
    im.thumbnail((1200,1200),Image.Resampling.LANCZOS)
    b=io.BytesIO();im.save(b,format='WEBP',quality=84,method=6)
    return b.getvalue(),im.size
def contact_sheets(out,works,folder='review'):
    items=list(works.items())
    for start in range(0,len(items),40):
        batch=items[start:start+40];sheet=Image.new('RGB',(1000,((len(batch)+4)//5)*164),'#eeeeee')
        draw=ImageDraw.Draw(sheet)
        for i,(key,p) in enumerate(batch):
            x=(i%5)*200;y=(i//5)*164
            with Image.open(out/p['image']) as src:
                im=src.copy();im.thumbnail((190,136));sheet.paste(im,(x+(200-im.width)//2,y+(136-im.height)//2))
            draw.text((x+5,y+139),p['identity']+' #'+str(start+i+1),fill='black')
        dest=out/folder;dest.mkdir(exist_ok=True)
        sheet.save(dest/f'{start//40+1:03}.jpg',quality=85)
def promote_reserves(data, replacements):
    for key, replacement in replacements.items():
        original = data['byKey'][key]
        if original['identity'] != replacement['original']:
            raise ValueError(f'audited artwork changed for {key}')
        reserves = data['reserve'][original['level']]
        position = next((i for i, work in enumerate(reserves)
                         if work['identity'] == replacement['reserve']), None)
        if position is None:
            raise ValueError(f'reserve artwork unavailable for {key}')
        data['byKey'][key] = reserves.pop(position)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('candidate',type=pathlib.Path);ap.add_argument('--level',required=True);ap.add_argument('--output',type=pathlib.Path,required=True);ap.add_argument('--reuse',type=pathlib.Path)
    ap.add_argument('--replacements', type=pathlib.Path)
    args=ap.parse_args();out=args.output;out.mkdir(parents=True,exist_ok=True)
    data=json.loads(args.candidate.read_text())
    replacements = json.loads(args.replacements.read_text()) if args.replacements else {}
    promote_reserves(data, replacements)
    rows=[(k,p,False) for k,p in data['byKey'].items() if p['level']==args.level]+[(f'reserve:{args.level}:{i+1:03}',p,True) for i,p in enumerate(data['reserve'][args.level])]
    prior={}
    if args.reuse:
        manifest = json.loads((args.reuse / 'manifest.json').read_text())
        cached_works = list(manifest['byKey'].values())
        cached_works.extend(manifest.get('reserve', {}).get(args.level, []))
        prior = {p['identity']: p for p in cached_works}
    works={};reserve={};seen=set();pixels=set();errors=[];sources=collections.Counter();reused=0;blocked=set()
    for key,p,is_reserve in rows:
        ident=p.get('identity','');host=urllib.parse.urlparse(p.get('image','')).hostname
        try:
            if not re.fullmatch(r'(?:(?:nga|met|cma|commons):[0-9]+|wikidata:Q[0-9]+)',ident):raise ValueError('invalid identity')
            if ident in seen or p.get('pixel_digest') in pixels:raise ValueError('duplicate')
            if norm(p.get('license')) not in LICENSES or not allowed_painting(p.get('artworkType'),p.get('medium'),p.get('title')) or not p.get('pixel_digest'):raise ValueError('unverified metadata')
            cached=prior.get(ident)
            if cached and cached.get('pixel_digest')==p['pixel_digest']:
                b=(args.reuse/cached['image']).read_bytes()
                if hashlib.sha256(b).hexdigest()!=cached['sha256']:raise ValueError('cached checksum mismatch')
                with Image.open(io.BytesIO(b)) as im:im.load();size=im.size
                reused+=1
            else:
                if host in blocked:raise ValueError('host paused after refusal or rate limit')
                try:b,size=load(p)
                except urllib.error.HTTPError as e:
                    if e.code in (403,429):blocked.add(host)
                    raise
                finally:time.sleep(2)
            rel=pathlib.Path('artworks')/args.level/(ident.replace(':','-')+'.webp')
            dest=out/rel;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
            work=dict(p,original_image=p['image'],original_full=p.get('full'),image=str(rel),full=str(rel),width=size[0],height=size[1],bytes=len(b),sha256=hashlib.sha256(b).hexdigest(),visual_review_required=True)
            (reserve if is_reserve else works)[key]=work
            seen.add(ident);pixels.add(p['pixel_digest']);sources[p['source']]+=1
            print('OK',key,ident,size,len(b),flush=True)
        except Exception as e:
            errors.append(dict(key=key,identity=ident,source=p.get('source'),error=str(e)))
            print('FAILED',key,ident,str(e),flush=True)
    allworks={**works,**reserve}
    (out/'manifest.json').write_text(json.dumps({'schema':2,'status':'review_required','byKey':works,'reserve':{args.level:list(reserve.values())}},ensure_ascii=False,indent=2))
    report=dict(level=args.level,target=len(rows),main=len(works),reserve=len(reserve),total=len(allworks),reused=reused,bytes=sum(p['bytes'] for p in allworks.values()),sources=dict(sources),errors=errors,visual_review_required=True,live_gallery_changed=False)
    (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    contact_sheets(out,allworks)
    contact_sheets(out, {key: works[key] for key in replacements if key in works}, 'replacement-review')
    print(json.dumps(report,ensure_ascii=False,indent=2))
    if len(allworks)!=len(rows):raise SystemExit(2)
if __name__=='__main__':main()
