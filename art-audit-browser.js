'use strict';
(()=>{
const $=id=>document.getElementById(id),KEY='verbo-art-audit-browser-v1',TENSES=['present','passe','imparfait','futur','conditionnel','subjonctif','bonus'];
const norm=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const media=/\b(oil|huile|watercolou?r|aquarelle|tempera|gouache|pastel|acrylic|acrylique|encaustic|fresco|fresque|distemper|detrempe)\b/;
const excluded=/\b(tapestr(?:y|ies)|gobelins?|tapisserie|textile|woven|weaving|embroidery|needlework|carpet|rug|sculpture|statue|statuette|bronze|ceramic|porcelain|faience|pottery|engraving|etching|lithograph|woodcut|printmaking|gravure|estampe|photograph|photography|photo|drawing|dessin|sketch|esquisse|pencil|graphite|charcoal|fusain|crayon|furniture|decorative arts|frame|framed|detail|fragment|crop|cropped|reverse|verso|reproduction|replica|copy after|nude|naked|nu|nue|baigneuse|bather|toilette|massacre|execution|martyr|dead body|suicide|viol|rape|battle|bataille|murder|crucifixion)\b/;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let state={base:null,queue:[],results:{},log:[]}, running=false,stop=false,levelData=[],lastRequest=0,storageWarning=false;
try{const saved=localStorage.getItem(KEY);if(saved){const s=JSON.parse(saved);if(s.base&&Array.isArray(s.queue)&&s.results)state=s;}}catch(e){storageWarning=true;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){storageWarning=true;}}
function note(message){state.log.push(new Date().toLocaleTimeString()+' '+message);state.log=state.log.slice(-80);save();}
function say(message){$('status').textContent=message+(storageWarning?' Сохранение в браузере недоступно — экспортируйте результат перед закрытием.':'');}
function baseWorks(){return [...Object.values(state.base?.byKey||{}),...Object.values(state.base?.reserve||{}).flat()];}
function approved(){return Object.values(state.results).filter(r=>r.status==='accepted').map(r=>r.work);}
function identity(w){return String(w.identity||'');}
function titleKey(w){return norm(w.artist)+'|'+norm(w.title);}
function merged(){
 const out={schema:2,byKey:{...(state.base?.byKey||{})},reserve:Object.fromEntries(Object.entries(state.base?.reserve||{}).map(([k,v])=>[k,[...v]]))};
 const seen=new Set(baseWorks().map(identity)),titles=new Set(baseWorks().map(titleKey));
 for(const w of approved()){
  if(seen.has(identity(w))||titles.has(titleKey(w)))continue;
  seen.add(identity(w));titles.add(titleKey(w));
  const slots=window.VerboCatalog.filter(v=>v.level===w.level).flatMap(v=>TENSES.map(t=>v.word+'|'+t));
  const free=slots.find(k=>!Object.hasOwn(out.byKey,k));
  if(free)out.byKey[free]=w;else (out.reserve[w.level]??=[]).push(w);
 }
 return out;
}
function render(){
 const total=state.queue.length,done=state.queue.filter(p=>state.results[p.identity]).length,accepted=approved().length;
 $('base').textContent=Object.keys(state.base?.byKey||{}).length;
 $('added').textContent=accepted;
 $('done').textContent=done+' / '+total;
 $('failed').textContent=done-accepted;
 $('progress').max=Math.max(total,1);$('progress').value=done;
 $('start').disabled=running||!state.base||!levelData.length||done===total;
 $('stop').disabled=!running;$('retry').disabled=running||!state.queue.some(p=>state.results[p.identity]&&state.results[p.identity].status!=='accepted');
 $('import').disabled=running;$('export').disabled=!state.base;$('report').disabled=!state.base;
 $('importInfo').textContent=state.base?'Импортировано: '+Object.keys(state.base.byKey).length+' основных картин, '+total+' отклонённых ссылок.':'Архив ещё не импортирован.';
 const out=merged();
 $('levels').replaceChildren(...levelData.map(([level,movement])=>{
  const slots=window.VerboCatalog.filter(v=>v.level===level).flatMap(v=>TENSES.map(t=>v.word+'|'+t)),r=out.reserve[level]||[];
  const tr=document.createElement('tr');for(const v of [level+' · '+movement.split(' · ')[0],slots.filter(k=>out.byKey[k]).length+' / '+slots.length,r.length+' / '+Math.ceil(slots.length*.2),approved().filter(w=>w.level===level).length]){const td=document.createElement('td');td.textContent=v;tr.append(td);}return tr;
 }));
 $('log').textContent=state.log.join('\n')||'—';$('log').scrollTop=$('log').scrollHeight;
}
function validCandidate(x){return x&&x.byKey&&typeof x.byKey==='object'&&!Array.isArray(x.byKey)&&Object.values(x.byKey).every(w=>w&&typeof w.identity==='string'&&typeof w.title==='string'&&typeof w.artist==='string');}
function validQueue(x){return Array.isArray(x)&&x.every(w=>w&&typeof w.identity==='string'&&typeof w.image==='string'&&typeof w.source==='string');}
async function unzip(file){
 const b=await file.arrayBuffer();if(b.byteLength>30*1024*1024)throw Error('Архив слишком большой.');
 const d=new DataView(b),u=new Uint8Array(b),decoder=new TextDecoder();let end=-1;
 for(let i=b.byteLength-22;i>=Math.max(0,b.byteLength-65557);i--)if(d.getUint32(i,true)===0x06054b50){end=i;break;}
 if(end<0)throw Error('Не удалось прочитать ZIP.');
 const count=d.getUint16(end+10,true);let p=d.getUint32(end+16,true);const files=[];
 for(let n=0;n<count;n++){
  if(d.getUint32(p,true)!==0x02014b50)throw Error('Некорректный ZIP.');
  const method=d.getUint16(p+10,true),length=d.getUint32(p+20,true),size=d.getUint32(p+24,true),nameLen=d.getUint16(p+28,true),extra=d.getUint16(p+30,true),comment=d.getUint16(p+32,true),offset=d.getUint32(p+42,true);
  const name=decoder.decode(u.subarray(p+46,p+46+nameLen)).split('/').pop();p+=46+nameLen+extra+comment;
  if(!['art-collection.candidate.json','rejected-images.json'].includes(name))continue;
  if(size>20*1024*1024||d.getUint32(offset,true)!==0x04034b50)throw Error('Некорректный файл в ZIP.');
  const start=offset+30+d.getUint16(offset+26,true)+d.getUint16(offset+28,true),bytes=u.slice(start,start+length);
  let data;
  if(method===0)data=bytes;
  else if(method===8&&typeof DecompressionStream!=='undefined'){data=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());}
  else throw Error('Распакуйте архив и выберите два JSON-файла вручную.');
  if(data.length!==size)throw Error('Ошибка распаковки '+name);
  files.push(JSON.parse(decoder.decode(data)));
 }return files;
}
$('import').addEventListener('change',async e=>{
 try{
  const docs=[];for(const f of e.target.files){if(/\.zip$/i.test(f.name))docs.push(...await unzip(f));else docs.push(JSON.parse(await f.text()));}
  const base=docs.find(validCandidate),queue=docs.find(validQueue);
  if(!base||!queue)throw Error('Нужны оба файла: кандидат и список отклонённых ссылок.');
  const dedup=[...new Map(queue.map(w=>[w.identity,w])).values()].filter(w=>!Object.values(base.byKey).some(x=>x.identity===w.identity));
  const same=JSON.stringify(Object.keys(base.byKey))===JSON.stringify(Object.keys(state.base?.byKey||{}))&&JSON.stringify(dedup.map(w=>w.identity))===JSON.stringify(state.queue.map(w=>w.identity));
  if(!same&&state.base&&!confirm('Заменить текущий импорт и локальные результаты новой базой?'))return;
  state={base,queue:dedup,results:same?state.results:{},log:same?state.log:[]};
  note('Импорт: '+Object.keys(base.byKey).length+' основных, '+dedup.length+' ссылок.');
  say('Готово. Нажмите «Запустить / продолжить».');render();
 }catch(err){say('Импорт не выполнен: '+err.message);}finally{e.target.value='';}
});
async function rate(){await pause(Math.max(0,1500-(Date.now()-lastRequest)));lastRequest=Date.now();}
function trustedAic(p){try{const u=new URL(p.image);return p.source==='Art Institute of Chicago'&&/^aic:\d+$/.test(p.identity)&&u.protocol==='https:'&&u.hostname==='www.artic.edu'&&u.pathname.startsWith('/iiif/2/');}catch{return false;}}
async function loadImage(url){
 await rate();
 return new Promise((resolve,reject)=>{const img=new Image();let settled=false;const finish=(error)=>{if(settled)return;settled=true;clearTimeout(timer);img.onload=img.onerror=null;if(error){img.removeAttribute('src');reject(error);}else resolve({width:img.naturalWidth,height:img.naturalHeight});};const timer=setTimeout(()=>finish(Error('Тайм-аут загрузки')),25000);img.onload=()=>finish();img.onerror=()=>finish(Error('Браузер не загрузил изображение (HTTP-статус недоступен)'));img.src=url;});
}
async function metadata(p){
 await rate();const id=p.identity.split(':')[1],url='https://api.artic.edu/api/v1/artworks/'+id+'?fields=id,title,artist_title,image_id,is_public_domain,artwork_type_title,medium_display,date_display';
 const r=await fetch(url,{signal:AbortSignal.timeout(20000),credentials:'omit'});if(!r.ok){const error=Error('API метаданных HTTP '+r.status);error.blocked=[403,429].includes(r.status);throw error;}return (await r.json()).data;
}
function validate(p,a,dimensions){
 if(!a||String(a.id)!==p.identity.split(':')[1]||!a.is_public_domain||!a.image_id||!p.image.includes('/'+a.image_id+'/'))throw Error('Нет подтверждения объекта или открытых прав.');
 if(norm(a.artwork_type_title)!=='painting'||!media.test(norm(a.medium_display))||excluded.test(norm([a.title,a.medium_display].join(' '))))throw Error('Не соответствует фильтру живописи.');
 const level=levelData.find(([, ,artists])=>artists.some(name=>norm(name)===norm(a.artist_title)));if(!level)throw Error('Художник не входит в утверждённый список.');
 if(Math.max(dimensions.width,dimensions.height)<750||Math.min(dimensions.width,dimensions.height)<350)throw Error('Недостаточное разрешение.');
 return {image:p.image,full:p.image.replace('/full/843,/','/full/full/'),title:a.title,artist:a.artist_title,medium:a.medium_display,artworkType:'Painting',year:a.date_display,source:p.source,url:'https://www.artic.edu/artworks/'+a.id,license:'CC0',identity:p.identity,level:level[0],movement:level[1],verified_width:dimensions.width,verified_height:dimensions.height,browser_verified:true,visual_review_required:true};
}
async function run(){
 if(running||!state.base||!levelData.length)return;running=true;stop=false;render();let failures=0;
 try{
 for(const p of state.queue){
  if(stop)break;if(state.results[p.identity])continue;
  say('Проверяется '+p.identity+' · '+(Object.keys(state.results).length+1)+' из '+state.queue.length);
  try{
   if(!trustedAic(p))throw Error('Источник не поддерживается этой версией браузерного аудита.');
   const dimensions=await loadImage(p.image);
   if(stop)break;
   const a=await metadata(p);const work=validate(p,a,dimensions);
   const known=[...baseWorks(),...approved()];
   if(known.some(w=>identity(w)===identity(work)||titleKey(w)===titleKey(work)))throw Error('Дубликат по идентификатору или автору и названию.');
   state.results[p.identity]={status:'accepted',work};failures=0;note('OK '+p.identity+' '+dimensions.width+'×'+dimensions.height);
  }catch(err){state.results[p.identity]={status:'unconfirmed',reason:err.message};note('Не подтверждено '+p.identity+': '+err.message);failures++;if(err.blocked||failures>=5){stop=true;say('Проверка приостановлена после отказа API или серии ошибок. Не продолжайте при блокировке; повтор возможен позже.');}}
  save();render();
 }
 if(!stop)say('Проверка завершена. Экспортируйте результаты.');else if(failures<5&&!$('status').textContent.includes('приостановлена'))say('Остановлено. Прогресс сохранён.');
 }finally{running=false;save();render();}
}
$('start').onclick=run;$('stop').onclick=()=>{stop=true;say('Остановка после текущего запроса…');};$('retry').onclick=()=>{for(const p of state.queue)if(state.results[p.identity]?.status==='unconfirmed')delete state.results[p.identity];save();render();say('Неудачные ссылки возвращены в очередь. Запустите проверку, когда доступ восстановится.');};
function download(name,data){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$('export').onclick=()=>download('art-collection.browser-candidate.json',merged());
$('report').onclick=()=>download('art-audit.browser-report.json',{base_count:Object.keys(state.base.byKey).length,queue:state.queue,results:state.results,limitations:['Image loading and dimensions only; image bytes may be cross-origin and not available for hashing.','Duplicates by source ID and normalized artist/title only; visual review required.','Candidate not deployed.']});
fetch('art-audit-levels.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(x=>{levelData=x;render();if(state.base)say('Сохранённый прогресс восстановлен.');}).catch(e=>say('Не удалось загрузить список художников: '+e.message));render();
})();