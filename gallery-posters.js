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
      return [{image:i.thumburl,title:plain(m.ObjectName?.value || page.title.replace(/^File:/,'')),artist:plain(m.Artist?.value),source:'Wikimedia Commons',url:i.descriptionurl,license:'Public domain'}];
    });
  }
  async function chicago() {
    const p = new URLSearchParams({q:'Claude Monet',limit:'50',fields:'id,title,artist_display,image_id,is_public_domain,artwork_type_title,place_of_origin'});
    const d = await get('https://api.artic.edu/api/v1/artworks/search?' + p);
    const iiif = d.config?.iiif_url || 'https://www.artic.edu/iiif/2';
    return (d.data || []).filter(a=>a.is_public_domain && a.image_id && /^painting$/i.test(a.artwork_type_title || '') && /France|French|Monet/i.test([a.place_of_origin,a.artist_display].join(' '))).map(a=>({image:iiif+'/'+a.image_id+'/full/843,/0/default.jpg',title:a.title,artist:a.artist_display,source:'Art Institute of Chicago',url:'https://www.artic.edu/artworks/'+a.id,license:'CC0'}));
  }
  window.VerboPosterPool = (async () => {
    const results = await Promise.allSettled([commons(),chicago()]);
    const lists = results.map(r=>r.status==='fulfilled'?r.value:[]);
    const pool=[]; for(let i=0;i<Math.max(...lists.map(l=>l.length));i++) for(const l of lists) if(l[i]) pool.push(l[i]);
    return pool;
  })();
  window.VerboDecorateGallery = async (items, render) => {
    const pool = await window.VerboPosterPool;
    if(!pool.length) return;
    items.forEach((item,index)=>{ if(item.unlocked){item.poster=pool[index%pool.length];} });
    render();
  };
  window.VerboApplyPoster = (card,item) => {
    if(!item.poster) return;
    const p=item.poster, img=card.querySelector('img');
    if(!img) return;
    img.addEventListener('error',()=>{img.src=item.image;card.querySelector('[data-poster-credit]')?.remove();},{once:true});
    img.src=p.image; img.alt=p.title; img.loading='lazy';
    img.style.objectFit='contain'; img.style.position='relative'; img.style.height='auto'; img.style.maxHeight='320px'; img.style.flex='1 1 auto'; img.style.minHeight='0';
    const a=document.createElement('a'); a.dataset.posterCredit=''; a.href=p.url; a.target='_blank'; a.rel='noopener noreferrer'; a.className='font-label text-label-sm underline'; a.textContent=p.source+' · '+p.license; a.title=[p.title,p.artist].filter(Boolean).join(' — '); card.lastElementChild.append(a);
  };
})();
