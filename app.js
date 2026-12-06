import {books, editions, parseVpl, queryVerses, references, importBibleFiles} from './bible.js';
import {starter, songs, themes} from './library.js';
import {lyricMatches, semanticMatches} from './matcher.js';

const root = document.querySelector('#app');
const mode = new URLSearchParams(location.search).get('output');
const channel = new BroadcastChannel('chancel-output-v1');
const icons = {
  monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  book:'<path d="M4 19V5a2 2 0 0 1 2-2h14v16H6a2 2 0 1 0 0 4h14M8 7h8"/>',
  music:'<path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  palette:'<path d="M12 3a9 9 0 1 0 0 18h1.5a1.5 1.5 0 0 0 1-2.6 1.5 1.5 0 0 1 1-2.6H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9.8Z"/><path d="M7.5 12h.01M10 7.5h.01m5 0h.01m3 4h.01" stroke-width="3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  chevron:'<path d="m9 6 6 6-6 6"/>', down:'<path d="m6 9 6 6 6-6"/>', left:'<path d="m15 6-6 6 6 6"/>',
  play:'<path d="m8 5 11 7-11 7Z"/>', square:'<rect x="5" y="5" width="14" height="14" rx="2"/>',
  eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3h3l2 3 4-1 1-3 3-1 2-3-2-2 1-3-2-3h-3l-2-2Z"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  edit:'<path d="m14 5 5 5M4 20l4-1L21 6l-3-3L5 16l-1 4Z"/>',
  more:'<path d="M5 12h.01m7 0h.01m7 0h.01" stroke-width="3"/>',
  expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  keyboard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7"/>',
  check:'<path d="m5 12 4 4L19 6"/>', x:'<path d="m6 6 12 12M18 6 6 18"/>',
  upload:'<path d="M12 16V3m-4 4 4-4 4 4M4 15v5h16v-5"/>',
  signal:'<path d="M3 20h.01M8 20v-4m5 4v-8m5 8V8"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
};
const icon = name => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.layers}</svg>`;
const esc = (part='') => String(part).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => crypto.randomUUID();
const read = (key, fallback) => {try {return JSON.parse(localStorage.getItem(key)) ?? fallback;} catch {return fallback;}};
const model = read('chancel-show', {name:'Sunday Service',cues:structuredClone(starter),songs:structuredClone(songs),media:[],edition:'KJV'});
const save = () => localStorage.setItem('chancel-show',JSON.stringify(model));
let importedSongs=[], importedSongLoad, songImportRunning=false;
const allSongs=()=>{
  const preferred=[...model.songs,...importedSongs];
  const ids=new Set(model.songs.map(song=>song.id));
  const titles=new Set(preferred.map(song=>song.title.toLowerCase()));
  return [...model.songs,...importedSongs.filter(song=>!ids.has(song.id)),...hymnBank.filter(song=>!titles.has(song.title.toLowerCase()))];
};
function loadImportedSongs() {
  return importedSongLoad||=(storage('get','song-archive').then(songs=>{importedSongs=songs||[];}).catch(error=>{importedSongLoad=null;throw error;}));
}
const bus = {slide:null,next:null,black:false,message:'',timer:null};
let scratchCue=null;
let nav='service', active=model.cues[0]?.id, index=0, liveKey='', list=false, modal='', editor=null, notice='', noticeTimer;
let bibleQuery='John 3:16', bibleRows=[], bibleError='', loadVersion=0, songQuery='', listening=false, recognizer, detections=[];
let hymnBank=[], hymnLoad, hymnStatus='', songLimit=35, listenKind='scripture', detectionJob=0, detectionStatus='', detectionRunning=false, followId='', lastFollow=0;
const cache = new Map();
const mediaUrls = new Map();
const outputWindows = new Map();
let screenDetails;
let db;
function database() {
  return db ||= new Promise((resolve,reject)=>{
    const request=indexedDB.open('chancel-library',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('content');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function storage(action,key,value) {
  const databaseHandle=await database();
  return new Promise((resolve,reject)=>{
    const transaction=databaseHandle.transaction('content',action==='get'?'readonly':'readwrite');
    const store=transaction.objectStore('content');
    const request=action==='put'?store.put(value,key):store[action](key);
    transaction.oncomplete=()=>resolve(request.result);
    transaction.onerror=()=>reject(transaction.error);
    transaction.onabort=()=>reject(transaction.error);
  });
}
async function mediaUrl(id) {
  if (!mediaUrls.has(id)) mediaUrls.set(id,storage('get',id).then(blob=>blob ? URL.createObjectURL(blob):''));
  return mediaUrls.get(id);
}
const current = () => model.cues.find(c=>c.id===active) || (scratchCue?.id===active?scratchCue:null);
const preview = () => current()?.slides[index];
const typeIcon = type => ({song:'music',scripture:'book',media:'image',slides:'layers'}[type]);
const button = (action,label,iconName='',css='',title='') => `<button class="${css}" data-action="${action}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${iconName?icon(iconName):''}${label}</button>`;
const stamp = (label, theme='midnight') => ({body:label,label,theme});
function slideMarkup(slide, kind='') {
  if (!slide) return `<div class="slide blank ${kind}"></div>`;
  const validTheme=themes[slide.theme]?slide.theme:'midnight';
  const size = slide.body?.length>430?'very-long':slide.body?.length>215?'long':slide.body?.length>90?'medium':'short';
  const media=slide.background||{id:slide.mediaId,type:slide.mediaType};
  const mediaTag=media.type==='video'?'video':'img';
  return `<div class="slide ${slide.background?'has-background':''} theme-${validTheme} ${kind} ${size}" style="--text-scale:${Math.min(1.5,Math.max(.55,Number(slide.scale)||1))}">${media.id?`<${mediaTag} data-media="${esc(media.id)}" ${slide.background?'data-background':''} ${mediaTag==='video'?'muted playsinline loop':'alt=""'}></${mediaTag}>`:''}<div class="slide-copy">${slide.body?`<strong>${esc(slide.body)}</strong>`:''}${slide.sub?`<small>${esc(slide.sub)}</small>`:''}</div></div>`;
}
function hydrateMedia(container=root) {
  container.querySelectorAll('[data-media]').forEach(async element=>{
    try {
      const source=await mediaUrl(element.dataset.media);
      if(!source||!element.isConnected) return;
      if(element.getAttribute('src')!==source) element.src=source;
      if(element.tagName==='VIDEO'&&(element.closest('.playback,.monitor-screen')||element.hasAttribute('data-background'))) {
        element.muted=mode!=='audience'||element.hasAttribute('data-background');
        element.play().catch(()=>{if(mode==='audience'&&!element.muted){element.muted=true;element.play().catch(()=>{});}});
      }
    } catch {}
  });
}
function publish() {
  channel.postMessage({type:'state',bus});
  render();
}
const formatTimer = (timer) => {
  if (!timer) return '00:00';
  const seconds=Math.max(0,Math.ceil((timer.end?timer.end-Date.now():timer.left)/1000));
  return `${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`;
};
if (mode==='audience' || mode==='stage') {
  document.body.classList.add('output',mode);
  document.title=mode==='stage'?'Chancel Stage':'Chancel Audience';
  let last='';
  channel.onmessage=({data})=>{
    if(data.type!=='state') return;
    Object.assign(bus,data.bus);
    const hash=JSON.stringify(mode==='audience'?[bus.slide,bus.black]:bus);
    if(hash===last) return;
    last=hash;
    const video=root.querySelector('video.playing-output');
    const currentMedia=video?.dataset.media;
    const nextSlide=bus.black?null:bus.slide;
    root.innerHTML=mode==='audience'?slideMarkup(nextSlide,'playback'):`<main class="stage-layout"><header><span>STAGE DISPLAY</span><time data-timer></time></header><section><div><label>CURRENT</label>${slideMarkup(nextSlide)}</div><div><label>UP NEXT</label>${slideMarkup(bus.next)}</div></section><aside>${esc(bus.message)}</aside></main>`;
    const nextVideo=root.querySelector('.playback video');
    if(nextVideo) {
      if(video && currentMedia===nextVideo.dataset.media && video.hasAttribute('data-background')===nextVideo.hasAttribute('data-background')) nextVideo.replaceWith(video);
      else nextVideo.classList.add('playing-output');
    }
    hydrateMedia(root);
    updateTimer();
  };
  function updateTimer() {root.querySelectorAll('[data-timer]').forEach(n=>n.textContent=formatTimer(bus.timer));}
  channel.postMessage({type:'ready'});
  setInterval(updateTimer,250);
  if(location.protocol!=='chancel:') root.addEventListener('dblclick',()=>{if(document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(()=>{});});
} else {
  channel.onmessage=({data})=>{if(data.type==='ready') channel.postMessage({type:'state',bus});};
  root.addEventListener('click',handleClick);
  root.addEventListener('submit',handleSubmit);
  root.addEventListener('input',handleInput);
  root.addEventListener('change',handleChange);
  document.addEventListener('keydown',handleKeys);
  render();
  if(!window.chancelOutputs&&typeof window.getScreenDetails==='function') {
    navigator.permissions?.query({name:'window-management'}).then(permission=>{if(permission.state==='granted') detectScreens(false);}).catch(()=>{});
  }
  setInterval(()=>{
    const clock=document.querySelector('#clock');
    if(clock) clock.textContent=new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
    document.querySelectorAll('[data-timer]').forEach(node=>node.textContent=formatTimer(bus.timer));
  },250);
}
function render() {
  if(mode) return;
  const cue=current(), slide=preview();
  const navItems=[['service','layers','Service'],['bible','book','Scripture'],['songs','music','Songs'],['media','image','Media'],['themes','palette','Backgrounds']];
  root.innerHTML=`
    <header class="top">
      <a class="brand" href="/" data-action="nav:service"><img src="/assets/icon.svg" alt=""><span>chancel<span class="studio">STUDIO</span></span></a>
      <div class="top-divider"></div>
      <nav aria-label="Workspace">${navItems.map(([key,symbol,label])=>button('nav:'+key,label,symbol,nav===key?'tab selected':'tab')).join('')}</nav>
      <div class="top-actions">${button('modal:listen',listening?'Listening':'Listen','mic',listening?'listening control':'control')}${button('modal:outputs','Outputs','monitor','control output-control')}${button('modal:settings','','settings','icon-button','Settings')}</div>
    </header>
    <main class="workspace">
      <aside class="rundown">
        <div class="rundown-heading"><span class="eyebrow">RUNDOWN</span>${button('modal:rundown','','more','icon-button','Rundown options')}</div>
        <div class="service-name"><h2>${esc(model.name)}</h2><p>${model.cues.length} ${model.cues.length===1?'cue':'cues'} in service</p></div>
        <div class="cue-list">${model.cues.map((c,i)=>`<button class="cue ${c.id===active?'chosen':''}" data-action="cue:${i}"><span class="cue-icon ${c.type}">${icon(typeIcon(c.type))}</span><span class="cue-text"><strong>${esc(c.title)}</strong><small>${c.type==='song'?'Song':c.type==='scripture'?'Scripture':c.type==='media'?'Media':'Presentation'} · ${c.slides.length} ${c.slides.length===1?'slide':'slides'}</small></span>${liveKey.startsWith(c.id+':')?`<span class="live-dot" aria-label="Live"></span>`:`<span class="cue-index">${String(i+1).padStart(2,'0')}</span>`}</button>`).join('')||'<p class="empty">Add a cue to begin.</p>'}</div>
        <div class="rundown-bottom">${button('modal:add','Add cue','plus','add-button')}</div>
      </aside>
      <section class="main-area">${nav==='service'?serviceView(cue,slide):libraryView()}</section>
      <aside class="inspector">
        <div class="inspector-heading"><h2>Inspector</h2>${icon('layers')}</div>
        ${slide?`<div class="inspector-content"><div class="inspector-caption"><span class="eyebrow">SLIDE</span><span>${index+1} of ${cue.slides.length}</span></div><h3>${esc(slide.label)}</h3><p class="muted">${esc(cue.title)}</p>
        <div class="fields"><label for="theme-select">Theme</label><select id="theme-select">${Object.entries(themes).map(([name,label])=>`<option value="${name}" ${slide.theme===name?'selected':''}>${label}</option>`).join('')}</select><label for="scale-select">Text size</label><select id="scale-select">${[[.75,'Small'],[1,'Standard'],[1.25,'Large']].map(([value,label])=>`<option value="${value}" ${(slide.scale||1)===value?'selected':''}>${label}</option>`).join('')}</select></div>
        ${button('modal:edit','Edit cue','edit','control wide')}${cue.type!=='media'?button('modal:background','Slide background','image','control wide background-button'):''}</div>`:'<p class="empty">Select a slide to edit its appearance.</p>'}
        <div class="inspector-tools"><div class="eyebrow">STAGE TOOLS</div>${button('modal:timer',`<span>Countdown</span><b data-timer>${formatTimer(bus.timer)}</b>`,'clock','tool-row')}${button('modal:message','<span>Stage message</span>','list','tool-row')}</div>
        <div class="inspector-foot">${button('modal:shortcuts','Keyboard shortcuts','keyboard','tool-row')}</div>
      </aside>
    </main>
    <footer class="status"><div><span class="status-light"></span> Session ready <span class="foot-divider"></span><span>${model.edition} Bible</span></div><div><span>${icon('monitor')} ${bus.black?'Audience blacked out':bus.slide?'Audience live':'Audience standing by'}</span><span class="foot-divider"></span><span id="clock">${new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span></div></footer>
    ${notice?`<div class="toast" role="status">${icon('check')}${esc(notice)}</div>`:''}
    ${modal?modalView():''}`;
  hydrateMedia();
}
function serviceView(cue,slide) {
  return `<div class="main-heading"><div><div class="eyebrow heading-eyebrow">${icon('layers')} PRESENTATION</div><h1>Live workspace</h1></div><div class="main-actions">${button('black','Blackout','square',bus.black?'control blackout active':'control blackout')}${button('live','Go live','play','primary')}</div></div>
  <section class="monitors"><article class="monitor"><div class="monitor-label"><span><i class="purple-dot"></i> PREVIEW</span><span class="monitor-detail">Next on screen</span></div><div class="monitor-screen">${slideMarkup(slide)}</div><div class="monitor-footer"><span>${esc(slide?.label||'No cue selected')}</span><span>${slide?'16:9':''}</span></div></article>
  <article class="monitor"><div class="monitor-label"><span><i class="${bus.slide&&!bus.black?'live-dot':'gray-dot'}"></i> PROGRAM</span><span class="monitor-detail ${bus.slide&&!bus.black?'green':''}">${bus.black?'Blackout':bus.slide?'On air':'Standby'}</span></div><div class="monitor-screen">${bus.slide&&!bus.black?slideMarkup(bus.slide):`<div class="slide standby">${icon('monitor')}<span>${bus.black?'Audience output blacked out':'Nothing on screen'}</span></div>`}</div><div class="monitor-footer"><span>Audience output</span>${button('output:audience','','expand','icon-button','Open audience display')}</div></article></section>
  <section class="slide-panel"><div class="slide-panel-heading"><div><h2>${esc(cue?.title||'Slides')}</h2><span>${cue?.slides.length||0} slides</span></div><div class="slide-controls">${button('grid','','grid',!list?'icon-button pressed':'icon-button','Grid view')}${button('list','','list',list?'icon-button pressed':'icon-button','List view')}<span class="foot-divider"></span>${button('previous','','left','icon-button','Previous slide')}${button('next','','chevron','icon-button','Next slide')}</div></div>
  <div class="slide-grid ${list?'row-view':''}">${cue?.slides.map((item,i)=>`<button class="slide-card ${i===index?'selected-slide':''}" data-action="slide:${i}"><div class="thumb">${slideMarkup(item)}<span class="slide-number">${i+1}</span>${liveKey===cue.id+':'+i&&!bus.black?'<span class="on-air">LIVE</span>':''}</div><span class="slide-label">${esc(item.label)}</span></button>`).join('')||'<p class="empty">Select a cue to see its slides.</p>'}</div></section>`;
}
function libraryView() {
  const labels={bible:['Scripture','Search a passage or keyword in your Bible library.'],songs:['Songs','Build worship cues from your song library.'],media:['Media','Project images and video from this computer.'],themes:['Backgrounds','Choose a still or motion look for the slide in preview.']};
  const [title,desc]=labels[nav];
  return `<div class="library-view"><div class="main-heading"><div><div class="eyebrow heading-eyebrow">${icon(typeIcon(nav==='bible'?'scripture':nav==='songs'?'song':nav)||'palette')} LIBRARY</div><h1>${title}</h1><p>${desc}</p></div>
  ${nav==='songs'?button('modal:song','New song','plus','primary'):nav==='media'?button('import-media','Import media','upload','primary'):nav==='bible'?button('modal:edition','Import edition','upload','control'):''}</div>
  ${nav==='bible'?`<form class="search-form" data-form="bible"><label class="search-field">${icon('search')}<input name="search" aria-label="Scripture search" placeholder="Try John 3:16–18 or amazing grace" value="${esc(bibleQuery)}"></label><select name="edition" aria-label="Bible edition">${Object.entries({...editions,...model.editions}).map(([key,label])=>`<option value="${esc(key)}" ${model.edition===key?'selected':''}>${esc(label)} · ${esc(key)}</option>`).join('')}</select><button class="primary">Search</button></form><div id="bible-results">${bibleResults()}</div>`
  :nav==='songs'?`<div class="search-form"><label class="search-field">${icon('search')}<input id="song-query" aria-label="Search songs" placeholder="Search songs…" value="${esc(songQuery)}"></label>${button('import-song','Import songs','upload','control')}</div><div class="library-results" id="song-results">${songResults()}</div>`
  :nav==='media'?`<div class="library-results">${model.media.length?model.media.map((m,i)=>`<article class="result"><div><h3>${esc(m.title)}</h3><p>${esc(m.type)}</p></div>${preview()&&current()?.type!=='media'?button('media-background:'+i,'Use as background','image','control'):''}${button('queue-media:'+i,'Add cue','plus','control')}</article>`).join(''):'<div class="empty">Import a JPG, PNG, WebP, MP4, or WebM file to build your media library.</div>'}</div>`
  :`<div class="theme-grid">${Object.entries(themes).map(([key,label])=>`<button class="slide-card" data-action="theme:${key}">${slideMarkup(stamp('Sunday Service',key))}<span class="slide-label">${esc(label)}</span></button>`).join('')}</div>`}</div>`;
}
function bibleResults() {
  return `<div class="library-bar"><span>${bibleError?esc(bibleError):`${bibleRows.length} matches`}</span>${bibleRows.length?button('queue-verses','Add results','plus','control'):''}</div><div class="library-results">${bibleRows.map((v,i)=>`<article class="result"><div><h3>${books[v.book]} ${v.chapter}:${v.verse}</h3><p>${esc(v.body||'Verse omitted in this edition.')}</p></div><div>${button('preview-verse:'+i,'','eye','icon-button','Preview verse')}${button('queue-verse:'+i,'','plus','icon-button','Add verse')}</div></article>`).join('')}</div>`;
}
function loadHymns() {
  if(hymnLoad) return hymnLoad;
  hymnStatus='Loading the hymn bank…';
  hymnLoad=Promise.all([loadImportedSongs(),fetch('/data/hymns.json')]).then(([,response])=>{
    if(!response.ok) throw new Error('Hymn bank unavailable');
    return response.json();
  }).then(hymns=>{
    hymnBank=hymns;
    hymnStatus='';
  }).catch(()=>{
    hymnStatus='The bundled hymn bank could not load.';
    hymnLoad=null;
  }).finally(()=>{
    const container=root.querySelector('#song-results');
    if(container) container.innerHTML=songResults();
  });
  return hymnLoad;
}
function songResults() {
  const found=allSongs().filter(song=>[song.title,song.author,...song.slides.map(slide=>slide.body)].join(' ').toLowerCase().includes(songQuery.toLowerCase()));
  return `<p class="song-count">${esc(hymnStatus||found.length+' songs')}</p>`+(found.length?found.slice(0,songLimit).map(song=>`<article class="result"><div><h3>${esc(song.title)}</h3><p>${esc(song.author)}${song.author?' · ':''}${song.slides.length} sections${song.source?' · '+esc(song.source):''}</p></div><div>${button('edit-song:'+esc(song.id),'','edit','icon-button','Edit song')}${button('queue-song:'+esc(song.id),'Add cue','plus','control')}</div></article>`).join('')+(found.length>songLimit?button('more-songs','Show more songs','down','control'):''):'<p class="empty">No matching songs.</p>');
}
const input = (label,name,value='',attrs='') => `<label class="form-field">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const area = (label,name,value='',attrs='') => `<label class="form-field">${label}<textarea name="${name}" ${attrs}>${esc(value)}</textarea></label>`;
const submit = text => `<div class="dialog-actions"><button type="button" data-action="close" class="control">Cancel</button><button type="submit" class="primary">${text}</button></div>`;
function modalView() {
  let title='', body='';
  if(modal==='outputs') {
    title='Projection outputs';
    const native=Boolean(window.chancelOutputs);
    const canDetect=typeof window.getScreenDetails==='function';
    const help=native?'With Windows set to Extend, the audience display opens fullscreen on the first external monitor. A third display can show the stage view.':screenDetails?'The audience window opens at the bounds of the first external display. Browser chrome and fullscreen depend on your browser.':'Enable display detection in a supported desktop browser to position the audience window automatically. You can double-click the output for browser fullscreen.';
    body=`<p>${help}</p><div class="dialog-stack">${!native&&canDetect&&!screenDetails?button('detect-screens','Enable display detection','monitor','control'):''}${button('output:audience','Audience display','monitor','control')}${button('output:stage','Stage display','monitor','control')}${button('close-output:audience','Close audience display','x','control')}${button('clear','Clear audience output','square','control')}</div>`;
  } else if(modal==='add') {
    title='Add cue';
    body=`<div class="dialog-stack">${button('modal:new','Create presentation','layers','control')}${button('nav:bible','Find scripture','book','control')}${button('nav:songs','Choose a song','music','control')}${button('nav:media','Choose media','image','control')}</div>`;
  } else if(['edit','new','song'].includes(modal)) {
    const isSong=modal==='song';
    const target=isSong?editor:modal==='edit'?current():null;
    title=target?`Edit ${isSong?'song':'cue'}`:isSong?'New song':'New presentation';
    const rows=target?.slides.map(s=>`[${s.label}]\n${s.body}`).join('\n\n')||'';
    body=`<form data-form="editor">${input('Title','title',target?.title,'required maxlength="100"')}${isSong?input('Author or credit','author',target?.author):''}
      ${target?.type!=='media'?area(isSong?'Lyrics':'Slides','slides',rows,'rows="9" required placeholder="[Verse 1]&#10;Write your text here…"'):'<p>This cue uses a file from the media library.</p>'}
      ${target?.type!=='media'?'<p class="helper">Separate slides with a blank line. Place a label in square brackets above each slide.</p>':''}
      ${submit(target?'Save changes':isSong?'Save song':'Add presentation')}</form>`;
  } else if(modal==='rundown') {
    title='Rundown options';
    body=`<form data-form="rename">${input('Service name','name',model.name,'required maxlength="100"')}<button class="primary">Rename</button></form><div class="dialog-stack split">${button('move-up','Move selected cue up','left','control')}${button('move-down','Move selected cue down','down','control')}${button('remove','Remove selected cue','trash','control')}</div>`;
  } else if(modal==='background') {
    title='Slide background';
    body=`<form data-form="background"><label class="form-field">Image or animation<select name="background">${Object.entries(themes).map(([key,label])=>`<option value="theme:${key}" ${!preview()?.background&&preview()?.theme===key?'selected':''}>${esc(label)}</option>`).join('')}${model.media.map(media=>`<option value="media:${esc(media.id)}" ${preview()?.background?.id===media.id?'selected':''}>${esc(media.title)}${media.type==='video'?' · Loop':''}</option>`).join('')}</select></label><label class="background-scope"><input type="checkbox" name="all"> Apply to all slides in this cue</label>${submit('Apply background')}</form><p class="helper">Import your own still or looping video from Media.</p>`;
  } else if(modal==='timer') {
    title='Stage countdown';
    body=`<div class="timer-large" data-timer>${formatTimer(bus.timer)}</div><form data-form="timer">${input('Minutes','minutes',5,'type="number" min="1" max="180" required')}<div class="dialog-actions">${bus.timer?button('reset-timer','Reset','','control'):''}${bus.timer?button('pause-timer',bus.timer.end?'Pause':'Resume','','control'):''}<button class="primary">Start timer</button></div></form>`;
  } else if(modal==='message') {
    title='Stage message';
    body=`<form data-form="message">${area('Message visible on the stage display','message',bus.message,'rows="3" maxlength="300"')}${submit('Update stage')}</form>`;
  } else if(modal==='edition') {
    title='Import Bible edition';
    body=`<form data-form="edition"><label class="form-field">Edition preset<select id="edition-preset"><option value="">Custom edition</option><option value="NLT">New Living Translation (NLT)</option><option value="NIV">New International Version (NIV)</option><option value="NKJV">New King James Version (NKJV)</option><option value="RSV">Revised Standard Version (RSV)</option></select></label>${input('Edition code','code','','required maxlength="12" pattern="[A-Za-z0-9_-]+" placeholder="Example: MYB"')}${input('Edition name','name','','required maxlength="80"')}${input('Bible files','file','','type="file" accept=".txt,.usfm,.sfm,.usx" multiple required')}<p class="helper">Select a licensed verse-per-line text file or all the USFM or USX book files for one edition. The files are imported locally. Presets fill in the edition name and code.</p>${submit('Import edition')}</form>`;
  } else if(modal==='listen') {
    title='Live assistant';
    body=`<div class="assist-modes">${button('assist-mode:scripture','Scripture','book',listenKind==='scripture'?'control pressed':'control')}${button('assist-mode:song','Lyrics','music',listenKind==='song'?'control pressed':'control')}</div>
      <p>${listenKind==='scripture'?'Find explicit references or use the local AI model to match an English quote or paraphrase. Suggestions stay off the audience screen until you take them live.':'Match words from the microphone or a pasted lyric to the exact section of a song in your library.'}</p>
      <div class="dialog-stack">${button('listen-toggle',listening?'Stop microphone':'Start microphone','mic','control')}${listenKind==='song'&&current()?.type==='song'?button('follow-toggle',followId===current().id?'Stop following this song':'Follow this song when live','signal',followId===current().id?'primary':'control'):''}</div>
      <form data-form="detect">${area('Transcript','transcript','','rows="3" placeholder="Paste spoken or sung words"')}<button class="primary">${listenKind==='scripture'?'Find references':'Match lyrics'}</button></form>
      <div class="dialog-stack split" id="detections" aria-live="polite">${detectionMarkup()}</div>`;
  } else if(modal==='settings') {
    title='Workspace settings';
    body=`<p>Rundown, songs and imported files are stored locally in this app.</p><div class="dialog-stack">${button('export','Export workspace backup','upload','control')}${button('import-show','Import workspace backup','upload','control')}${button('modal:shortcuts','Keyboard shortcuts','keyboard','control')}</div><p class="helper">Backups include your cues, songs, media, and imported Bible editions.</p>`;
  } else if(modal==='shortcuts') {
    title='Keyboard shortcuts';
    body='<dl class="shortcuts"><div><dt>Take preview live</dt><dd><kbd>Space</kbd></dd></div><div><dt>Previous / next preview</dt><dd><kbd>←</kbd> <kbd>→</kbd></dd></div><div><dt>Toggle blackout</dt><dd><kbd>B</kbd></dd></div><div><dt>Find scripture</dt><dd><kbd>/</kbd></dd></div><div><dt>Close dialog</dt><dd><kbd>Esc</kbd></dd></div></dl>';
  }
  return `<div class="overlay"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><header><h2 id="dialog-title">${title}</h2>${button('close','','x','icon-button','Close dialog')}</header><div class="dialog-body">${body}</div></section></div>`;
}
function setModal(name) {
  modal=name;
  if(name==='song') editor=null;
  if(name==='listen'&&listenKind==='song') loadHymns();
  render();
  if(name) root.querySelector('.dialog input:not([type=file]),.dialog textarea,.dialog button')?.focus();
}
function toast(message) {
  notice=message;
  clearTimeout(noticeTimer);
  render();
  noticeTimer=setTimeout(()=>{notice='';root.querySelector('.toast')?.remove();},3200);
}
function navigate(target) {
  nav=target;modal='';
  render();
  if(nav==='bible') searchBible();
  if(nav==='songs') loadHymns();
}
async function getBible(key) {
  if(!cache.has(key)) {
    const promise=(async()=>{
      const raw=key in editions ? await fetch('/data/'+key+'.txt').then(response=>{
        if(!response.ok) throw new Error('Unable to load this Bible edition.');
        return response.text();
      }):await storage('get','bible:'+key);
      if(!raw) throw new Error('Import this edition again to use it.');
      return parseVpl(raw);
    })();
    cache.set(key,promise);
    promise.catch(()=>cache.delete(key));
  }
  return cache.get(key);
}
async function searchBible() {
  const version=++loadVersion;
  bibleError='Loading Bible edition…';bibleRows=[];
  render();
  try {
    const data=await getBible(model.edition);
    if(version!==loadVersion) return;
    bibleRows=queryVerses(data,bibleQuery).filter(verse=>verse.body);
    bibleError='';
  } catch(error) {
    if(version!==loadVersion) return;
    bibleError=error.message;
  }
  const results=root.querySelector('#bible-results');
  if(results) results.innerHTML=bibleResults();
}
function verseCue(rows) {
  const titleFor = v => `${books[v.book]} ${v.chapter}:${v.verse}`;
  const title=rows.length===1?titleFor(rows[0]):bibleQuery;
  return {id:uid(),title,type:'scripture',slides:rows.map(v=>({label:titleFor(v)+' · '+model.edition,sub:titleFor(v).toUpperCase()+' · '+model.edition,theme:'midnight',body:v.body}))};
}
function selectCue(id) {active=id;index=0;nav='service';modal='';render();}
function queue(cue) {
  if(!cue) return;
  const copy=structuredClone(cue);
  copy.id=uid();
  model.cues.push(copy);save();selectCue(copy.id);toast('Added to rundown');
}
function step(amount) {
  const cue=current();
  if(!cue) return;
  if(cue.slides[index+amount]) {index+=amount;render();return;}
  const neighbor=model.cues[model.cues.indexOf(cue)+amount];
  if(neighbor) {active=neighbor.id;index=amount>0?0:neighbor.slides.length-1;render();}
}
function take() {
  const cue=current();
  if(!preview()) return;
  bus.slide=structuredClone(preview());
  const nextSlide=cue.slides[index+1]||(cue!==scratchCue?model.cues[model.cues.indexOf(cue)+1]?.slides[0]:null);
  bus.next=nextSlide?structuredClone(nextSlide):null;
  liveKey=cue.id+':'+index;
  bus.black=false;
  publish();
}
async function detectScreens(report=true) {
  try {
    screenDetails=await window.getScreenDetails();
    if(modal==='outputs') render();
  } catch {
    if(report) toast('Display detection needs browser permission. You can still open the output manually.');
  }
}
function browserDisplay(target) {
  const current=screenDetails?.currentScreen;
  const external=screenDetails?.screens.filter(display=>display!==current)||[];
  return external[target==='audience'?0:1];
}
async function openOutput(target) {
  if(window.chancelOutputs) {
    try {
      if(!await window.chancelOutputs.open(target)) throw new Error('The projection display could not open.');
      modal='';render();
    } catch(error) {toast(error.message);}
    return;
  }
  const display=browserDisplay(target);
  const bounds=display?`left=${display.availLeft},top=${display.availTop},width=${display.availWidth},height=${display.availHeight}`:'width=960,height=540';
  const known=outputWindows.get(target);
  const win=known&&!known.closed?known:window.open('/?output='+target,'chancel-'+target,'popup,'+bounds);
  if(!win) toast('Allow pop-ups to open the projection display.');
  else {
    outputWindows.set(target,win);
    if(display&&win===known) {
      win.moveTo(display.availLeft,display.availTop);
      win.resizeTo(display.availWidth,display.availHeight);
    }
    win.focus();
    channel.postMessage({type:'state',bus});
    modal='';render();
  }
}
async function closeOutput(target) {
  if(window.chancelOutputs) {
    try {await window.chancelOutputs.close(target);}
    catch(error) {toast(error.message);return;}
  } else {
    outputWindows.get(target)?.close();
    outputWindows.delete(target);
  }
  setModal('');
}
function chooseFile(accept,multiple,callback) {
  const fileInput=document.createElement('input');
  fileInput.type='file';fileInput.accept=accept;fileInput.multiple=multiple;
  fileInput.addEventListener('change',async()=>{
    try {await callback([...fileInput.files]);}
    catch(error) {toast(error.message||'Unable to import the selected file.');}
  });
  fileInput.click();
}
function parseSlides(text,type,previous=[]) {
  return text.trim().split(/\r?\n[\t ]*\r?\n+/).filter(block=>block.trim()).map((block,i)=>{
    const heading=block.trim().match(/^\[([^\]\r\n]+)\](?:\r?\n|$)/);
    const body=block.trim().slice(heading?.[0].length||0).trim();
    return {...previous[i],label:heading?.[1]||`${type==='song'?'Verse':'Slide'} ${i+1}`,body,theme:previous[i]?.theme||'worship'};
  }).filter(slide=>slide.body);
}
async function saveSongArchive(songs) {
  if(songImportRunning) throw new Error('A song import is already running.');
  songImportRunning=true;
  try {
    await loadImportedSongs();
    const identity=song=>JSON.stringify([song.title.trim().toLowerCase(),song.slides.map(slide=>slide.body.trim())]);
    const seen=new Set([...model.songs,...importedSongs].map(identity));
    const unique=songs.filter(song=>{
      const key=identity(song);
      if(seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const combined=[...importedSongs,...unique];
    await storage('put','song-archive',combined);
    importedSongs=combined;
    toast(`${unique.length} ${unique.length===1?'song':'songs'} imported${unique.length<songs.length?` · ${songs.length-unique.length} duplicates skipped`:''}`);
  } finally {songImportRunning=false;}
}
function parseSongArchive(text) {
  const data=JSON.parse(text.replace(/^\uFEFF/,''));
  const records=Array.isArray(data)?data:data?.songs||data?.Songs||(data?.title||data?.Title?[data]:null);
  if(!Array.isArray(records)||!records.length) throw new Error('Expected a JSON song array or an object with a songs list.');
  return records.map(record=>{
    const title=record?.title||record?.Title||record?.name||record?.Name;
    const author=record?.author||record?.Author||record?.artist||record?.Artist;
    const parts=record?.slides||record?.sections||record?.verses||record?.Verses||record?.lyrics||record?.Lyrics||record?.text||record?.Text;
    let slides=[];
    if(typeof parts==='string') slides=parseSlides(parts,'song');
    else if(Array.isArray(parts)) slides=parts.flatMap((part,i)=>{
      let body=typeof part==='string'?part:part?.body||part?.text||part?.Text||part?.lyrics||part?.Lyrics||part?.lines||part?.Lines;
      if(Array.isArray(body)) body=body.filter(line=>typeof line==='string').join('\n');
      const label=part?.label||part?.name||part?.Name||part?.title||part?.Type;
      return typeof body==='string'&&body.trim()?[{label:typeof label==='string'?label:`Verse ${i+1}`,body:body.trim(),theme:'worship'}]:[];
    });
    if(typeof title!=='string'||!title.trim()||!slides.length) throw new Error('A song in this JSON file has no recognized title or lyrics.');
    return {id:uid(),type:'song',title:title.trim(),author:typeof author==='string'?author:'',slides};
  });
}
function parseSongSelect(text,fallbackTitle) {
  const fields=new Map(text.replace(/^\uFEFF/,'').split(/\r?\n/).flatMap(line=>{
    const match=line.match(/^([^=]+)=(.*)$/);
    return match?[[match[1].toLowerCase(),match[2]]]:[];
  }));
  const slides=[];
  for(const [field,body] of fields) {
    const match=field.match(/^(verse|chorus|bridge|prechorus|tag)\s*(\d*)$/);
    if(!match||!body.trim()) continue;
    slides.push({label:match[1][0].toUpperCase()+match[1].slice(1)+(match[2]?' '+match[2]:''),body:body.replace(/\|/g,'\n').trim(),theme:'worship'});
  }
  if(!slides.length) throw new Error('No lyrics were found in this SongSelect text export.');
  return {id:uid(),type:'song',title:fields.get('title')||fallbackTitle,author:fields.get('author')||fields.get('authors')||'',slides};
}
function parseOpenLyrics(text,fallbackTitle) {
  const doc=new DOMParser().parseFromString(text,'application/xml');
  if(doc.documentElement.localName!=='song') throw new Error('Choose an OpenLyrics song XML file.');
  const local=(node,name)=>[...node.getElementsByTagNameNS('*',name)];
  const lyrics=local(doc,'lyrics')[0];
  if(!lyrics) throw new Error('No lyrics were found in this song XML file.');
  if(!local(lyrics,'verse').length) {
    const lines=lyrics.textContent.replace(/\r/g,'').split('\n');
    const formatted=lines.map(line=>{
      const heading=line.trim().match(/^\[([VCPBET])(\d*)\]$/i);
      if(heading) return '\n['+({V:'Verse',C:'Chorus',P:'Pre-chorus',B:'Bridge',E:'Ending',T:'Tag'})[heading[1].toUpperCase()]+(heading[2]?' '+heading[2]:'')+']';
      return line.replace(/^\s+/,'');
    }).join('\n');
    const slides=parseSlides(formatted,'song');
    if(!slides.length) throw new Error('No lyrics were found in this song XML file.');
    return {id:uid(),title:local(doc,'title')[0]?.textContent.trim()||fallbackTitle,author:local(doc,'author')[0]?.textContent.trim()||'',type:'song',slides};
  }
  const sections=new Map();
  for(const verse of lyrics?local(lyrics,'verse'):[]) {
    const key=verse.getAttribute('name')||'v'+(sections.size+1);
    const label=key.replace(/^([vcbipte])(\d+)/,(_,letter,number)=>({v:'Verse',c:'Chorus',b:'Bridge',i:'Intro',p:'Pre-chorus',t:'Tag',e:'Ending'})[letter]+' '+number);
    const slides=local(verse,'lines').map(line=>{
      for(const br of local(line,'br')) br.replaceWith(doc.createTextNode('\n'));
      return {label,body:line.textContent.trim(),theme:'worship'};
    }).filter(slide=>slide.body);
    if(slides.length) sections.set(key,slides);
  }
  if(!sections.size) throw new Error('No lyrics were found in this OpenLyrics file.');
  const order=local(doc,'verseOrder')[0]?.textContent.trim().split(/\s+/).filter(key=>sections.has(key));
  const slides=(order?.length?order:[...sections.keys()]).flatMap(key=>sections.get(key));
  return {id:uid(),title:local(doc,'title')[0]?.textContent.trim()||fallbackTitle,author:local(doc,'author').map(author=>author.textContent.trim()).filter(Boolean).join(', '),type:'song',slides};
}
function download(name, object) {
  const url=URL.createObjectURL(new Blob([JSON.stringify(object,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function validCues(items,type) {
  return Array.isArray(items)&&items.every(c=>c && typeof c.title==='string' && typeof c.id==='string' && (type?c.type===type:['slides','song','scripture','media'].includes(c.type)) && Array.isArray(c.slides) && c.slides.length && c.slides.every(s=>s&&typeof s.body==='string'&&typeof s.label==='string'));
}
function readBlob(blob) {
  return new Promise((resolve,reject)=>{
    const fileReader=new FileReader();
    fileReader.onload=()=>resolve(fileReader.result);
    fileReader.onerror=()=>reject(fileReader.error);
    fileReader.readAsDataURL(blob);
  });
}
async function exportWorkspace() {
  await loadImportedSongs();
  const snapshot=structuredClone(model);
  const mediaFiles=[];
  for(const item of snapshot.media) {
    const blob=await storage('get',item.id);
    if(!blob) throw new Error('Missing media file: '+item.title);
    mediaFiles.push({...item,content:await readBlob(blob)});
  }
  const bibleFiles=[];
  for(const [code,name] of Object.entries(snapshot.editions||{})) {
    const content=await storage('get','bible:'+code);
    if(!content) throw new Error('Missing Bible edition: '+code);
    bibleFiles.push({code,name,content});
  }
  download('chancel-workspace.json',{version:2,name:snapshot.name,songs:snapshot.songs,importedSongs,cues:snapshot.cues,edition:snapshot.edition,mediaFiles,bibleFiles});
  toast('Workspace backup downloaded');
}
async function restoreWorkspace(data) {
  if(data?.version!==2||typeof data.name!=='string'||!validCues(data.cues)||!validCues(data.songs,'song')||(data.importedSongs!==undefined&&!validCues(data.importedSongs,'song'))||!Array.isArray(data.mediaFiles)||!Array.isArray(data.bibleFiles)) throw new Error('Choose a Chancel workspace backup.');
  const mediaFiles=new Map();
  for(const item of data.mediaFiles) {
    if(typeof item?.id!=='string'||typeof item.title!=='string'||typeof item.content!=='string'||!/^data:(image\/(jpeg|png|webp)|video\/(mp4|webm));base64,/.test(item.content)) throw new Error('The backup contains an invalid media file.');
    const blob=await fetch(item.content).then(response=>response.blob());
    mediaFiles.set(item.id,{id:uid(),title:item.title,type:blob.type.split('/')[0],blob});
  }
  const restoredEditions={};
  const bibleFiles=[];
  for(const item of data.bibleFiles) {
    if(typeof item?.code!=='string'||!/^[A-Z0-9_-]{1,12}$/.test(item.code)||item.code in editions||typeof item.name!=='string'||typeof item.content!=='string') throw new Error('The backup contains an invalid Bible edition.');
    parseVpl(item.content);
    restoredEditions[item.code]=item.name;
    bibleFiles.push(item);
  }
  for(const cue of data.cues) {
    cue.id=uid();
    for(const slide of cue.slides) {
      if(slide.background) {
        const backdrop=mediaFiles.get(slide.background.id);
        if(!backdrop) throw new Error('The backup is missing a background for '+cue.title+'.');
        slide.background={id:backdrop.id,type:backdrop.type};
      }
      if(slide.mediaId) {
        const media=mediaFiles.get(slide.mediaId);
        if(!media) throw new Error('The backup is missing media for '+cue.title+'.');
        slide.mediaId=media.id;slide.mediaType=media.type;
      }
    }
  }
  if(!window.confirm('Replace the current workspace with this backup?')) return;
  const handle=await database();
  await new Promise((resolve,reject)=>{
    const transaction=handle.transaction('content','readwrite');
    transaction.oncomplete=resolve;
    transaction.onabort=()=>reject(transaction.error||new Error('The workspace could not be restored.'));
    const store=transaction.objectStore('content');
    for(const media of mediaFiles.values()) store.put(media.blob,media.id);
    for(const bible of bibleFiles) store.put(bible.content,'bible:'+bible.code);
    store.put(data.importedSongs||[],'song-archive');
  });
  Object.assign(model,{name:data.name,cues:data.cues,songs:data.songs,media:[...mediaFiles.values()].map(({blob,...item})=>item),editions:restoredEditions,edition:Object.hasOwn(editions,data.edition)||Object.hasOwn(restoredEditions,data.edition)?data.edition:'KJV'});
  importedSongs=data.importedSongs||[];importedSongLoad=Promise.resolve();
  cache.clear();save();selectCue(model.cues[0]?.id);toast('Workspace backup imported');
}
function applyBackground(kind,key,all=false) {
  const cue=current();
  if(!cue||cue.type==='media') return;
  const media=kind==='media'?model.media.find(item=>item.id===key):null;
  if(!media&&!(kind==='theme'&&Object.hasOwn(themes,key))) return;
  for(const slide of all?cue.slides:[preview()]) {
    if(media) slide.background={id:media.id,type:media.type};
    else {delete slide.background;slide.theme=key;}
  }
  save();navigate('service');
}
function handleClick(event) {
  const target=event.target.closest('[data-action]');
  if(!target) {
    if(event.target.classList.contains('overlay')) setModal('');
    return;
  }
  event.preventDefault();
  const [action,key]=target.dataset.action.split(':');
  const number=Number(key);
  switch(action) {
    case 'nav': navigate(key); break;
    case 'modal': if(key!=='edit'||current()) setModal(key); break;
    case 'close': setModal(''); break;
    case 'cue': selectCue(model.cues[number].id); break;
    case 'slide': if(index===number&&event.detail===2) take(); else if(index!==number) {index=number;render();} break;
    case 'grid': list=false;render();break;
    case 'list': list=true;render();break;
    case 'previous': step(-1);break;
    case 'next': step(1);break;
    case 'live': take();break;
    case 'black': bus.black=!bus.black;publish();break;
    case 'clear': bus.slide=null;bus.next=null;bus.black=false;liveKey='';modal='';publish();break;
    case 'output': openOutput(key);break;
    case 'close-output': closeOutput(key);break;
    case 'detect-screens': detectScreens();break;
    case 'theme': if(preview()&&current()?.type!=='media') applyBackground('theme',key); else toast('Select a scripture, song, or presentation slide first.');break;
    case 'media-background': if(model.media[number]) applyBackground('media',model.media[number].id);break;
    case 'preview-verse':
      if(bibleRows[number]) {scratchCue=verseCue([bibleRows[number]]);selectCue(scratchCue.id);}
      break;
    case 'queue-verse': if(bibleRows[number]) queue(verseCue([bibleRows[number]]));break;
    case 'queue-verses': if(bibleRows.length) queue(verseCue(bibleRows));break;
    case 'queue-song': queue(allSongs().find(song=>song.id===key));break;
    case 'more-songs': songLimit+=35;root.querySelector('#song-results').innerHTML=songResults();break;
    case 'edit-song': editor=structuredClone(allSongs().find(song=>song.id===key));modal='song';render();break;
    case 'queue-media': {
      const m=model.media[number];
      if(m) queue({title:m.title,type:'media',slides:[{label:m.title,body:'',theme:'midnight',mediaId:m.id,mediaType:m.type}]});
      break;
    }
    case 'import-media': chooseFile('image/jpeg,image/png,image/webp,video/mp4,video/webm',true,async files=>{
      for(const file of files) {
        if(!/^(image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(file.type)) throw new Error('Choose a supported image or video.');
        const id=uid();
        await storage('put',id,file);
        model.media.push({id,title:file.name,type:file.type.split('/')[0]});
        save();
      }
      toast('Media added to library');
    });break;
    case 'import-song': chooseFile('.txt,.xml,.json,.usr',true,async files=>{
      const imported=[];
      for(const file of files) {
        const text=await file.text();
        const title=file.name.replace(/\.(txt|xml|json|usr)$/i,'');
        if(/\.xml$/i.test(file.name)) imported.push(parseOpenLyrics(text,title));
        else if(/\.json$/i.test(file.name)) imported.push(...parseSongArchive(text));
        else if(/\.usr$/i.test(file.name)) imported.push(parseSongSelect(text,title));
        else {
          const slides=parseSlides(text,'song');
          if(!slides.length) throw new Error('The lyrics file is empty: '+file.name);
          imported.push({id:uid(),title,author:'',type:'song',slides});
        }
      }
      if(imported.length) await saveSongArchive(imported);
    });break;
    case 'move-up':
    case 'move-down': {
      const from=model.cues.indexOf(current()),to=from+(action==='move-up'?-1:1);
      if(from>=0&&to>=0&&to<model.cues.length) {
        [model.cues[from],model.cues[to]]=[model.cues[to],model.cues[from]];
        save();
      }
      setModal('');break;
    }
    case 'remove': {
      const position=model.cues.indexOf(current());
      if(position>=0) {
        model.cues.splice(position,1);
        active=model.cues[Math.min(position,model.cues.length-1)]?.id;
        index=0;save();
      }
      setModal('');break;
    }
    case 'pause-timer':
      if(bus.timer?.end) bus.timer={left:Math.max(0,bus.timer.end-Date.now())};
      else if(bus.timer?.left) bus.timer={end:Date.now()+bus.timer.left};
      publish();break;
    case 'reset-timer': bus.timer=null;publish();break;
    case 'listen-toggle': toggleListening();break;
    case 'assist-mode':
      listenKind=key;detectionJob++;detections=[];detectionStatus='';detectionRunning=false;
      if(key==='song') loadHymns(); else followId='';
      render();break;
    case 'follow-toggle':
      followId=followId===current()?.id?'':current()?.id||'';
      render();break;
    case 'detection': openDetection(detections[number]);break;
    case 'export': exportWorkspace().catch(error=>toast(error.message));break;
    case 'import-show': chooseFile('.json',false,async ([file])=>{
      if(!file) return;
      await restoreWorkspace(JSON.parse(await file.text()));
    });break;
  }
}
async function handleSubmit(event) {
  event.preventDefault();
  const form=event.target;
  const values=new FormData(form);
  const value=key=>String(values.get(key)||'').trim();
  try {
    switch(form.dataset.form) {
      case 'bible': bibleQuery=value('search');model.edition=value('edition');save();await searchBible();break;
      case 'rename': if(value('name')) {model.name=value('name');save();setModal('');}break;
      case 'background': {const [kind,key]=value('background').split(':');applyBackground(kind,key,values.has('all'));break;}
      case 'message': bus.message=value('message');modal='';publish();break;
      case 'timer': bus.timer={end:Date.now()+Number(value('minutes'))*60000};modal='';publish();break;
      case 'detect': await detect(value('transcript'));break;
      case 'edition': {
        const code=value('code').toUpperCase();
        if(!/^[A-Z0-9_-]{1,12}$/.test(code)) throw new Error('Enter an edition code of up to 12 letters, digits, hyphens, or underscores.');
        if(code in editions||Object.hasOwn(model.editions||{},code)) throw new Error('This edition code is already in use.');
        const files=values.getAll('file').filter(file=>file.size);
        if(!files.length) throw new Error('Choose a Bible edition file.');
        const raw=importBibleFiles(await Promise.all(files.map(async file=>({name:file.name,text:await file.text()}))));
        await storage('put','bible:'+code,raw);
        model.editions={...model.editions,[code]:value('name')};model.edition=code;
        save();navigate('bible');break;
      }
      case 'editor': {
        const type=modal==='song'?'song':modal==='edit'?current().type:'slides';
        const target=modal==='song'?editor:modal==='edit'?current():null;
        const slides=type==='media'?target.slides:parseSlides(value('slides'),type,target?.slides);
        if(!value('title')||!slides.length) throw new Error('Enter a title and at least one slide.');
        const updated={title:value('title'),slides};
        if(modal==='song') {
          const song={...target,id:target?.id||uid(),type,author:value('author'),...updated};
          const existing=model.songs.findIndex(item=>item.id===song.id);
          if(existing>=0) model.songs[existing]=song;
          else model.songs.push(song);
        } else if(target) Object.assign(target,updated);
        else {queue({type,...updated});return;}
        index=Math.min(index, (current()?.slides.length||1)-1);
        save();setModal('');toast('Changes saved');break;
      }
    }
  } catch(error) {toast(error.message);}
}
function handleInput(event) {
  if(event.target.id==='song-query') {
    songQuery=event.target.value;songLimit=35;
    root.querySelector('#song-results').innerHTML=songResults();
  }
}
function handleChange(event) {
  const slide=preview();
  if(event.target.id==='edition-preset') {
    const selected=event.target.selectedOptions[0];
    event.target.form.elements.code.value=selected.value;
    event.target.form.elements.name.value=selected.value?selected.label.replace(/ \(.*\)$/,''):'';
  }
  if(event.target.name==='edition'&&nav==='bible') {
    model.edition=event.target.value;
    bibleQuery=event.target.form.elements.search.value;
    save();searchBible();
  }
  if(slide&&event.target.id==='theme-select') {delete slide.background;slide.theme=event.target.value;save();render();}
  if(slide&&event.target.id==='scale-select') {slide.scale=Number(event.target.value);save();render();}
}
function handleKeys(event) {
  if(event.key==='Escape'&&modal) {setModal('');return;}
  if(modal||event.target.matches('input,textarea,select')||(event.key===' '&&event.target.matches('button,a'))||event.ctrlKey||event.metaKey||event.altKey) return;
  switch(event.key) {
    case ' ':event.preventDefault();take();break;
    case 'ArrowLeft':event.preventDefault();step(-1);break;
    case 'ArrowRight':event.preventDefault();step(1);break;
    case 'b':case 'B':bus.black=!bus.black;publish();break;
    case '/':event.preventDefault();navigate('bible');document.querySelector('[name=search]')?.focus();break;
  }
}
function detectionMarkup() {
  return (detectionStatus?`<p class="helper">${esc(detectionStatus)}</p>`:'')+
    (detections.length?detections.map((entry,i)=>button('detection:'+i,esc(entry.label),entry.kind==='song'?'music':'book','control')).join(''):'');
}
function refreshDetections() {
  const listNode=document.querySelector('#detections');
  if(listNode) listNode.innerHTML=detectionMarkup();
}
function openDetection(entry) {
  if(!entry) return;
  if(entry.kind==='scripture') {
    bibleQuery=entry.reference;
    navigate('bible');
    return;
  }
  const existing=model.cues.find(cue=>cue.type==='song'&&cue.title===entry.song.title&&cue.slides[entry.index]?.body===entry.song.slides[entry.index]?.body);
  const cue=existing||{...structuredClone(entry.song),id:uid()};
  if(!existing) scratchCue=cue;
  active=cue.id;index=entry.index;nav='service';modal='';
  render();
}
async function detect(text, fromMic=false) {
  const clean=text.trim().slice(-580);
  if(!clean) return;
  if(listenKind==='song') {
    await loadHymns();
    if(listenKind!=='song') return;
    const live=current();
    const armed=fromMic&&live?.id===followId&&liveKey===followId+':'+index&&!bus.black;
    const pool=armed?[live]:allSongs();
    const candidates=lyricMatches(clean,pool);
    detections=candidates.map(match=>{
      const song=pool.find(item=>item.id===match.songId);
      return {kind:'song',song,index:match.index,label:`${song.title} · ${song.slides[match.index].label}`};
    });
    const [best,second]=candidates;
    if(armed&&best?.strength>=5&&best.score-(second?.score||0)>=.19&&best.index===index+1&&Date.now()-lastFollow>1600) {
      lastFollow=Date.now();
      index=best.index;
      take();
    }
    detectionStatus=detections.length?'Matching lyric sections':'No matching lyric phrase. Try a longer excerpt.';
    refreshDetections();return;
  }
  const exact=references(clean);
  if(fromMic&&!exact.length&&detectionRunning) return;
  const run=++detectionJob;
  if(exact.length) {
    detectionRunning=false;
    detections=[...new Set(exact.map(({book,chapter,start,end})=>`${books[book]} ${chapter}:${start}${start!==end?'-'+end:''}`))].map(reference=>({kind:'scripture',reference,label:reference}));
    detectionStatus='Explicit references';
    refreshDetections();return;
  }
  if(clean.split(/\s+/).length<4) {
    detectionStatus='Enter a reference or a phrase of at least four words.';
    refreshDetections();return;
  }
  detectionRunning=true;
  if(!fromMic) detections=[];
  detectionStatus='Searching scripture with the local AI model…';
  refreshDetections();
  try {
    const [rows,source]=await Promise.all([semanticMatches(clean),getBible('BSB')]);
    if(run!==detectionJob) return;
    detections=rows.map(({row})=>source[row]).filter(Boolean).map(({book,chapter,verse})=>{
      const reference=`${books[book]} ${chapter}:${verse}`;
      return {kind:'scripture',reference,label:reference};
    });
    detectionStatus=detections.length?'Similar passages · review before projection':'No close match found. Try a longer quote.';
  } catch(error) {
    if(run!==detectionJob) return;
    detectionStatus=error.message;
  } finally {
    if(run===detectionJob) {detectionRunning=false;refreshDetections();}
  }
}
let nativeSpeechSubscribed=false, startingMicrophone=false;
async function toggleListening() {
  if(window.chancelSpeech) {
    if(listening) {await window.chancelSpeech.stop();return;}
    if(startingMicrophone) return;
    if(!nativeSpeechSubscribed) {
      nativeSpeechSubscribed=true;
      window.chancelSpeech.subscribe(data=>{
        if(data.state==='ready') {listening=true;startingMicrophone=false;render();}
        if(data.state==='stopped') {listening=false;startingMicrophone=false;render();}
        if(data.error) toast(data.error+' Use the transcript field if needed.');
        if(data.text) detect(data.text,true);
      });
    }
    startingMicrophone=true;
    try {
      if(!await window.chancelSpeech.start()) throw new Error('Windows microphone transcription is unavailable.');
    } catch(error) {
      startingMicrophone=false;
      toast(error.message);
    }
    return;
  }
  if(listening) {recognizer.stop();return;}
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech||!window.isSecureContext) {toast('Microphone transcription is unavailable here. Use the transcript field.');return;}
  recognizer=new Speech();
  recognizer.lang='en-US';
  recognizer.continuous=true;
  recognizer.onstart=()=>{listening=true;render();};
  recognizer.onend=()=>{listening=false;render();};
  recognizer.onerror=event=>toast('Microphone transcription: '+event.error+'. You can paste a transcript.');
  recognizer.onresult=event=>{
    const transcript=event.results[event.resultIndex]?.[0]?.transcript;
    if(transcript) detect(transcript,true);
  };
  try {recognizer.start();} catch(error) {toast(error.message);}
}
