/* Public-domain French painting rewards; local illustrations remain as fallback. */
(() => {
  const plain = value => { const d = new DOMParser().parseFromString(value || '', 'text/html'); return d.body.textContent.trim(); };
  const get = async url => { const r = await fetch(url, {signal: AbortSignal.timeout(10000)}); if (!r.ok) throw Error(r.status); return r.json(); };
  async function commons() {
    const p = new URLSearchParams({action:'query',generator:'search',gsrsearch:'filetype:bitmap deepcat:"Paintings by Claude Monet"',gsrnamespace:'6',gsrlimit:'50',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'500',format:'json',origin:'*'});
    const d = await get('https://commons.wikimedia.org/w/api.php?' + p);
    return Object.values(d.query?.pages || {}).flatMap(page => {
      const i = page.imageinfo?.[0], m = i?.extmetadata || {};
      if (!i?.thumburl || !/^(Public domain|CC0|PDM)$/i.test(m.LicenseShortName?.value || '')) return [];
      return [{image:i.thumburl,full:i.url,title:plain(m.ObjectName?.value || page.title.replace(/^File:/,'')),artist:plain(m.Artist?.value),source:'Wikimedia Commons',url:i.descriptionurl,license:'Public domain'}];
    });
  }
  async function chicago() {
    const p = new URLSearchParams({q:'Claude Monet',limit:'50',fields:'id,title,artist_display,image_id,is_public_domain,artwork_type_title,place_of_origin'});
    const d = await get('https://api.artic.edu/api/v1/artworks/search?' + p);
    const iiif = d.config?.iiif_url || 'https://www.artic.edu/iiif/2';
    return (d.data || []).filter(a=>a.is_public_domain && a.image_id && /^painting$/i.test(a.artwork_type_title || '') && /France|French|Monet/i.test([a.place_of_origin,a.artist_display].join(' '))).map(a=>({image:iiif+'/'+a.image_id+'/full/843,/0/default.jpg',full:iiif+'/'+a.image_id+'/full/full/0/default.jpg',title:a.title,artist:a.artist_display,source:'Art Institute of Chicago',url:'https://www.artic.edu/artworks/'+a.id,license:'CC0'}));
  }
  window.VerboPosterPool = (async () => {
    const results = await Promise.allSettled([commons(),chicago()]);
    const lists = results.map(r=>r.status==='fulfilled'?r.value:[]);
    const pool=[]; for(let i=0;i<Math.max(...lists.map(l=>l.length));i++) for(const l of lists) if(l[i]) pool.push(l[i]);
    return pool;
  })();
  // One artwork per verb and tense, independent of filter and archive order.
  const key = 'verbo-paintings-v2';
  let assigned = {};
  try { assigned = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch {}
  const hash = word => [...word.normalize('NFC')].reduce((n,c)=>Math.imul(n ^ c.codePointAt(0),16777619)>>>0,2166136261);
  window.VerboPaintingFor = (word,pool=[]) => {
    word = String(word).normalize('NFC');
    if (Object.prototype.hasOwnProperty.call(assigned,word)) return assigned[word];
    if (!pool.length) return null;
    const sorted = [...pool].sort((a,b)=>a.url.localeCompare(b.url));
    const used = new Set(Object.values(assigned).map(a=>a.url));
    const start = hash(word)%sorted.length;
    let chosen = sorted[start];
    for(let i=0;i<sorted.length;i++){const a=sorted[(start+i)%sorted.length];if(!used.has(a.url)){chosen=a;break;}}
    assigned[word]=chosen;
    try {localStorage.setItem(key,JSON.stringify(assigned));} catch {}
    return chosen;
  };
  // Fit the entire painting in its image area; open a native modal for a larger view.
  window.VerboFitPainting = (img, footer, painting) => {
    if (!img) return;
    const host=img.parentElement;
    if (!host) return;
    // Explicit image viewport, independent of the footer's height and grid stretch.
    let frame=img.closest('[data-verbo-art-frame]');
    if(!frame){
      frame=document.createElement('div');frame.dataset.verboArtFrame='';
      host.insertBefore(frame,img);frame.appendChild(img);
    }
    frame.style.cssText='position:relative;display:flex;align-items:center;justify-content:center;flex:1 1 auto;min-height:0;min-width:0;width:100%;overflow:hidden;background:#e9e5de;';
    img.classList.remove('absolute','inset-0','w-full','h-full','object-cover');
    img.style.cssText='position:static!important;inset:auto!important;display:block!important;width:100%!important;height:auto!important;max-width:100%!important;max-height:100%!important;min-height:0!important;object-fit:contain!important;object-position:center!important;flex:none!important;cursor:zoom-in;';
    // Keep a bounded image area even when the card has only a min-height.
    frame.style.aspectRatio='4 / 3';
    frame.style.flex='0 0 auto';
    if(footer){footer.style.flexShrink='0';footer.style.position='relative';}
    const card=frame.parentElement;
    if(card){card.style.justifyContent='space-between';card.style.minWidth='0';}
    img.tabIndex=0; img.setAttribute('role','button'); img.setAttribute('aria-label','Увеличить картину');
    function open(e) {
      e.preventDefault();e.stopPropagation();
      const dialog=document.createElement('dialog');
      dialog.style.cssText='border:0;border-radius:12px;padding:0;width:min(96vw,1200px);max-width:96vw;max-height:94dvh;background:#faf8f4;color:#292722;overflow:auto;box-shadow:0 20px 70px #0005';
      const body=document.createElement('div');body.style.cssText='display:flex;flex-direction:column;gap:12px;padding:16px;align-items:center';
      const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Закрыть');close.style.cssText='align-self:flex-end;font-size:30px;line-height:1;padding:6px 12px;cursor:pointer';
      const large=document.createElement('img');large.alt=img.alt;large.style.cssText='display:block;width:auto;height:auto;max-width:100%;max-height:72dvh;object-fit:contain';
      let original=painting?.full;
      if(!original && painting?.source==='Art Institute of Chicago') original=painting.image.replace('/full/843,/','/full/full/');
      if(!original && painting?.source==='Wikimedia Commons') {try{const u=new URL(painting.image);if(u.pathname.includes('/thumb/')){u.pathname=u.pathname.replace('/thumb/','').split('/').slice(0,-1).join('/');original=u.href;}}catch{}}
      large.onerror=()=>{large.onerror=null;large.src=img.currentSrc||img.src;};
      large.src=original||img.currentSrc||img.src;
      const caption=document.createElement('div');caption.style.cssText='text-align:center;max-width:100%;overflow-wrap:anywhere;font-size:14px';caption.textContent=painting?[painting.title,painting.artist].filter(Boolean).join(' — '):img.alt;
      if(painting?.url){const a=document.createElement('a');a.href=painting.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=painting.source+' · '+painting.license;a.style.cssText='display:block;text-decoration:underline;margin-top:6px';caption.append(a);}
      body.append(close,large,caption);dialog.append(body);document.body.append(dialog);
      close.onclick=()=>dialog.close();dialog.addEventListener('click',ev=>{if(ev.target===dialog)dialog.close();});dialog.addEventListener('close',()=>{dialog.remove();if(img.isConnected)img.focus({preventScroll:true});},{once:true});dialog.showModal();close.focus();
    }
    img.onclick=open;img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){open(e);}};
  };
  window.VerboBindPainting = (img,word,creditHost) => {
    const fallback = img.getAttribute('src');
    window.VerboFitPainting(img,creditHost,null);
    const apply = p => {
      if(!p || !img.isConnected) return;
      const a = document.createElement('a');
      a.href=p.url; a.target='_blank'; a.rel='noopener noreferrer';
      a.className='font-label text-label-sm underline'; a.textContent=p.source+' · '+p.license;
      a.title=[p.title,p.artist].filter(Boolean).join(' — ');
      img.addEventListener('error',()=>{img.src=fallback;a.remove();},{once:true});
      img.src=p.image;img.alt=p.title;img.title=a.title;
      if(creditHost) creditHost.appendChild(a);
      window.VerboFitPainting(img,creditHost,p);
    };
    const existing=window.VerboPaintingFor(word);
    if(existing) queueMicrotask(()=>apply(existing));
    else window.VerboPosterPool.then(pool=>apply(window.VerboPaintingFor(word,pool))).catch(()=>{});
  };
  window.VerboDecorateGallery = async (items, render) => {
    const pool = await window.VerboPosterPool;
    items.forEach(item=>{ if(item.unlocked){item.poster=window.VerboPaintingFor(item.verb+'|'+item.tenseId,pool);} });
    render();
  };
  window.VerboApplyPoster = (card,item) => {
    const p=item.poster, img=card.querySelector('img');
    if(!img) return;
    window.VerboFitPainting(img,card.lastElementChild,p);
    if(!p) return;
    img.addEventListener('error',()=>{img.src=item.image;card.querySelector('[data-poster-credit]')?.remove();},{once:true});
    img.src=p.image; img.alt=p.title; img.loading='lazy';

    const a=document.createElement('a'); a.dataset.posterCredit=''; a.href=p.url; a.target='_blank'; a.rel='noopener noreferrer'; a.className='font-label text-label-sm underline'; a.textContent=p.source+' · '+p.license; a.title=[p.title,p.artist].filter(Boolean).join(' — '); card.lastElementChild.append(a);
  };
})();
