#!/usr/bin/env python3
"""Build a static, non-live pilot from the prior verified museum audit."""
import argparse, collections, hashlib, io, json, pathlib, re, time, urllib.parse, urllib.request
from PIL import Image, ImageOps
from audit_art import allowed_painting, norm, UA
Image.MAX_IMAGE_PIXELS=60_000_000
HOSTS={'images.nga.gov','api.nga.gov','www.nga.gov','images.metmuseum.org','collectionapi.metmuseum.org','www.artic.edu','upload.wikimedia.org'}
LICENSES={'cc0','public domain','pdm'}
def trusted(url):
    u=urllib.parse.urlparse(url)
    return u.scheme=='https' and u.hostname in HOSTS and not u.username and not u.password
def get_image(p):
    # Do not retry forbidden hosts or bypass access restrictions.
    url=p['image']
    if not trusted(url):raise ValueError('unapproved image host')
    req=urllib.request.Request(url,headers={'User-Agent':UA,'Accept':'image/jpeg,image/png,image/webp,image/*'})
    with urllib.request.urlopen(req,timeout=30) as r:
        if not trusted(r.geturl()):raise ValueError('unapproved redirect')
        data=r.read(24*1024*1024+1)
    if len(data)>24*1024*1024:raise ValueError('oversize')
    with Image.open(io.BytesIO(data)) as src:
        src.load()
        im=ImageOps.exif_transpose(src).convert('RGB')
    if max(im.size)<750 or min(im.size)<350:raise ValueError('low resolution')
    thumb=im.copy();thumb.thumbnail((128,128))
    digest=hashlib.sha256(str(thumb.size).encode()+thumb.tobytes()).hexdigest()
    im.thumbnail((1200,1200),Image.Resampling.LANCZOS)
    out=io.BytesIO();im.save(out,format='WEBP',quality=84,method=6)
    return out.getvalue(),im.size,digest
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('candidate',type=pathlib.Path)
    ap.add_argument('--output',type=pathlib.Path,default=pathlib.Path('art-pilot'))
    ap.add_argument('--per-level',type=int,default=4)
    ap.add_argument('--all',action='store_true')
    ap.add_argument('--reuse',type=pathlib.Path)
    args=ap.parse_args()
    data=json.loads(args.candidate.read_text());out=args.output;out.mkdir(parents=True,exist_ok=True)
    counts=collections.Counter();seen=set();titles=set();pixels=set();works={};errors=[]
    prior=json.loads((args.reuse/'manifest.json').read_text())['byKey'] if args.reuse else {}
    target=len(data['byKey']) if args.all else 5*args.per_level
    import shutil
    for key,p in data['byKey'].items():
        level=p.get('level')
        if level not in ('A1','A2','B1','B2','C1') or (not args.all and counts[level]>=args.per_level):continue
        if norm(p.get('license')) not in LICENSES or not allowed_painting(p.get('artworkType'),p.get('medium'),p.get('title')):continue
        if not p.get('pixel_digest') and not p.get('browser_verified'):continue
        # Pilot starts with sources that allowed downloads in the previous server audit.
        if p.get('source') not in ('National Gallery of Art','The Metropolitan Museum of Art'):continue
        ident=p.get('identity',''); title=norm(p.get('artist'))+'|'+norm(p.get('title'))
        if not re.fullmatch(r'(nga|met):[0-9]+',ident) or ident in seen or title in titles:continue
        try:
            cached=prior.get(key)
            if cached and cached.get('identity')==ident:
                src=args.reuse/cached['image']; payload=src.read_bytes()
                if hashlib.sha256(payload).hexdigest()!=cached['sha256']:raise ValueError('cached image checksum mismatch')
                with Image.open(io.BytesIO(payload)) as im:
                    im.load(); size=im.size
                digest=p.get('pixel_digest')
            else:payload,size,digest=get_image(p)
            if digest in pixels:continue
            path=pathlib.Path('artworks')/level/(ident.replace(':','-')+'.webp')
            dest=out/path;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(payload)
            work=dict(p,original_image=p['image'],original_full=p.get('full'),image=str(path),full=str(path),width=size[0],height=size[1],bytes=len(payload),sha256=hashlib.sha256(payload).hexdigest(),visual_review_required=True)
            works[key]=work;counts[level]+=1;seen.add(ident);titles.add(title);pixels.add(digest)
            print('OK',level,ident,size,len(payload),flush=True)
        except Exception as e:
            errors.append({'identity':ident,'source':p.get('source'),'error':str(e)})
        if key not in prior:time.sleep(1.5)
    (out/'manifest.json').write_text(json.dumps({'schema':2,'status':'collection_review_required' if args.all else 'pilot_review_required','byKey':works,'reserve':{}},ensure_ascii=False,indent=2))
    report={'counts':dict(counts),'total':len(works),'bytes':sum(x['bytes'] for x in works.values()),'target':target,'errors':errors,'live_gallery_changed':False,'visual_review_required':True}
    (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print(json.dumps(report,ensure_ascii=False,indent=2))
    if len(works)!=target:raise SystemExit(2)
if __name__=='__main__':main()
