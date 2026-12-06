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
  // Levels define the art movement; individual artists are not tied to verbs.
  const museums = [["A1","Classicisme · XVII–début XIXe siècle",["Nicolas Poussin","Claude Lorrain","Jacques-Louis David","Jean-Auguste-Dominique Ingres","Charles Le Brun"]],["A2","Romantisme · 1800–1850",["Eugène Delacroix","Théodore Géricault","Théodore Chassériau","Paul Delaroche","Alexandre-Gabriel Decamps"]],["B1","Réalisme · 1840–1880",["Gustave Courbet","Jean-François Millet","Jean-Baptiste-Camille Corot","Rosa Bonheur","Charles-François Daubigny"]],["B2","Impressionnisme · 1860–1890",["Claude Monet","Pierre-Auguste Renoir","Edgar Degas","Alfred Sisley","Berthe Morisot"]],["C1","Post-impressionnisme · 1886–1905",["Paul Cézanne","Paul Gauguin","Georges Seurat","Paul Signac","Pierre Bonnard"]]];
  const tenseIds=['present','passe','imparfait','futur','conditionnel','subjonctif','bonus'];
  const normalize = s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const assignments=new Map();
  for(const [level,movement,artists] of museums){
    const original=(window.VerboOriginalArtCatalog||[]).filter(v=>v.level===level);
    original.forEach((v,i)=>{assignments.set(v.word,{level,movement,artists,offset:i*7});});
    (window.VerboCatalog||[]).filter(v=>v.level===level&&!assignments.has(v.word)&&!(window.VerboOriginalArtCatalog||[]).some(x=>x.word===v.word)).forEach((v,i)=>{assignments.set(v.word,{level,movement,artists,offset:(original.length+i)*7});});
  }
  window.VerboMuseumFor=word=>assignments.get(word);
  window.VerboMuseums=museums;
  let fixed={};
  const catalogReady=get('./art-collection.json').then(data=>{fixed=data.works||{};return fixed;}).catch(()=>({}));
  // A fixed catalog takes priority; absent entries remain pending, never assigned to another artist.
  const cache=new Map();
  const safeTitle=t=>!/(\bnude\b|\bnaked\b|\bnu\b|\bnue\b|\bbaigneuse|\bbather|\btoilette|\bmassacre|\bexecution|\bmartyr|\bdead body)/i.test(t||'');
  async function artistPool(artist){
    const p=new URLSearchParams({q:artist,limit:'100',fields:'id,title,artist_title,artist_display,image_id,is_public_domain,artwork_type_title,date_display'});
    const d=await get('https://api.artic.edu/api/v1/artworks/search?'+p);
    const iiif=d.config?.iiif_url||'https://www.artic.edu/iiif/2';
    return (d.data||[]).filter(a=>a.is_public_domain&&a.image_id&&normalize(a.artist_title)===normalize(artist)&&a.artwork_type_title==='Painting'&&safeTitle(a.title)).map(a=>({image:iiif+'/'+a.image_id+'/full/843,/0/default.jpg',full:iiif+'/'+a.image_id+'/full/full/0/default.jpg',title:a.title,artist,year:a.date_display,source:'Art Institute of Chicago',url:'https://www.artic.edu/artworks/'+a.id,license:'CC0'}));
  }
  async function artistCommons(artist){
    const p=new URLSearchParams({action:'query',generator:'search',gsrsearch:'filetype:bitmap deepcat:"Paintings by '+artist+'"',gsrnamespace:'6',gsrlimit:'50',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'800',format:'json',origin:'*'});
    const d=await get('https://commons.wikimedia.org/w/api.php?'+p);
    return Object.values(d.query?.pages||{}).flatMap(page=>{
      const i=page.imageinfo?.[0],m=i?.extmetadata||{},creator=plain(m.Artist?.value),title=plain(m.ObjectName?.value||page.title.replace(/^File:/,''));
      if(!i?.thumburl||! /^(Public domain|CC0|PDM)$/i.test(m.LicenseShortName?.value||'')||!normalize(creator).includes(normalize(artist))||!safeTitle(title))return [];
      return [{image:i.thumburl,full:i.url,title,artist,year:plain(m.DateTimeOriginal?.value),source:'Wikimedia Commons',url:i.descriptionurl,license:'Public domain'}];
    });
  }
  async function getArtist(artist){
    if(cache.has(artist))return cache.get(artist);
    const promise=(async()=>{
      const key='verbo-artist-v2:'+artist;
      try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(Array.isArray(saved)&&saved.length)return saved;}catch{}
      const results=await Promise.allSettled([artistPool(artist),artistCommons(artist)]);
      const seen=new Set(),works=[];
      for(const result of results)if(result.status==='fulfilled')for(const p of result.value.sort((a,b)=>a.url.localeCompare(b.url))){
        const k=normalize(p.title);
        if(!k||seen.has(k))continue;seen.add(k);works.push(p);
      }
      if(works.length){try{localStorage.setItem(key,JSON.stringify(works));}catch{}}
      return works;
    })();
    cache.set(artist,promise);return promise;
  }
  const levelCache=new Map();
  async function getLevel(m){
    if(levelCache.has(m.level))return levelCache.get(m.level);
    const promise=(async()=>{
      const key='verbo-level-art-v1:'+m.level;
      try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(Array.isArray(saved)&&saved.length)return saved;}catch{}
      const results=await Promise.allSettled(m.artists.map(getArtist));
      const lists=results.map(r=>r.status==='fulfilled'?r.value:[]);
      const works=[],seen=new Set();
      for(let i=0;i<Math.max(0,...lists.map(l=>l.length));i++)for(const list of lists){
        const p=list[i];if(!p)continue;const k=normalize(p.artist)+'|'+normalize(p.title);if(seen.has(k))continue;seen.add(k);works.push(p);
      }
      if(works.length){try{localStorage.setItem(key,JSON.stringify(works));}catch{}}
      return works;
    })();
    levelCache.set(m.level,promise);return promise;
  }
  window.VerboPaintingFor=key=>{
    const [word,id]=String(key).split('|'),m=assignments.get(word),i=tenseIds.indexOf(id);
    return m&&i>=0?fixed[m.level]?.[m.offset+i]||null:null;
  };
  window.VerboResolvePainting=async key=>{
    await catalogReady;
    const existing=window.VerboPaintingFor(key);if(existing)return existing;
    const [word,id]=String(key).split('|'),m=assignments.get(word),i=tenseIds.indexOf(id);
    if(!m||i<0)return null;
    const works=await getLevel(m);
    return works[m.offset+i]||null;
  };
  // Fill the card image area and show the uncropped painting in a native dialog.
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
    frame.style.cssText='position:relative;display:block;flex:1 1 0;min-height:100px;min-width:0;width:100%;overflow:hidden;background:transparent;';
    img.classList.remove('absolute','inset-0','w-full','h-full','object-cover');
    img.style.cssText='position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:cover!important;object-position:center!important;cursor:zoom-in;';
    if(footer){footer.style.flexShrink='0';footer.style.position='relative';}
    const card=frame.parentElement;
    if(card){card.style.justifyContent='space-between';card.style.minWidth='0';}
    img.tabIndex=0; img.setAttribute('role','button'); img.setAttribute('aria-label','Увеличить картину');
    function open(e) {
      e.preventDefault();e.stopPropagation();
      const dialog=document.createElement('dialog');
      dialog.style.cssText='border:0;border-radius:12px;padding:0;width:min(96vw,1200px);max-width:96vw;max-height:94dvh;background:#000;color:#fff;overflow:auto;box-shadow:0 20px 70px #0005';
      dialog.className='verbo-full-art-dialog';
      if(!document.getElementById('verbo-full-art-theme')){
        const style=document.createElement('style');style.id='verbo-full-art-theme';
        style.textContent='.verbo-full-art-dialog::backdrop{background:#000e;} .verbo-full-art-dialog button,.verbo-full-art-dialog a{color:#fff;}';
        document.head.append(style);
      }
      const body=document.createElement('div');body.style.cssText='display:flex;flex-direction:column;gap:12px;padding:16px;align-items:center';
      const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Закрыть');close.style.cssText='align-self:flex-end;font-size:30px;line-height:1;padding:6px 12px;cursor:pointer';
      const large=document.createElement('img');large.alt=img.alt;large.style.cssText='display:block;width:auto;height:auto;max-width:100%;max-height:72dvh;object-fit:contain';
      let original=painting?.full;
      if(!original && painting?.source==='Art Institute of Chicago') original=painting.image.replace('/full/843,/','/full/full/');
      if(!original && painting?.source==='Wikimedia Commons') {try{const u=new URL(painting.image);if(u.pathname.includes('/thumb/')){u.pathname=u.pathname.replace('/thumb/','').split('/').slice(0,-1).join('/');original=u.href;}}catch{}}
      large.onerror=()=>{large.onerror=null;large.src=img.currentSrc||img.src;};
      large.src=original||img.currentSrc||img.src;
      const caption=document.createElement('div');caption.style.cssText='text-align:center;max-width:100%;overflow-wrap:anywhere;font-size:14px';caption.textContent=painting?[painting.title,painting.artist,painting.year].filter(Boolean).join(' — '):img.alt;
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
    else window.VerboResolvePainting(word).then(apply).catch(()=>{});
  };
  window.VerboDecorateGallery = async (items, render) => {
    await Promise.allSettled(items.filter(item=>item.unlocked).map(async item=>{item.poster=await window.VerboResolvePainting(item.verb+'|'+item.tenseId);}));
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
