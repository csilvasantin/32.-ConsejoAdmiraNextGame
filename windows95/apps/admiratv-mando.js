/* admira.tv · información y mando remoto a pantalla completa (Carlos, 2-ene-2027).
   Comparte la caché persistente de Win95: descarga una vez y reproduce desde el disco local. */
(function(root){
'use strict';
if(!root||!root.document) return;
var doc=root.document;
var T={
 es:{
  window:'admira.tv · Información y mando',close:'Cerrar información y mando',info:'Información del contenido',remote:'Mando remoto',
  playlist:'Lista de reproducción',position:'Contenido',duration:'Tiempo',noContent:'Sin contenido abierto',channel:'Canal de admira.tv',
  prev:'Anterior',play:'Reproducir',pause:'Pausa',next:'Siguiente',mute:'Silenciar',unmute:'Activar sonido',volume:'Volumen',
  exit:'Salir de pantalla completa',empty:'La lista de reproducción está vacía',thumb:'Miniatura del contenido',seek:'Posición de reproducción',
  artist:'Artista',desc:'Descripción',tags:'Etiquetas',image:'Imagen fija',direct:'En directo',
  descargada:'Descargado',descargando:'Descargándose',pendiente:'Pendiente',download:'Descarga',piece:'Contenido',local:'Archivo local',
  saved:'en local',offline:'Descargas en pausa: sin conexión',metered:'Descargas en pausa: conexión de datos limitada',battery:'Descargas en pausa: batería baja',storage:'Descargas en pausa: espacio insuficiente',
  channelHint:'El canal integrado se controla desde admira.tv.',sync:'Cualquier selección desde aquí reproduce en este dispositivo.'
 },
 en:{
  window:'admira.tv · Information and remote control',close:'Close information and remote control',info:'Content information',remote:'Remote control',
  playlist:'Playlist',position:'Item',duration:'Time',noContent:'No content open',channel:'admira.tv channel',
  prev:'Previous',play:'Play',pause:'Pause',next:'Next',mute:'Mute',unmute:'Unmute',volume:'Volume',
  exit:'Exit fullscreen',empty:'The playlist is empty',thumb:'Content thumbnail',seek:'Playback position',
  artist:'Artist',desc:'Description',tags:'Tags',image:'Still image',direct:'Live',
  descargada:'Downloaded',descargando:'Downloading',pendiente:'Pending',download:'Download',piece:'Item',local:'Local file',
  saved:'saved locally',offline:'Downloads paused: offline',metered:'Downloads paused: metered connection',battery:'Downloads paused: low battery',storage:'Downloads paused: not enough storage',
  channelHint:'The embedded channel is controlled from admira.tv.',sync:'Selecting an item here plays it on this device.'
 }
};
function lang(){
 try{ if(root.AdmiraIdioma&&typeof root.AdmiraIdioma.lang==='function') return /^en/i.test(String(root.AdmiraIdioma.lang()))?'en':'es'; }catch(_){}
 return /^en/i.test(doc.documentElement.lang||'')?'en':'es';
}
function t(k){ var l=lang(); return T[l][k]!=null?T[l][k]:T.es[k]||k; }
function str(v){ return v==null?'':String(v); }
function el(tag,cls,text){ var e=doc.createElement(tag); if(cls)e.className=cls; if(text!=null)e.textContent=text; return e; }
function set(e,v){ v=str(v); if(e.textContent!==v)e.textContent=v; }
function attr(e,k,v){ v=str(v); if(e.getAttribute(k)!==v)e.setAttribute(k,v); }
function visible(e){ if(!e||!e.isConnected)return false; var s=root.getComputedStyle(e); return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)!==0; }
function blocked(){
 var ley=doc.getElementById('ssLey');
 return visible(ley)||!!doc.getElementById('admira-gate');
}
function time(n){
 n=Number(n); if(!isFinite(n)||n<0)return '--:--';
 n=Math.floor(n); var h=Math.floor(n/3600),m=Math.floor(n/60)%60,s=n%60;
 return (h?h+':'+String(m).padStart(2,'0'):String(m).padStart(2,'0'))+':'+String(s).padStart(2,'0');
}

/* ---- pseudostreaming: misma caché admira-player-media-v1 ---- */
var states=new Map(), inflight=new Map(), queue=[], queueRunning=false, listeners=[];
function cache(){ return root.Win95MediaCache||null; }
function canon(u){
 u=str(u); if(!u)return '';
 if(/^(blob:|data:|file:)/i.test(u))return u;
 try{ var x=new URL(u,root.location.href); x.hash=''; return x.href; }catch(_){ return u; }
}
function changed(){
 if(view)render();
 listeners.forEach(function(f){ try{f();}catch(_){} });
}
function put(u,s){ u=canon(u); if(states.get(u)!==s){ states.set(u,s); changed(); } }
function status(u){
 u=canon(u); if(!u)return 'pendiente';
 if(/^(blob:|data:|file:)/i.test(u))return 'descargada';
 var c=cache();
 if(inflightDownloading.has(u)||(c&&typeof c.estaDescargando==='function'&&c.estaDescargando(u)))return 'descargando';
 return states.get(u)||'pendiente';
}
function kind(x){ return x&&/^(image|imagen)$/i.test(str(x.tipo||x.type))?'image':x&&str(x.tipo).toLowerCase()==='audio'?'audio':'video'; }
var scanning=false,lastScan=0;
function refresh(force){
 var c=cache(),n=Date.now();
 if(!c||scanning||(!force&&n-lastScan<1200))return Promise.resolve();
 scanning=true; lastScan=n;
 return Promise.resolve().then(function(){ return c.listarGuardadas(); }).then(function(list){
   if(!Array.isArray(list))return;
   var saved=new Set(list.map(canon)), diff=false;
   states.forEach(function(s,u){ if(s==='descargada'&&!saved.has(u)){ states.delete(u); diff=true; } });
   saved.forEach(function(u){ if(states.get(u)!=='descargada'){ states.set(u,'descargada'); diff=true; } });
   if(diff)changed();
 }).catch(function(){}).finally(function(){ scanning=false; });
}
function obtainShared(u,tipo){
 u=canon(u);
 var c=cache();
 if(!c||!u||/^(blob:|data:|file:)/i.test(u))return Promise.resolve(u);
 if(inflight.has(u))return inflight.get(u);
 var known=states.get(u)==='descargada';
 var p=Promise.resolve().then(function(){
   return known?Promise.resolve(true):c.estaEnDisco(u);
 }).then(function(saved){
   if(!saved){
     inflightDownloading.add(u); changed();
   }
   return c.obtenerMedia(u,{tipo:tipo||'video',urlsActivas:activeUrls()});
 }).then(function(r){
   var blob=r&&r.esBlob?r.url:'';
   return Promise.resolve(blob?c.estaEnDisco(u):false).catch(function(){return false;}).then(function(saved){
     inflightDownloading.delete(u);
     states.set(u,saved?'descargada':'pendiente');
     return blob||u;
   });
 }).catch(function(){
   inflightDownloading.delete(u); states.set(u, 'pendiente'); return u;
 }).finally(function(){
   inflight.delete(u); inflightDownloading.delete(u); changed();
   root.setTimeout(function(){
     p.then(function(result){
       if(/^blob:/i.test(result)&&!sharedTaken.has(result)&&!owned.has(result))c.revocarBlob(result);
     });
   },1000);
 });
 inflight.set(u,p);
 return p;
}
var inflightDownloading=new Set();
var active=[];
function activeUrls(){ return active; }

/* Cada consumidor recibe su propia URL de objeto para poder liberarla sin afectar a otros. */
var owned=new Map();
function obtain(u,tipo){
 u=canon(u);
 foreground++;
 var c0=cache();
 if(c0&&typeof c0.fijarLimiteFondo==='function')c0.fijarLimiteFondo(u,null);
 return obtainNow(u,tipo).finally(function(){
   foreground--;
   if(foreground===0&&queue.length&&!queueRunning)runQueue();
 });
}
function obtainNow(u,tipo){
 var c=cache();
 if(!c||!u||/^(blob:|data:)/i.test(u))return Promise.resolve({url:u,local:/^blob:/i.test(u)});
 // Lectura directa del disco: no genera ninguna petición de red.
 return Promise.resolve().then(function(){return c.leerDeDisco(u);}).catch(function(){return '';}).then(function(local){
   if(local){ owned.set(local,(owned.get(local)||0)+1); states.set(u,'descargada'); return {url:local,local:true}; }
   return obtainShared(u,tipo).then(function(result){
     if(!/^blob:/i.test(result))return {url:result,local:false};
     return c.leerDeDisco(u).catch(function(){return '';}).then(function(copy){
       if(copy){ owned.set(copy,(owned.get(copy)||0)+1); return {url:copy,local:true}; }
       /* Sin espacio en disco: los consumidores que lleguen después usan la red; el primero conserva el blob. */
       if(!sharedTaken.has(result)){ sharedTaken.add(result); owned.set(result,1); return {url:result,local:true}; }
       return {url:u,local:false};
     });
   });
 });
}
var sharedTaken=new Set();
function release(u){
 if(!u||!owned.has(u))return;
 var n=(owned.get(u)||1)-1;
 if(n>0){owned.set(u,n);return;}
 owned.delete(u);
 var c=cache(); if(c)c.revocarBlob(u);
}
/* Descargar toda la lista: una descarga de fondo cada vez, empezando después del contenido actual. */
var MB=1024*1024, queueTimer=0, pauseReason='', queueGeneration=0, queueOwner='', battery=null, batteryRequested=false;
var foreground=0, failedPrefetch=new Map();
function nav(){return root.navigator||{};}
function connection(){var n=nav();return n.connection||n.mozConnection||n.webkitConnection||null;}
function conditions(){
 var n=nav(),c=connection();
 if(n.onLine===false)return 'offline';
 if(c&&(c.saveData===true||c.type==='cellular'||c.metered===true))return 'metered';
 if(battery&&!battery.charging&&typeof battery.level==='number'&&battery.level<=0.2)return 'battery';
 return '';
}
function setPause(p){
 if(pauseReason!==p){pauseReason=p;changed();}
}
function watchConditions(){
 if(batteryRequested)return;
 batteryRequested=true;
 function resume(){
   if(pauseReason&&pauseReason!=='storage')setPause('');
   if(!queueTimer||queue.length){root.clearTimeout(queueTimer);queueTimer=0;}
   runQueue();
 }
 var c=connection();
 try{if(c&&c.addEventListener)c.addEventListener('change',resume);}catch(_){}
 root.addEventListener('offline',function(){if(queue.length)setPause('offline');});
 root.addEventListener('online',function(){
   failedPrefetch.forEach(function(v,k){
     if(!queue.some(function(x){return canon(x.url)===k;})&&states.get(k)!=='descargada')queue.push(v);
     failedPrefetch.delete(k);
   });
   setPause('');
   root.clearTimeout(queueTimer);queueTimer=0;
   runQueue();
 });
 try{
   var n=nav();
   if(n.getBattery)Promise.resolve(n.getBattery()).then(function(b){
     battery=b;
     if(b&&b.addEventListener){b.addEventListener('levelchange',resume);b.addEventListener('chargingchange',resume);}
     if(queue.length)runQueue();
   }).catch(function(){});
 }catch(_){}
}
function scheduleQueue(ms){
 if(queueTimer||(!queue.length&&!failedPrefetch.size))return;
 queueTimer=root.setTimeout(function(){
   queueTimer=0;
   if(!queue.length&&failedPrefetch.size){
     failedPrefetch.forEach(function(v,k){if(states.get(k)!=='descargada')queue.push(v);});
     failedPrefetch.clear();
   }
   if(pauseReason==='storage')setPause('');
   runQueue();
 },ms||15000);
}
function estimatedSize(it){
 var n=Number(it&&(it.bytes||it.size||it.tamano||it.fileSize))||0;
 return n>0?n:0;
}
async function storageRoom(it){
 var n=nav(),size=estimatedSize(it),expected=size||(it&&kind(it)==='image'?1*MB:5*MB);
 var browserFree=Infinity;
 try{
   if(n.storage&&typeof n.storage.estimate==='function'){
     var e=await n.storage.estimate();
     if(e&&Number(e.quota)>0){
       var quota=Number(e.quota),usage=Number(e.usage)||0;
       var reserve=Math.max(Math.min(10*MB,quota*.1),Math.min(100*MB,quota*.1));
       browserFree=quota-usage-reserve;
     }
   }
 }catch(_){}
 var count=0,total=0;
 try{
   if(root.caches&&typeof root.caches.has==='function'&&await root.caches.has('admira-player-media-v1')){
     var st=await root.caches.open('admira-player-media-v1'),keys=await st.keys();
     count=keys.length;
     for(var i=0;i<keys.length;i++){
       var res=await st.match(keys[i]);
       total+=Number(res&&res.headers&&res.headers.get('x-admira-bytes'))||0;
     }
   }else{
     var c=cache(),list=c&&await c.listarGuardadas();
     count=Array.isArray(list)?list.length:0;
   }
 }catch(_){}
 /* Dejar sitio para miniaturas y no llenar el almacenamiento del reproductor. */
 var cacheFree=600*MB-total;
 var free=Math.min(browserFree,cacheFree);
 return {ok:count<118&&free>=expected,free:free};
}
function prefetch(items,index,owner){
 var c=cache(); if(!c||!Array.isArray(items)||!items.length)return;
 watchConditions();
 active=items.map(function(x){return canon(x&&x.url);}).filter(Boolean);
 var sameOwner=!owner||owner===queueOwner;
 var previousFailed=sameOwner?failedPrefetch:new Map();
 queue=[];failedPrefetch=new Map();queueOwner=owner||'';
 if(pauseReason==='storage')setPause('');
 var start=Number(index);
 if(!isFinite(start)||start<0||start>=items.length)start=items.length-1;
 var seen=new Set();
 var current=items[Number(index)];
 var currentUrl=index>=0&&current?canon(current.url):'';
 if(currentUrl)seen.add(currentUrl);
 for(var k=1;k<=items.length;k++){
   var it=items[(start+k)%items.length];
   if(!it||!it.url)continue;
   var u=canon(it.url);
   if(seen.has(u))continue;
   seen.add(u);
   if(/^(html|url|interactive)$/i.test(str(it.tipo))||/^(blob:|data:|file:)/i.test(u))continue;
   var entry={url:it.url,tipo:kind(it),bytes:estimatedSize(it)};
   var failed=previousFailed.get(u);
   if(failed&&Date.now()-(failed.at||0)<60000){failedPrefetch.set(u,failed);continue;}
   queue.push(entry);
 }
 /* Si el actual no pudo guardarse, intentarlo también para completar la lista. */
 if(currentUrl&&current&&!/^(html|url|interactive)$/i.test(str(current.tipo))&&!/^(blob:|data:|file:)/i.test(currentUrl)&&!inflight.has(currentUrl)&&states.get(currentUrl)!=='descargada')
   queue.push({url:current.url,tipo:kind(current),bytes:estimatedSize(current)});
 runQueue();
}
function runQueue(){
 if(queueRunning)return;
 var c=cache(); if(!c)return;
 if(!queue.length){if(failedPrefetch.size)scheduleQueue(60000);return;}
 queueRunning=true;
 var it=queue.shift(),u=canon(it.url),gen=queueGeneration;
 Promise.resolve(c.estaEnDisco(u)).then(async function(saved){
   if(saved){put(u,'descargada');return null;}
   if(gen!==queueGeneration)return null;
   var reason=conditions();
   if(foreground>0)reason='foreground';
   if(reason){
     queue.unshift(it);
     if(reason!=='foreground'){setPause(reason);scheduleQueue(15000);}
     return 'pause';
   }
   var room=await storageRoom(it);
   if(gen!==queueGeneration)return null;
   reason=conditions();
   if(foreground>0)reason='foreground';
   if(reason){
     queue.unshift(it);
     if(reason!=='foreground'){setPause(reason);scheduleQueue(15000);}
     return 'pause';
   }
   if(!room.ok){
     queue.unshift(it);setPause('storage');scheduleQueue(30000);return 'pause';
   }
   if(c&&typeof c.fijarLimiteFondo==='function')c.fijarLimiteFondo(u,room.free);
   return obtainShared(u,it.tipo).then(async function(result){
     var stored=false;
     try{stored=await c.estaEnDisco(u);}catch(_){}
     if(/^blob:/i.test(result)&&!owned.has(result)){sharedTaken.add(result);c.revocarBlob(result);}
     if(stored){put(u,'descargada');setPause('');return null;}
     if(gen!==queueGeneration)return null;
     if(conditions()==='offline'){
       queue.unshift(it);setPause('offline');scheduleQueue(15000);return 'pause';
     }
     var stoppedForSpace=c&&typeof c.fondoSinEspacio==='function'&&c.fondoSinEspacio(u);
     if(stoppedForSpace||(/^blob:/i.test(result)&&!stored)){
       queue.unshift(it);setPause('storage');scheduleQueue(30000);return 'pause';
     }
     it.at=Date.now();failedPrefetch.set(u,it);
     return null;
   }).finally(function(){
     if(c&&typeof c.fijarLimiteFondo==='function')c.fijarLimiteFondo(u,null);
   });
 }).catch(function(){
   if(gen===queueGeneration){
     if(conditions()==='offline'){queue.unshift(it);setPause('offline');scheduleQueue(15000);return 'pause';}
     it.at=Date.now();failedPrefetch.set(u,it);
   }
   return null;
 }).then(function(result){
   queueRunning=false;
   if(result!=='pause')runQueue();
   else if(!conditions()&&foreground===0&&pauseReason!=='storage')runQueue();
 });
}
function stopPrefetch(owner){
 if(owner&&queueOwner&&owner!==queueOwner)return;
 queueGeneration++;queue=[];failedPrefetch.clear();queueOwner='';
 root.clearTimeout(queueTimer);queueTimer=0;setPause('');
}
/* ---- interfaz ---- */
var adapters=[], view=null, timer=0, poll=0, lastTap=null, start=null, ignoreDbl=0, suppressUntil=0, holding=false;
function targetEl(e){ var x=e&&e.target; if(x&&x.nodeType===3)x=x.parentElement; return x&&x.nodeType===1?x:null; }
function adapterFor(x){
 if(!x||blocked())return null;
 for(var i=adapters.length-1;i>=0;i--){
   var a=adapters[i];
   try{ if(a.active()){ var hs=a.surfaces?a.surfaces():[a.host()]; for(var j=0;j<hs.length;j++)if(hs[j]&&hs[j].contains(x))return a; } }catch(_){}
 }
 return null;
}
function register(a){ if(adapters.indexOf(a)<0)adapters.push(a); return a; }
function button(cls,action,fn){
 var b=el('button',cls); b.type='button'; if(action)b.setAttribute('data-action',action);
 if(fn)b.addEventListener('click',function(e){ e.stopPropagation(); if(b.disabled)return; fn(e); bump(); render(); refresh(false); });
 if(fn){
   /* Algunos navegadores omiten el clic de compatibilidad justo después de un doble toque. */
   var touch=null;
   b.addEventListener('touchstart',function(e){
     var q=e.touches.length===1?e.touches[0]:null;
     touch=q?{x:q.clientX,y:q.clientY,t:Date.now()}:null;
   },{passive:true});
   b.addEventListener('touchcancel',function(){touch=null;},{passive:true});
   b.addEventListener('touchend',function(e){
     var q=e.changedTouches&&e.changedTouches[0],st=touch;touch=null;
     if(!q||!st||b.disabled||!b.isConnected)return;
     if(Math.hypot(q.clientX-st.x,q.clientY-st.y)>12||Date.now()-st.t>1000)return;
     if(!e.cancelable)return;
     e.preventDefault();
     b.click();
   },{passive:false});
 }
 return b;
}
function label(b,icon,key){
 var text=t(key); attr(b,'aria-label',text); attr(b,'title',text);
 var sig=icon+'|'+text;
 if(b._sig!==sig){
   b._sig=sig; b.textContent='';
   if(icon){var i=el('span','atv-icon',icon);i.setAttribute('aria-hidden','true');b.appendChild(i);}
   b.appendChild(el('span','atv-btn-text',text));
 }
}
function dot(s,withText){
 var d=el('span',withText?'atv-download atv-download-text':'atv-download');
 d.appendChild(el('span','atv-dot'));
 if(withText)d.appendChild(el('span','atv-download-label'));
 paintDot(d,s); return d;
}
function paintDot(d,s){
 var text=t(s)||t('pendiente');
 attr(d,'data-download',s); attr(d,'title',text); attr(d,'aria-label',t('download')+': '+text); attr(d,'role','img');
 var l=d.querySelector('.atv-download-label');
 if(l){set(l,text); d.removeAttribute('role'); d.removeAttribute('aria-label');}
}
function thumbSafe(u){
 u=str(u); if(!u)return '';
 if(/^blob:/i.test(u)||/^data:image\//i.test(u))return u;
 try{var x=new URL(u,root.location.href);return x.protocol==='https:'||x.origin===root.location.origin?x.href:'';}catch(_){return '';}
}
var thumbGeneration=0, thumbOwned='';
function frame(media){
 try{
   if(!media)return '';
   var w=media.videoWidth||media.naturalWidth||0,h=media.videoHeight||media.naturalHeight||0;
   if(!w||!h)return '';
   if(media.tagName==='VIDEO'&&media.readyState<2)return '';
   var c=doc.createElement('canvas'); c.width=160;c.height=Math.max(1,Math.round(160*h/w));
   c.getContext('2d').drawImage(media,0,0,c.width,c.height);
   return c.toDataURL('image/jpeg',.75);
 }catch(_){return '';}
}
function setThumb(src){
 if(!view)return;
 view.thumb.style.backgroundImage=src?'url("'+src.replace(/"/g,'%22')+'")':'';
 view.thumb.classList.toggle('atv-has-image',!!src);
}
function clearThumb(){ thumbGeneration++; if(thumbOwned){release(thumbOwned);thumbOwned='';} }
function loadThumb(s){
 clearThumb(); var gen=thumbGeneration; setThumb('');
 var captured=frame(s.media);
 if(captured){setThumb(captured);view.thumbReady=true;return;}
 view.thumbReady=false;
 var u=thumbSafe(s.thumbnail);
 if(!u)return;
 var c=cache();
 if(!c||/^(blob:|data:)/i.test(u)){setThumb(u);view.thumbReady=true;return;}
 obtain(u,'image').then(function(r){
   if(!view||gen!==thumbGeneration){if(r.local)release(r.url);return;}
   if(r.local&&owned.has(r.url))thumbOwned=r.url;
   setThumb(r.url);view.thumbReady=true;
 }).catch(function(){});
}
function meta(p){
 return p||{};
}
function tagsOf(p){
 var out=[];
 function add(v){
   if(v==null)return;
   if(Array.isArray(v)){v.forEach(add);return;}
   if(typeof v!=='string')return;
   v=v.trim(); if(!v)return;
   if(v.charAt(0)==='#'){if(out.indexOf(v)<0)out.push(v);return;}
   if(v.charAt(0)!=='#')v='#'+v;
   if(out.indexOf(v)<0)out.push(v);
 }
 if(p){add(p.tag);add(p.tags);add(p.hashtags);add(p.etiquetas);}
 return out;
}
function build(){
 var back=el('div'); back.id='admiraTvMando';
 back.setAttribute('data-no-traducir',''); back.setAttribute('translate','no');
 var panel=el('div','atv-panel'); panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','true'); panel.tabIndex=-1;
 var head=el('div','atv-head'), heading=el('span','atv-heading');
 var close=button('atv-close','close',function(){hide();}); close.textContent='×';
 head.appendChild(heading);head.appendChild(close);panel.appendChild(head);
 var body=el('div','atv-body'),left=el('div','atv-left'),right=el('div','atv-right');
 var info=el('div','atv-info'),thumb=el('div','atv-thumb'),details=el('div','atv-details');
 thumb.setAttribute('role','img');
 var title=el('div','atv-title'),artist=el('div','atv-artist'),desc=el('div','atv-desc'),pl=el('div','atv-pl'),pos=el('div','atv-pos'),tags=el('div','atv-tags');
 var dl=dot('pendiente',true);dl.classList.add('atv-current-download');
 var plrow=el('div','atv-plrow');plrow.appendChild(pl);plrow.appendChild(pos);
 var infoSaved=el('div','atv-info-saved');
 [title,artist,desc,plrow,tags,dl,infoSaved].forEach(function(x){details.appendChild(x);});
 info.appendChild(thumb);info.appendChild(details);left.appendChild(info);
 var progress=el('div','atv-progress'),seek=el('input','atv-seek'),clock=el('span','atv-time');
 seek.type='range';seek.min='0';seek.max='1000';seek.step='1';seek.value='0';
 seek.addEventListener('input',function(){if(view&&view.a.seek){view.a.seek(Number(seek.value)/1000);bump();} });
 progress.appendChild(seek);progress.appendChild(clock);left.appendChild(progress);
 var remoteTitle=el('div','atv-section'),controls=el('div','atv-controls');
 function act(name){return function(){if(view&&typeof view.a[name]==='function'){view.a[name]();}};}
 var prev=button('atv-btn','prev',act('prev')),play=button('atv-btn atv-play','play',act('play')),next=button('atv-btn','next',act('next'));
 controls.appendChild(prev);controls.appendChild(play);controls.appendChild(next);
 var audio=el('div','atv-audio'),mute=button('atv-btn atv-mute','mute',act('mute')),vol=el('input','atv-volume'),volText=el('span','atv-voltext');
 vol.type='range';vol.min='0';vol.max='100';vol.step='1';vol.value='80';
 vol.addEventListener('input',function(){if(view&&view.a.volume){view.a.volume(Number(vol.value));bump();render();}});
 audio.appendChild(mute);audio.appendChild(vol);audio.appendChild(volText);
 var note=el('div','atv-note');
 left.appendChild(remoteTitle);left.appendChild(controls);left.appendChild(audio);left.appendChild(note);
 var listHead=el('div','atv-listhead'),listTitle=el('span','atv-listtitle'),listCount=el('span','atv-listcount');
 listHead.appendChild(listTitle);listHead.appendChild(listCount);
 var list=el('ol','atv-list');list.setAttribute('role','list');
 var legend=el('div','atv-legend'),leg={};
 ['descargada','descargando','pendiente'].forEach(function(s){leg[s]=dot(s,true);legend.appendChild(leg[s]);});
 var listSaved=el('div','atv-list-saved');listSaved.setAttribute('role','status');
 right.appendChild(listHead);right.appendChild(listSaved);right.appendChild(list);right.appendChild(legend);
 body.appendChild(left);body.appendChild(right);panel.appendChild(body);
 var foot=el('div','atv-foot'),exit=button('atv-btn atv-exit','exit',function(){var a=view&&view.a;hide();if(a)a.exit();});
 foot.appendChild(exit);panel.appendChild(foot);back.appendChild(panel);
 var downOutside=false;
 back.addEventListener('pointerdown',function(e){downOutside=e.target===back;});
 back.addEventListener('click',function(e){
   e.stopPropagation();
   if(e.target===back&&downOutside){suppressUntil=Date.now()+450;lastTap=null;hide();}
   downOutside=false;
 });
 ['pointerdown','mousedown','pointerup','mouseup','touchstart','touchend','wheel','contextmenu','dragstart','drop','dragover'].forEach(function(type){
   back.addEventListener(type,function(){}, {passive:true});
 });
 /* Los eventos del mando no llegan al reproductor ni al escritorio que hay debajo. */
 ['pointerdown','mousedown','pointerup','mouseup','touchstart','touchend','dblclick','wheel','contextmenu','click'].forEach(function(type){
   back.addEventListener(type,function(e){
     e.stopPropagation();
     if(type==='dblclick')e.preventDefault();
   });
 });
 ['pointerdown','pointermove','pointerup','keydown','input','wheel','touchmove','scroll'].forEach(function(type){
   back.addEventListener(type,function(e){
     if(type==='pointerdown')holding=true;
     if(type==='pointerup')holding=false;
     bump();
   },{capture:true,passive:true});
 });
 return {back:back,panel:panel,heading:heading,close:close,info:info,thumb:thumb,title:title,artist:artist,desc:desc,pl:pl,pos:pos,tags:tags,dl:dl,
   seek:seek,clock:clock,remoteTitle:remoteTitle,prev:prev,play:play,next:next,mute:mute,vol:vol,volText:volText,note:note,
   infoSaved:infoSaved,listSaved:listSaved,listTitle:listTitle,listCount:listCount,list:list,leg:leg,exit:exit,signature:null,itemKey:null};
}
function snapshot(){ try{return view&&view.a.state();}catch(e){return null;} }
function render(){
 if(!view)return;
 var v=view,a=v.a;
 if(!a.active()||blocked()){hide();return;}
 var h=a.host(); if(!h){hide();return;}
 if(v.back.parentNode!==h)h.appendChild(v.back);
 var s=snapshot(); if(!s)return;
 var l=lang(),items=s.items||[],idx=typeof s.index==='number'?s.index:-1,p=meta(s.current);
 attr(v.back,'lang',l);
 set(v.heading,t('window'));attr(v.panel,'aria-label',t('window'));
 attr(v.close,'aria-label',t('close'));attr(v.close,'title',t('close'));
 var rawTitle=str(p.titulo||p.title||p.name);
 var artist=str(p.artista||p.artist),title=rawTitle;
 if(!artist&&rawTitle){
   var m=/^(.{1,80}?)\s+-\s+(.+)$/.exec(rawTitle);
   if(m){artist=m[1];title=m[2];}
 }
 if(!title)title=s.channel?t('channel'):t('noContent');
 set(v.title,title);
 set(v.artist,artist?t('artist')+': '+artist:'');v.artist.hidden=!artist;
 var description=str(p.descripcion||p.description||p.descripcion_es||'');
 set(v.desc,description);v.desc.hidden=!description;
 set(v.pl,t('playlist')+': '+str(s.playlist||'admira.tv'));
 set(v.pos,idx>=0&&items.length?(idx+1)+'/'+items.length:str(s.position||'0/'+items.length));
 var tags=s.tags||tagsOf(p),ts=JSON.stringify(tags);
 if(v._tags!==ts){v._tags=ts;v.tags.textContent='';tags.forEach(function(x){v.tags.appendChild(el('span','atv-tag',x));});}
 v.tags.hidden=!tags.length;attr(v.tags,'aria-label',t('tags'));
 var currentUrl=str(p.url||s.url);
 v.dl.hidden=!currentUrl; if(currentUrl)paintDot(v.dl,status(currentUrl));
 attr(v.thumb,'aria-label',t('thumb'));attr(v.thumb,'title',t('thumb'));
 var key=str(p.id||p.stockId||currentUrl)+'|'+idx+'|'+rawTitle;
 if(v.itemKey!==key){v.itemKey=key;loadThumb(s);}
 else if(!v.thumbReady){var fr=frame(s.media);if(fr){setThumb(fr);v.thumbReady=true;}}
 var d=Number(s.duration)||0,elapsed=Math.max(0,Number(s.elapsed)||0);
 if(s.image)set(v.clock,t('image'));
 else set(v.clock,time(elapsed)+' / '+(d>0?time(d):'--:--'));
 v.seek.disabled=!(d>0&&a.seek&&s.seekable!==false);
 attr(v.seek,'aria-label',t('seek'));attr(v.seek,'title',t('seek'));attr(v.seek,'aria-valuetext',time(elapsed)+' / '+time(d));
 if(!(holding&&doc.activeElement===v.seek))v.seek.value=String(d>0?Math.round(Math.min(1,elapsed/d)*1000):0);
 set(v.remoteTitle,t('remote'));
 label(v.prev,'⏮','prev');label(v.play,s.playing?'⏸':'▶',s.playing?'pause':'play');label(v.next,'⏭','next');
 label(v.mute,s.muted?'🔇':'🔊',s.muted?'unmute':'mute');
 v.prev.disabled=!items.length;v.next.disabled=!items.length;
 v.mute.disabled=s.audio===false;v.vol.disabled=s.audio===false;
 attr(v.mute,'aria-pressed',String(!!s.muted));
 var volume=Math.round((typeof s.volume==='number'?s.volume:1)*100);
 if(!(holding&&doc.activeElement===v.vol))v.vol.value=String(volume);
 attr(v.vol,'aria-label',t('volume'));attr(v.vol,'title',t('volume'));
 set(v.volText,volume+' %');
 var note=s.channel?t('channelHint'):s.sync?t('sync'):'';
 set(v.note,note);v.note.hidden=!note;
 set(v.listTitle,t('playlist'));set(v.listCount,String(items.length));attr(v.list,'aria-label',t('playlist'));
 var savedCount=0;
 items.forEach(function(x){if(x&&status(x.url)==='descargada')savedCount++;});
 var savedText=savedCount+'/'+items.length+' '+t('saved');
 set(v.infoSaved,savedText);
 var pauseText=pauseReason?(conditions()||pauseReason):'';
 if(pauseReason==='storage')pauseText='storage';
 if(active.length===0)pauseText='';
 set(v.listSaved,savedText+(pauseText&&savedCount<items.length?' · '+t(pauseText):''));
 attr(v.listSaved,'data-pause',pauseText);
 Object.keys(v.leg).forEach(function(k){paintDot(v.leg[k],k);});
 label(v.exit,'⛶','exit');
 var sig=l+'|'+items.map(function(x,i){return x?str(x.id||x.stockId||'')+':'+str(x.url)+':'+str(x.titulo||x.title||x.name):String(i);}).join('\n');
 var scrollCurrent=false;
 if(v.signature!==sig){
   var top=v.list.scrollTop;scrollCurrent=v.signature===null;v.signature=sig;
   v.list.textContent='';v.rows=[];
   if(!items.length)v.list.appendChild(el('li','atv-empty',t('empty')));
   items.forEach(function(x,i){
     x=x||{};
     var li=el('li'),b=button('atv-item',null,function(){if(view&&view.a.goto)view.a.goto(i);});
     b.setAttribute('data-index',String(i));
     var dwn=dot(status(x.url)),num=el('span','atv-num',String(i+1)+'.'),name=el('span','atv-name',str(x.titulo||x.title||x.name)||(t('piece')+' '+(i+1))),dur=el('span','atv-dur');
     b.appendChild(dwn);b.appendChild(num);b.appendChild(name);b.appendChild(dur);li.appendChild(b);v.list.appendChild(li);
     v.rows.push({b:b,d:dwn,dur:dur,name:name});
   });
   v.list.scrollTop=top;
 }
 (v.rows||[]).forEach(function(r,i){
   var x=items[i]||{},on=i===idx,st=status(x.url);
   r.b.classList.toggle('atv-selected',on);
   if(on)attr(r.b,'aria-current','true');else if(r.b.hasAttribute('aria-current'))r.b.removeAttribute('aria-current');
   paintDot(r.d,st);
   var duration=Number(x.duracion||x.duration)||0;
   if(on&&d>0&&!duration)duration=d;
   set(r.dur,duration>0?time(duration):kind(x)==='image'?'':'--:--');
   attr(r.b,'aria-label',(i+1)+'. '+r.name.textContent+' · '+t(st));
   attr(r.b,'title',r.name.textContent+' · '+t(st));
 });
 if(v.lastIndex!==idx){scrollCurrent=true;v.lastIndex=idx;}
 if(scrollCurrent&&v.rows&&v.rows[idx]){
   var row=v.rows[idx].b.parentNode;
   var rt=row.offsetTop, rb=rt+row.offsetHeight;
   /* offsetTop depende del contenedor posicionado; usar rectángulos relativos. */
   var lr=v.list.getBoundingClientRect(),rr=row.getBoundingClientRect();
   if(lr.height&&(rr.top<lr.top||rr.bottom>lr.bottom))v.list.scrollTop+=rr.top-lr.top-(lr.height-rr.height)/2;
 }
}
function bump(){
 root.clearTimeout(timer);
 if(!view)return;
 timer=root.setTimeout(function(){
   if(holding){bump();return;}
   hide();
 },5000);
}
function show(a){
 if(!a||!a.active()||blocked())return false;
 var h=a.host();if(!h)return false;
 if(view&&view.a!==a)hide();
 if(view){bump();render();return true;}
 var previous=doc.activeElement;
 view=build();view.a=a;view.previous=previous;
 h.appendChild(view.back);holding=false;
 render();
 if(!view)return false;
 try{view.panel.focus({preventScroll:true});}catch(_){}
 bump();
 poll=root.setInterval(function(){if(!view)return;render();refresh(false);},250);
 refresh(true);
 if(a.opened)try{a.opened();}catch(_){}
 return true;
}
function hide(){
 if(!view)return false;
 var v=view;view=null;
 root.clearTimeout(timer);root.clearInterval(poll);timer=poll=0;holding=false;
 clearThumb();v.back.remove();
 try{if(v.previous&&v.previous.isConnected&&typeof v.previous.focus==='function')v.previous.focus({preventScroll:true});}catch(_){}
 return true;
}
function interactive(x){return !!(x&&x.closest&&x.closest('button,input,select,textarea,a,.ss-tactil-salir'));}
function openFromGesture(a,e){
 if(e.cancelable)e.preventDefault();
 e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();
 show(a);
}
root.addEventListener('pointerdown',function(e){
 var x=targetEl(e);
 if(view)return;
 if(e.pointerType==='mouse'){start=null;return;}
 if(e.isPrimary===false){start=null;lastTap=null;return;}
 var a=adapterFor(x);
 start=a&&!interactive(x)?{a:a,x:e.clientX,y:e.clientY,t:Date.now(),id:e.pointerId}:null;
},true);
root.addEventListener('pointerup',function(e){
 holding=false;
 if(view){start=null;return;}
 var s=start;start=null;
 if(!s||e.pointerType==='mouse'||s.id!==e.pointerId)return;
 var n=Date.now();
 if(Math.hypot(e.clientX-s.x,e.clientY-s.y)>24||n-s.t>700){lastTap=null;return;}
 if(n<suppressUntil){lastTap=null;return;}
 if(lastTap&&lastTap.a===s.a&&n-lastTap.t<=450&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<=56){
   lastTap=null;ignoreDbl=n+800;
   openFromGesture(s.a,e);return;
 }
 lastTap={a:s.a,x:e.clientX,y:e.clientY,t:n};
},true);
root.addEventListener('pointercancel',function(){start=null;lastTap=null;holding=false;},true);
root.addEventListener('touchend',function(e){
 if(Date.now()<ignoreDbl&&Date.now()>ignoreDbl-800&&view&&e.cancelable){
   /* Evita el clic de compatibilidad y el zoom del doble toque en Safari. */
   if(ignoreDbl-Date.now()>600)e.preventDefault();
 }
},{capture:true,passive:false});
root.addEventListener('dblclick',function(e){
 var x=targetEl(e);
 if(view){
   if(view.back.contains(x)){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();return;}
 }
 if(Date.now()<ignoreDbl){
   var ha=view?view.a:adapterFor(x);
   if(ha){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();return;}
 }
 var a=adapterFor(x);
 if(!a||interactive(x))return;
 if(Date.now()<suppressUntil){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();return;}
 openFromGesture(a,e);
},true);
doc.addEventListener('pointerdown',function(e){
 if(!view)return;
 var x=targetEl(e);
 if(x&&!view.panel.contains(x)&&x!==view.back)hide();
},true);
root.addEventListener('keydown',function(e){
 if(!view)return;
 var k=e.key||e.code;
 if(k==='Escape'||k==='Esc'){
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();hide();return;
 }
 bump();
 if(k==='Tab'){
   var fs=Array.prototype.filter.call(view.panel.querySelectorAll('button:not(:disabled),input:not(:disabled)'),function(x){return x.offsetParent!==null;});
   if(!fs.length)return;
   var first=fs[0],last=fs[fs.length-1],cur=doc.activeElement;
   if(e.shiftKey&&(cur===first||cur===view.panel)){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&(cur===last||!view.panel.contains(cur))){e.preventDefault();first.focus();}
 }
},true);
['fullscreenchange','webkitfullscreenchange','mozfullscreenchange'].forEach(function(type){
 doc.addEventListener(type,function(){root.setTimeout(function(){if(view)render();},0);});
});
root.addEventListener('admira:languagechange',function(){if(view)render();});
if(root.MutationObserver){
 new root.MutationObserver(function(){if(view)render();}).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
}

/* El estado de descarga refleja también las descargas iniciadas por otros reproductores. */
root.Win95TvMando={
 register:register,show:show,hide:hide,isOpen:function(){return !!view;},render:render,
 obtain:obtain,release:release,status:status,refresh:refresh,prefetch:prefetch,
 tagsOf:tagsOf,texts:T,lang:lang,canon:canon,
 stopPrefetch:stopPrefetch,prefetchState:function(){return {queued:queue.length,running:queueRunning,paused:pauseReason,failed:failedPrefetch.size};},
 closeFor:function(a){if(view&&(!a||view.a===a))hide();}
};
})(typeof window!=='undefined'?window:null);
