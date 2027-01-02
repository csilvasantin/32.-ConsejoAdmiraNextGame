/* Admira Media Player del escritorio Win95 · windows95/apps/mediaplayer.js
   #8052 (1-dic-2026, Lucas con OK de Carlos): sale de windows95/index.html sin cambiar el comportamiento.
   El código de dentro es el mismo que había en el IIFE del escritorio. index.html carga este archivo antes
   de su script principal y lo instancia en el mismo punto del arranque donde vivía (Win95Apps.mediaplayer):
   le pasa lo que usa del escritorio (__w95) y recibe lo que el escritorio usa de él.
   Las variables que el escritorio reasigna (o que declara más abajo) se leen en vivo como __w95.NOMBRE. */
(function(){
'use strict';
var apps=window.Win95Apps=window.Win95Apps||{};
apps.mediaplayer=function(__w95){
/* ---- lo que el módulo usa del escritorio ---- */
var CONFIG=__w95.CONFIG, qs=__w95.qs, qsa=__w95.qsa, clamp=__w95.clamp, now=__w95.now, pad2=__w95.pad2, TP=__w95.TP, PL=__w95.PL;
var pause=__w95.pause, focusWin=__w95.focusWin, makeDraggable=__w95.makeDraggable, winSaveRect=__w95.winSaveRect, winRestore=__w95.winRestore, winMaximize=__w95.winMaximize, addTask=__w95.addTask, removeTask=__w95.removeTask;
var minimize=__w95.minimize, ensureDescargasFolder=__w95.ensureDescargasFolder, DLGS=__w95.DLGS, msgBox=__w95.msgBox, NAP=__w95.NAP, napEsVideo=__w95.napEsVideo, plSelected=__w95.plSelected, plResolve=__w95.plResolve;
var plSyncViews=__w95.plSyncViews, napTagOf=__w95.napTagOf, rememberDescarga=__w95.rememberDescarga, syncDescargasFiles=__w95.syncDescargasFiles, descargasDe=__w95.descargasDe, openMediaFile=__w95.openMediaFile, napEnsureTrack=__w95.napEnsureTrack, napTab=__w95.napTab;
var napDownload=__w95.napDownload, openNap=__w95.openNap, applySysVol=__w95.applySysVol, refreshWinamp=__w95.refreshWinamp;
/* ---- código de la app (idéntico al que vivía en windows95/index.html) ---- */
/* ---------- Admira Media Player: piezas de admira.studio vía admira.tv ---------- */
var MP={rate:1,repeat:false,open:false,playing:false,paused:false,live:false,timer:null,timer2:null,rot:null,t0:0,idx:0,cur:'',piece:0,list:[],tagsCache:null,tagsAt:0,playlist:null,known:false,fetching:false,pend:null,rect:null,max:false,seek:false,mode:'none',local:null,localUrl:'',localPlaying:false,wantFs:false,apiFsOnce:false,swap:null,stageHome:null,stageNext:null,durs:{},durPend:{},durProbe:null,stockExtra:null,stockWant:'',stBase:''};
/* AMP preferences are local to this browser; never persist blob/file URLs. */
var MP_LAST_KEY='win95.amp.last.v1', mpRestorePending=true;
function mpRememberPiece(){
  if(MP.localPlaying) return;
  var p=MP.list[MP.piece], key=mpPiezaClave(p);
  if(!key||!p||/^(blob:|file:|data:)/i.test(String(p.url||''))) return;
  try{ localStorage.setItem(MP_LAST_KEY,JSON.stringify({playlist:typeof plSelected==='function'?plSelected():'win95',key:key})); }catch(e){}
}
function mpRestorePiece(list){
  if(!mpRestorePending||!list.length) return;
  mpRestorePending=false;
  try{
    var saved=JSON.parse(localStorage.getItem(MP_LAST_KEY)||'null');
    if(!saved||saved.playlist!==(typeof plSelected==='function'?plSelected():'win95')) return;
    for(var i=0;i<list.length;i++) if(mpPiezaClave(list[i])===saved.key){ MP.piece=i; return; }
  }catch(e){}
}
function mpKeydown(e){
  var w=qs('#mpw'), target=e.target;
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.isComposing||!MP.open||!w||w.style.display==='none'||w.classList.contains('inactive')) return;
  if(target&&target.closest&&target.closest('input,textarea,select,button,a,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="slider"],[role="listbox"],[role="menu"]')) return;
  var key=String(e.key).toLowerCase();
  if(key!==' '&&key!=='m'&&key!=='f'&&key!=='arrowleft'&&key!=='arrowright') return;
  if(key==='f'){ var menu=qs('#mp-menu'); if(menu&&!menu.hidden) return; }
  e.preventDefault(); e.stopPropagation();
  if(e.repeat) return;
  if(key==='f'){ mpToggleFS(); return; }
  if(key===' '){ mpTogglePlay(); return; }
  if(key==='m'){ if(MP.mode==='video'||MP.mode==='image') mpToggleMute(); return; }
  var v=mpVid();
  if(MP.mode==='video'&&v&&isFinite(v.duration)&&v.duration>0){
    try{ v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+(key==='arrowleft'?-5:5))); }catch(err){}
    mpUpdateTime();
  }
}

/* #8006: atajos disponibles sin modificar el contenido ni la reproducción. */
function mpKeyboardHelp(){
  msgBox('Atajos · Admira Media Player','Con Admira Media Player activo y el foco fuera de botones, campos, menús y listas:\n\nF: entrar o salir de pantalla completa.\nEsc: salir de pantalla completa.\nEspacio: reproducir o pausar.\nM: silenciar o activar sonido en audio, vídeo e imágenes.\n← / →: retroceder o avanzar 5 segundos en audio y vídeo con duración conocida.\n\nEn la lista: ↑ / ↓, Inicio y Fin para elegir; Intro o Espacio para reproducir; Esc para cerrarla.\n\nLos canales integrados pueden capturar las teclas: usa el botón □ para ampliar y Esc para salir.','info');
  mpUiDialogo('Atajos · Admira Media Player','atajos');
}
function mpName(){ return (CONFIG.names&&CONFIG.names.media)||'Admira Media Player'; }
/* Encargo #8078 (2-dic-2026): el traductor de etiquetas de admira.studio convertía #AdmiraMediaPlayer en «#admirador»
   y la pieza no llegaba a esta playlist. Alias tolerante, siempre en minúsculas y sin #. */
var MP_TAG_ALIAS={'admira-media-player':'admiramediaplayer','admira media player':'admiramediaplayer','admira_media_player':'admiramediaplayer','admirador':'admiramediaplayer'};
function mpNormTag(t){ var n=String(t||'').replace(/^#+/,'').toLowerCase().trim(); return MP_TAG_ALIAS[n]||n; }
function mpPiezaClave(p){ return p?String(p.id||p.stockId||p.url||''):''; }
function mpIsMediaTag(tag){
  var t=String(tag||'').replace(/^#+/,'').toLowerCase().trim().replace(/[\s_]+/g,'-');
  if(t==='admira-media-player'||t==='admirador') t='admiramediaplayer'; /* #8078: alias tolerante */
  return t==='win95'||t==='genero95'||t==='windowsmediaplayer'||t==='admiramediaplayer';
}
function mpMergeDownloads(){
  /* Ya no se anteponen solas las descargasDe('AdmiraMediaPlayer') a la playlist oficial.
     El usuario las añade desde Biblioteca → Añadir. Se mantiene la función para no romper llamadas. */
  var list=typeof plResolve==='function'?plResolve(typeof plSelected==='function'?plSelected():'win95'):(MP.playlist||[]);
  if(list.length) MP.known=true;
  if(MP.open) mpUpdatePos();
  if(typeof plSyncViews==='function') plSyncViews();
  return list;
}
function mpPlaylist(){
  /* La lista de reproducción activa es la playlist seleccionada en Napster (por defecto Win95),
     con el overlay local (orden, altas y bajas). descargasDe('AdmiraMediaPlayer') sigue existiendo
     para la Biblioteca; se añaden a una playlist con el botón Añadir, no se inyectan solas. */
  var list;
  if(typeof plResolve==='function') list=plResolve(typeof plSelected==='function'?plSelected():'win95');
  else list=MP.playlist&&MP.playlist.length?MP.playlist.slice():[];
  /* 12-dic-2026: pieza abierta desde el Stock que no está en la playlist: se añade al final para poder navegar. */
  if(MP.stockExtra&&!list.some(function(p){ return mpMismoId(p,MP.stockExtra.id); })) list=list.concat([MP.stockExtra]);
  return list;
}
function mpMismoId(p,id){
  if(!p||!id) return false;
  if(String(p.id||'')===id||String(p.stockId||'')===id) return true;
  var u=String(p.url||'');
  return u.indexOf('/stock/'+id+'/')>=0||u.indexOf('/stock/asset/'+id)>=0;
}
function mpPosText(){
  if(MP.localPlaying&&!(MP.local&&MP.local.stock)) return (MP.local&&MP.local.etiqueta)||'local';
  if(MP.localPlaying){ var ls=mpPlaylist(), ks=mpStockIdx(ls); if(ks>=0) return (ks+1)+'/'+ls.length; return (MP.local&&MP.local.etiqueta)||'Stock'; }
  var list=mpPlaylist(), x=list.length;
  if(!MP.known&&!x) return '';
  if(!x) return '0/0';
  if((!MP.list||!MP.list.length)&&MP.mode==='none'&&!MP.playing) return '0/'+x;
  var i=MP.piece>=0?Math.min(MP.piece+1,x):0;
  if(i<1) i=1;
  return i+'/'+x;
}
function mpStockIdx(list){
  var id=MP.local&&MP.local.stock?String(MP.local.id||''):'';
  if(!id) return -1;
  for(var i=0;i<list.length;i++) if(mpMismoId(list[i],id)) return i;
  return -1;
}
/* 12-dic-2026 · barra de estado: «Cápsula 3/12 · total 14:32». La duración de cada cápsula sale de sus datos o de
   los metadatos del propio vídeo; si alguna aún no se conoce, el total es un mínimo («≥»), y si no se conoce ninguna, se dice. */
function mpDurDe(p){
  if(!p) return 0;
  var d=Number(p.duracion||p.duracionSeg||0);
  if(isFinite(d)&&d>0) return d;
  var k=mpPiezaClave(p);
  return k&&MP.durs[k]>0?MP.durs[k]:0;
}
function mpResumenLista(){
  if(MP.localPlaying&&!(MP.local&&MP.local.stock)) return '';
  var list=mpPlaylist(), n=list.length, i, suma=0, faltan=0, d;
  if(!n) return MP.known?'':'';
  for(i=0;i<n;i++){ d=mpDurDe(list[i]); if(d>0) suma+=d; else faltan++; }
  var idx;
  if(MP.localPlaying) idx=mpStockIdx(list);
  else if((!MP.list||!MP.list.length)&&MP.mode==='none'&&!MP.playing) idx=-1;
  else idx=MP.piece>=0&&MP.piece<n?MP.piece:-1;
  var total;
  if(!faltan) total='total '+mpTimeText(suma);
  else if(faltan<n) total='total ≥ '+mpTimeText(suma)+' ('+faltan+' sin duración conocida)';
  else total='total: duración aún desconocida';
  return (idx>=0?'Cápsula '+(idx+1)+'/'+n:n+(n===1?' cápsula':' cápsulas'))+' · '+total;
}
/* ES/EN de la barra de estado. Se traducen solo los textos del reproductor; títulos, archivos y hashtags se conservan. */
var MP_ESTADO_EN={
 'Listo':'Ready',
 'Error de reproducción':'Playback error',
 'Sin hashtag':'No hashtag',
 'Sin conectar: falta la pantalla de admira.tv':'Not connected: the admira.tv screen is missing',
 'En pausa':'Paused',
 'Detenido':'Stopped',
 'Cargando playlist…':'Loading playlist…',
 'Playlist vacía · 0/0':'Empty playlist · 0/0',
 'Repetir pieza: activado':'Repeat item: on',
 'Repetir pieza: desactivado':'Repeat item: off',
 'Llenar · recorta los bordes, sin deformar':'Fill · crops the edges without distortion',
 'Ajustar · muestra la pieza completa, sin deformar':'Fit · shows the entire item without distortion',
 'Esta pieza no tiene un enlace público para copiar':'This item has no public link to copy',
 'No se pudo copiar · consulta el enlace en Archivo → Propiedades':'Could not copy · see the link in File → Properties',
 'Enlace de la pieza copiado':'Item link copied',
 'Esta pieza no se puede mandar a los ventiladores (solo vídeo o imagen del Stock)':'This item cannot be sent to the fans (only Stock videos or images)',
 'Admira Media Player · contenidos de admira.studio':'Admira Media Player · content from admira.studio',
 'Archivo no compatible: arrastra un vídeo, audio o imagen.':'Unsupported file: drag a video, audio file or image onto the player.',
 'Importar: busca en Napster (admira.studio) y elige un resultado':'Import: search Napster (admira.studio) and choose a result',
 'Sin vídeos. Descárgalos desde Napster.':'No videos. Download them from Napster.',
 'Cargando segmento…':'Loading segment…'
};
function mpTitulosEstado(){
 var out=[], lista=[];
 try{ lista=mpPlaylist()||[]; }catch(e){ lista=MP.list||[]; }
 lista=(lista||[]).concat(MP.list||[],MP.piece!=null&&MP.list?[MP.list[MP.piece]]:[],MP.local?[MP.local]:[]);
 if(MP.segmento&&MP.segmento.lista) lista=lista.concat(MP.segmento.lista);
 for(var i=0;i<lista.length;i++){
   var t=lista[i]&&lista[i].titulo;
   if(t){ t=String(t); if(out.indexOf(t)<0) out.push(t); }
 }
 return out.sort(function(a,b){ return b.length-a.length; });
}
function mpTituloEstadoEn(t){
 if(t==='Archivo local') return 'Local file';
 if(/^Pieza del Stock [A-Za-z0-9_-]+$/.test(t)) return t.replace('Pieza del Stock ','Stock item ');
 return t;
}
function mpSufijoEstadoEn(s){
 return s.split(' · ').map(function(x){
   if(x==='desde admira.studio') return 'from admira.studio';
   return x;
 }).join(' · ');
}
function mpErrorEstadoEn(s){
 var errores={
  'El pase caducó: vuelve a mandar':'The pass expired: send it again',
  'Falta el pase':'Missing pass',
  'Permite ventanas emergentes de admira.store':'Allow pop-ups from admira.store',
  'No llegó el pase de admira.store':'The pass from admira.store did not arrive',
  'Tu acceso a admira.store es de solo lectura':'Your access to admira.store is read-only'
 };
 if(Object.prototype.hasOwnProperty.call(errores,s)) return errores[s];
 return s.replace(/^admira\.store respondió (\d+)$/,'admira.store responded $1')
   .replace(/^No se pudo obtener el pase(.*)$/,'Could not get the pass$1')
   .replace(/^Sin pase(.*)$/,'No pass$1');
}
function mpEstadoEn(texto){
 var s=String(texto||''), m;
 if(!s) return s;
 var titulos=mpTitulosEstado();

 /* Mensajes con título incorporado: se cambia únicamente el prefijo del reproductor. */
 if(s.indexOf('Cargando ')===0){
   m=/^Cargando del Stock de admira\.studio · id (.+)$/.exec(s);
   if(m) return 'Loading from admira.studio Stock · id '+m[1];
   for(var a=0;a<titulos.length;a++){
     var t=titulos[a], pre='Cargando '+t;
     if(s.indexOf(pre+' · ')===0) return 'Loading '+mpTituloEstadoEn(t)+' · '+mpSufijoEstadoEn(s.slice(pre.length+3));
   }
   m=/^Cargando (#[^\s]+) · (.*)$/.exec(s);
   if(m) return 'Loading '+m[1]+' · '+mpSufijoEstadoEn(m[2]);
 }
 if(s.indexOf('Segmento · ')===0) return 'Segment · '+s.slice('Segmento · '.length);

 /* El título o nombre del archivo suele ir delante de la etiqueta y del origen. */
 for(var i=0;i<titulos.length;i++){
   var tit=titulos[i];
   if(s.indexOf(tit+' · ')!==0) continue;
   var resto=s.slice(tit.length+3);
   if(resto.charAt(0)==='#'||/^(local|Stock)(?: · |$)/.test(resto)||(MP.local&&MP.local.etiqueta&&(resto===String(MP.local.etiqueta)||resto.indexOf(String(MP.local.etiqueta)+' · ')===0))){
     resto=mpSufijoEstadoEn(resto)
       .replace(/(^| · )Abierto el primer archivo compatible\. /,'$1Opened the first compatible file. ')
       .replace(/Solo en esta sesión; no se sube al catálogo\.$/,'This session only; not uploaded to the catalogue.');
     return mpTituloEstadoEn(tit)+' · '+resto;
   }
 }
 if(Object.prototype.hasOwnProperty.call(MP_ESTADO_EN,s)) return MP_ESTADO_EN[s];
 m=/^Archivo local · (.*)$/.exec(s);
 if(m) return 'Local file · '+m[1]
   .replace(/(^| · )Abierto el primer archivo compatible\. /,'$1Opened the first compatible file. ')
   .replace(/Solo en esta sesión; no se sube al catálogo\.$/,'This session only; not uploaded to the catalogue.');
 m=/^Conectando con admira\.tv…(.*)$/.exec(s); if(m) return 'Connecting to admira.tv…'+m[1];
 m=/^Canal (.*)$/.exec(s); if(m) return 'Channel '+mpSufijoEstadoEn(m[1]);
 m=/^Escala (.+) %( · ajustada al escritorio)?$/.exec(s); if(m) return 'Scale '+m[1]+' %'+(m[2]?' · fitted to desktop':'');
 m=/^Mandando a (?:el ventilador (\d+)|los 7 ventiladores)…$/.exec(s); if(m) return 'Sending to '+(m[1]?'fan '+m[1]:'all 7 fans')+'…';
 m=/^En (?:el ventilador (\d+)|los 7 ventiladores) de AdmiraNeXT05 · llega en unos segundos$/.exec(s);
 if(m) return 'Sent to '+(m[1]?'fan '+m[1]:'all 7 fans')+' on AdmiraNeXT05 · arriving in a few seconds';
 m=/^No se pudo mandar: ([\s\S]*)$/.exec(s); if(m) return 'Could not send: '+mpErrorEstadoEn(m[1]);
 m=/^Lista: (\d+) vídeos · (.*)$/.exec(s); if(m) return 'Playlist: '+m[1]+' videos · '+m[2];
 m=/^En pausa · (.*)$/.exec(s); if(m) return 'Paused · '+m[1];
 m=/^Error de reproducción · (.*)$/.exec(s); if(m) return 'Playback error · '+m[1];
 m=/^En directo desde admira\.tv · (.*)$/.exec(s); if(m) return 'Live from admira.tv · '+m[1];
 if(s.charAt(0)==='#') return mpSufijoEstadoEn(s);
 m=/^(.*?) · (#[\s\S]* · desde admira\.studio)$/.exec(s);
 if(m) return mpTituloEstadoEn(m[1])+' · '+mpSufijoEstadoEn(m[2]);
 return s;
}
function mpResumenEn(r){
 if(!r) return r;
 return r.replace(/^Cápsula (\d+)\/(\d+)/,'Item $1/$2')
   .replace(/^(\d+) cápsulas?(?= · |$)/,function(_,n){return n+(n==='1'?' item':' items');})
   .replace(/ \((\d+) sin duración conocida\)$/,' ($1 with unknown duration)')
   .replace(/total: duración aún desconocida$/,'total: duration not yet known');
}

function mpPintarEstado(){
  var el=qs('#mpSt'); if(!el) return;
  var en=mpEnSeg();
  var r=mpResumenLista(), base=MP.stBase||'';
  if(en){ r=mpResumenEn(r); base=mpEstadoEn(base); }
  if(el.getAttribute('data-mp-arrastrable')!=null||el.title==='Arrastra para enviar la pieza actual a una pantalla de XpaceOS'){
    el.title=en?'Drag to send the current item to an XpaceOS screen':'Arrastra para enviar la pieza actual a una pantalla de XpaceOS';
  }
  var segTxt=mpSegmentoActualTexto();
  el.textContent=r?(base?r+' · '+base:r):base;
  if(segTxt) el.textContent=segTxt+(el.textContent?' · '+el.textContent:''); /* el segmento que suena, delante para que se vea */ /* el resumen va delante: la barra recorta por la derecha */
  mpListActualizar();
  if(r) mpPedirDuraciones();
}
var MP_DUR_INTENTOS={};
function mpPedirDuraciones(){
  var list=mpPlaylist(), cola=[], i, p, k;
  for(i=0;i<list.length;i++){
    p=list[i]; k=mpPiezaClave(p);
    if(!k||mpDurDe(p)>0||MP.durs[k]===-1||MP.durPend[k]) continue;
    if(/^(imagen|image)$/i.test(String(p.tipo||''))){ MP.durs[k]=-1; continue; }
    if(!mpSafeUrl(p.url)){ MP.durs[k]=-1; continue; }
    cola.push(p);
  }
  if(!cola.length||MP.durProbe) return;
  MP.durProbe=true;
  (function paso(){
    var q=cola.shift();
    if(!q){ MP.durProbe=null; return; }
    var key=mpPiezaClave(q), v=document.createElement('video'), hecho=false;
    MP.durPend[key]=1;
    v.preload='metadata'; v.muted=true;
    function fin(d){
      if(hecho) return; hecho=true;
      clearTimeout(to); delete MP.durPend[key];
      MP.durs[key]=d>0?d:-1;
      try{ v.removeAttribute('src'); v.load(); }catch(e){}
      if(!(d>0)){
        var n=MP_DUR_INTENTOS[key]||0;
        if(n<3){
          MP_DUR_INTENTOS[key]=n+1;
          MP.durPend[key]=1;
          setTimeout(function(){
            delete MP.durPend[key];
            if(MP.durs[key]===-1) delete MP.durs[key];
            if(MP.open) mpPintarEstado();
          },1000*Math.pow(2,n));
        }else if(n<7){
          /* Cuatro reintentos diferidos como máximo, con espera creciente y tope de cinco minutos. */
          var diferidas=[60000,120000,240000,300000];
          MP_DUR_INTENTOS[key]=n+1;
          MP.durPend[key]=1;
          var timerDif=setTimeout(function(){
            delete MP.durPend[key];
            if(MP.durs[key]===-1) delete MP.durs[key];
            if(MP.open) mpPintarEstado();
          },diferidas[n-3]);
          if(timerDif&&typeof timerDif.unref==='function')timerDif.unref();
        }
      }else delete MP_DUR_INTENTOS[key];
      if(MP.open) mpPintarEstado();
      paso();
    }
    var to=setTimeout(function(){ fin(0); },15000);
    v.addEventListener('loadedmetadata',function(){ fin(isFinite(v.duration)&&v.duration>0?v.duration:0); });
    v.addEventListener('error',function(){ fin(0); });
    v.src=mpSafeUrl(q.url);
  })();
}
function mpUpdatePos(){
  mpPintarEstado();
  var el=qs('#mpPos'); if(!el) return;
  var hide=mpIsFs(), txt=mpPosText();
  if(hide||!txt){ el.hidden=true; el.textContent=''; return; }
  el.hidden=false; el.textContent=txt;
}
function mpAllVids(){ return qsa('#mpStage video.mpVid,#mpVideo,#mpVideo2'); }
function mpVid(){ var on=qs('#mpStage video.mpVid.on'); return on||qs('#mpVideo'); }
function mpIdleVid(){
  var cur=mpVid(), all=mpAllVids(), i;
  for(i=0;i<all.length;i++){ if(all[i]!==cur) return all[i]; }
  return cur;
}
function mpFresh(){ return !!(window.MP_TAGS&&window.MP_TAGS_AT&&now()-window.MP_TAGS_AT<20*60*1000); }
function mpCacheFresh(){ return !!(MP.tagsCache&&MP.tagsAt&&now()-MP.tagsAt<20*60*1000); }
function mpTagsWithMedia(){
  if(!mpCacheFresh()) return null;
  var out=[];
  MP.tagsCache.forEach(function(t){ if(t&&t.tag&&t.piezas&&t.piezas.length) out.push(t.tag); });
  return out;
}
function mpTagList(){
  var all=CONFIG.mediaPlayer.tags||['win95','genero95','WindowsMediaPlayer','AdmiraMediaPlayer'];
  var withMedia=mpTagsWithMedia();
  if(withMedia&&withMedia.length) return withMedia;
  if(mpFresh()){
    var f=all.filter(function(t){
      return window.MP_TAGS.some(function(x){ return mpNormTag(x)===mpNormTag(t); });
    });
    if(f.length) return f;
  }
  // Sin inventario aún: no rotar a un hashtag vacío.
  return all.length? [all[0]] : ['win95'];
}
function mpHasContent(){ if(descargasDe('AdmiraMediaPlayer').length) return true; var list=mpPlaylist(); if(list.length) return true; var m=mpTagsWithMedia(); if(m) return m.some(mpIsMediaTag); return false; }
function mpTag(){ return '#'+(MP.cur||mpTagList()[0]); }
function mpPiezas(tag){
  if(!mpCacheFresh()) return [];
  var i,t;
  for(i=0;i<MP.tagsCache.length;i++){ t=MP.tagsCache[i]; if(t&&t.tag===(tag||MP.cur)) return t.piezas||[]; }
  return [];
}
function mpSafeUrl(u){
  if(typeof u!=='string'||!u) return '';
  if(u.slice(0,5)==='blob:'){
    try{
      var inner=new URL(u.slice(5));
      if(inner.origin===location.origin) return u;
    }catch(e){}
    return '';
  }
  try{
    var x=new URL(u, location.href);
    if(x.protocol!=='https:') return '';
    var h=x.hostname;
    if(h==='api.admira.store'||h==='admira.store'||h==='admira.tv'||h==='www.admira.tv'||h==='admira.studio'||h==='www.admira.studio'||/\.admira\.(store|tv|studio)$/.test(h)) return x.toString();
  }catch(e){}
  return '';
}
function mpUrl(tag){
  var m=CONFIG.mediaPlayer; if(!m.channelUrl) return '';
  try{ var u=new URL(m.channelUrl); u.searchParams.set('tag',tag||mpTagList()[0]); u.searchParams.set('muted',__w95.SYSVOL.muted?'1':'0'); return u.toString(); }
  catch(e){ return m.channelUrl; }
}
function mpLoadTags(cb){
  if(mpCacheFresh()){ if(cb) cb(); return; }
  if(MP.fetching){ if(cb) (MP.pend=MP.pend||[]).push(cb); return; }
  MP.fetching=true;
  function done(){ MP.fetching=false; var q=MP.pend||[]; MP.pend=[]; if(cb) q.push(cb); q.forEach(function(f){ try{ f(); }catch(e){} }); }
  if(location.protocol==='file:'){
    var s=document.createElement('script'); s.src='mp_tags.js?t='+now();
    s.onload=s.onerror=function(){
      if(s.parentNode) s.parentNode.removeChild(s);
      done();
    };
    document.head.appendChild(s); return;
  }
  if(typeof fetch!=='function'){ done(); return; }
  fetch('/api/win95/emision',{credentials:'same-origin'}).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }).then(function(d){
    var clave='win95.admiratv.emision.v1';
    if(d&&d.ok&&Array.isArray(d.tags)){
      try{
        var copia=JSON.stringify({ok:true,tags:d.tags,playlist:d.playlist});
        if(localStorage.getItem(clave)!==copia)localStorage.setItem(clave,copia);
      }catch(_){}
    }else if(!MP.known){
      try{ d=JSON.parse(localStorage.getItem(clave)||'null'); }catch(_){ d=null; }
    }else d=null;
    if(d&&d.ok&&Array.isArray(d.tags)){
      /* El Media Player es de vídeo e imagen; el audio (p. ej. mp3 con #AdmiraMediaPlayer y #winamp) es de AdmirAmp.
         El servidor ya lo quita; aquí se repite por si llega una respuesta antigua en caché. */
      var notAudio=function(p){ return p&&String(p.tipo||p.medio||'').toLowerCase()!=='audio'; };
      MP.tagsCache=d.tags.map(function(t){ if(!t||!Array.isArray(t.piezas)) return t; var n={}; for(var k in t) n[k]=t[k]; n.piezas=t.piezas.filter(notAudio); n.total=n.piezas.length; return n; });
      MP.tagsAt=now(); MP.known=true;
      MP.playlist=Array.isArray(d.playlist)?d.playlist.filter(function(p){ return notAudio(p)&&mpIsMediaTag(p.tag); }):null;
      mpMergeDownloads();
    }
    done();
  }).catch(function(){ done(); });
}
function mpStatus(s){ MP.stBase=s==null?'':String(s); mpPintarEstado(); }
function mpLive(on){ MP.live=on; var l=qs('#mpLive'); l.classList.toggle('on',on); l.lastChild.textContent=on?(MP.mode==='iframe'?'EN DIRECTO':'REPRODUCIENDO'):'SIN SEÑAL'; /* 12-dic-2026: un vídeo del Stock o de la playlist no es un directo */ mpUpdatePos(); }
function mpCard(msg){
  var fr=qs('#mpFrame'), v=mpVid();
  fr.style.display='none'; if(v) v.style.display='none';
  qs('#mpCard').style.display='flex'; if(msg) qs('#mpMsg').textContent=msg;
}
function mpHideImg(){ var img=qs('#mpImg'); if(img){ img.style.display='none'; img.removeAttribute('src'); } }
function mpShowVideo(){ qs('#mpCard').style.display='none'; qs('#mpFrame').style.display='none'; mpHideImg(); var v=mpVid(); if(v) v.style.display='block'; MP.mode='video'; }
function mpShowFrame(){ qs('#mpCard').style.display='none'; mpHideImg(); mpAllVids().forEach(function(v){ if(v) v.style.display='none'; }); qs('#mpFrame').style.display='block'; MP.mode='iframe'; }
function mpShowImg(url){
  if(mpMando()){
    var tok=++mpLocalTok;
    mpLocalPending=null;
    if(url&&!/^(blob:|data:)/i.test(url)&&window.Win95MediaCache){
      mpLocalPending={url:url,tipo:'image'};
      window.Win95TvMando.obtain(url,'image').then(function(r){
        if(tok!==mpLocalTok||!MP.open){window.Win95TvMando.release(r.url);return;}
        mpLocalPending=null;
        mpTrackBlob(r,url);
        mpShowImgDirecto(r.url);
      });
      return;
    }
  }
  mpShowImgDirecto(url);
}
function mpShowImgDirecto(url){
  qs('#mpCard').style.display='none'; qs('#mpFrame').style.display='none';
  mpAllVids().forEach(function(v){ try{ v.pause(); }catch(e){} v.style.display='none'; v.classList.remove('on'); });
  var img=qs('#mpImg'); if(!img) return;
  img.src=url; img.style.display='block'; MP.mode='image';
}
function mpTitle(extra){
  qs('#mpT').textContent=mpName()+(extra?(' - '+extra):'');
  qs('#mpTag').textContent=mpTag();
}
function mpToggleIcon(){
  var on=MP.playing&&!MP.paused, btn=qs('#mpPlay');
  btn.innerHTML='<svg viewBox="0 0 9 9"><path d="'+(on?TP.bPause:TP.bPlay)+'"/></svg>';
  btn.title=on?'Pausa':'Reproducir';
  btn.setAttribute('aria-label',btn.title);
}
function mpSetRate(rate){
  if([0.5,0.75,1,1.25,1.5,2].indexOf(rate)<0) return;
  if(!MP.swap&&MP.mode!=='video') return;
  MP.rate=rate;
  mpAllVids().forEach(mpApplyRateTo);
}
function mpApplyRateTo(v){
  if(!v) return;
  v.defaultPlaybackRate=MP.rate||1;
  v.playbackRate=MP.rate||1;
}
function mpRateMenu(){
  var enabled=!!MP.swap||MP.mode==='video';
  return [0.5,0.75,1,1.25,1.5,2].map(function(rate){
    return {l:((MP.rate||1)===rate?'✓ ':'')+'Velocidad '+String(rate).replace('.',',')+'×'+(rate===1?' (normal)':''),disabled:!enabled,fn:function(){mpSetRate(rate);}};
  });
}
function mpAudioUI(){
  var slider=qs('#mpVolume'), mute=qs('#mpMute');
  if(slider){ slider.value=Math.round(__w95.SYSVOL.v*100); slider.title='Volumen '+slider.value+' %'; slider.disabled=MP.mode==='iframe'; }
  if(mute){ mute.disabled=MP.mode==='iframe'; mute.textContent=__w95.SYSVOL.muted?'Mudo':'Sonido'; mute.setAttribute('aria-pressed',String(!!__w95.SYSVOL.muted)); mute.setAttribute('aria-label',__w95.SYSVOL.muted?'Activar sonido':'Silenciar'); }
}
function mpSetVolume(value){
  var n=Number(value); if(!isFinite(n)) return;
  __w95.SYSVOL.v=Math.max(0,Math.min(1,n/100)); applySysVol();
}
function mpToggleMute(){ if(MP.mode==='iframe') return; __w95.SYSVOL.muted=!__w95.SYSVOL.muted; applySysVol(); }

function mpApplyVolTo(v){
  if(!v) return;
  v.muted=!!__w95.SYSVOL.muted; v.volume=__w95.SYSVOL.muted?0:Math.max(0,Math.min(1,__w95.SYSVOL.v));
}
function mpApplyVol(){ mpAllVids().forEach(mpApplyVolTo); mpAudioUI(); }
function mpCancelSwap(){
  if(MP.swap){
    if(MP.swap.t) clearTimeout(MP.swap.t);
    if(MP.swap.next){
      MP.swap.next.removeEventListener('playing', MP.swap.ready);
      MP.swap.next.removeEventListener('canplay', MP.swap.ready);
      MP.swap.next.removeEventListener('error', MP.swap.fail);
    }
    MP.swap=null;
  }
}
function mpClearMedia(){
  mpCancelLocalPending();
  mpCancelSwap();
  mpAllVids().forEach(function(v){
    if(!v) return;
    try{ v.pause(); }catch(e){}
    v.removeAttribute('src'); try{ v.load(); }catch(e){}
    v.style.display='none'; v.classList.remove('on');
  });
  var v0=qs('#mpVideo'); if(v0) v0.classList.add('on');
  var fr=qs('#mpFrame'); if(fr){ fr.removeAttribute('src'); fr.style.display='none'; }
  mpHideImg();
  MP.mode='none'; MP.list=[]; MP.piece=0;
}
function mpHasPicture(){
  if(MP.mode==='image'){ var img=qs('#mpImg'); return !!(img&&img.style.display!=='none'&&img.getAttribute('src')); }
  if(MP.mode==='iframe'){ var fr=qs('#mpFrame'); return !!(fr&&fr.style.display==='block'&&fr.getAttribute('src')); }
  var v=mpVid();
  return !!(v&&v.style.display!=='none'&&v.readyState>=2);
}
function mpRevealNext(next){
  var cur=mpVid();
  qs('#mpCard').style.display='none';
  qs('#mpFrame').style.display='none';
  mpHideImg();
  if(next){ next.style.display='block'; next.classList.add('on'); }
  if(cur&&next&&cur!==next){
    cur.classList.remove('on');
    try{ cur.pause(); }catch(e){}
    setTimeout(function(){
      if(cur.classList.contains('on')) return;
      cur.removeAttribute('src'); try{ cur.load(); }catch(e2){}
      cur.style.display='none';
    },80);
  }
  MP.mode='video';
  if(MP.playing&&!MP.paused) mpLive(true);
  mpToggleIcon();
}
/* El Musicólogo analiza este audio con Web Audio (27-12-2026): hace falta CORS o el navegador entrega silencio. */
function mpUrlConCors(u){
  try{ var x=new URL(u,location.href); return x.protocol==='https:'&&(x.hostname==='stock.admira.store'||x.hostname==='api.admira.store'); }catch(e){ return false; }
}
/* Un vídeo ya conectado a Web Audio se quedaría mudo con una pieza sin CORS: en ese caso se cambia por uno nuevo. */
function mpVidSinTap(v){
  var taps=window.__win95AudioTaps;
  if(!taps||!taps.has(v)||!v.parentNode||!MP.wireVid) return v;
  var n=v.cloneNode(false);
  n.removeAttribute('src'); n.classList.remove('on'); n.loop=v.loop;
  v.parentNode.replaceChild(n,v); MP.wireVid(n);
  return n;
}
/* Pseudostreaming: el Media Player reutiliza la caché persistente de Win95. */
var mpLocalTok=0, mpLocalPending=null, mpLocalBlobs=[], mpLocalTimer=0, mpLocalOriginal={};
function mpMando(){ return typeof window!=='undefined'&&window.Win95TvMando?window.Win95TvMando:null; }
function mpCancelLocalPending(){
  if(mpLocalPending){mpLocalTok++;mpLocalPending=null;}
  else mpLocalTok++;
}
function mpTrackBlob(r,original){
  if(!r||!r.local||!/^blob:/i.test(r.url)||r.url===original)return;
  mpLocalBlobs.push({url:r.url,original:original,at:Date.now()});
  if(!mpLocalTimer)mpLocalTimer=setInterval(mpCleanBlobs,2000);
}
function mpCleanBlobs(){
  var used={};
  mpAllVids().forEach(function(v){if(v&&v.getAttribute('src'))used[v.getAttribute('src')]=1;});
  var im=qs('#mpImg');if(im&&im.getAttribute('src'))used[im.getAttribute('src')]=1;
  mpLocalBlobs=mpLocalBlobs.filter(function(b){
    if(used[b.url]||Date.now()-b.at<3000)return true;
    if(mpMando())mpMando().release(b.url);
    return false;
  });
  if(!mpLocalBlobs.length&&mpLocalTimer){clearInterval(mpLocalTimer);mpLocalTimer=0;}
}
function mpPrefetchLocal(){
  var m=mpMando(); if(!m||!MP.open||!window.Win95MediaCache)return;
  var list=mpPlaylist();
  m.prefetch(list,MP.localPlaying&&MP.local&&MP.local.stock?mpStockIdx(list):MP.piece,'media');
}
function mpLoadVideo(url, opts){
  mpLocalTok++;
  var tok=mpLocalTok;
  mpLocalPending=null;
  if(!mpMando()||!window.Win95MediaCache||!url||!/^https?:/i.test(url)){
    mpLoadVideoDirecto(url,opts);return;
  }
  opts=opts||{};
  if(MP.segmento&&!opts.conservarSegmento){MP.segmento.listo=false;MP.segmento=null;}
  if(opts.segmento)MP.segmento=opts.segmento;
  mpCancelSwap();
  var cur=mpVid();
  /* La pieza anterior no debe terminar y saltar a otra mientras se descarga esta. */
  if(cur){try{cur.pause();}catch(_){}}
  mpLocalPending={url:url,tipo:'video'};
  if(!mpHasPicture())mpCard(opts.card||'Cargando…');
  window.Win95TvMando.obtain(url,'video').then(function(r){
    if(tok!==mpLocalTok||!MP.open){window.Win95TvMando.release(r.url);return;}
    mpLocalPending=null;
    mpTrackBlob(r,url);
    var o={},k;
    for(k in opts)o[k]=opts[k];
    if(opts.segmento)o.conservarSegmento=true;
    if(MP.paused||!MP.playing)o.paused=true;
    var ready=opts.onReady;
    o.onReady=function(){if(ready)ready();if(tok===mpLocalTok)mpPrefetchLocal();};
    if(r.local)o.sinCors=true;
    mpLoadVideoDirecto(r.url,o);
  });
}
function mpLoadVideoDirecto(url, opts){
  opts=opts||{};
  if(MP.segmento&&!opts.conservarSegmento){MP.segmento.listo=false;MP.segmento=null;}
  if(opts.segmento)MP.segmento=opts.segmento;
  var cur=mpVid();
  var next=mpIdleVid()||cur;
  var cors=!opts.sinCors&&mpUrlConCors(url);
  if(!cors&&url.slice(0,5)!=='blob:'&&next!==cur) next=mpVidSinTap(next);
  if(cors) next.crossOrigin='anonymous'; else next.removeAttribute('crossorigin');
  var fr=qs('#mpFrame');
  var had=mpHasPicture();
  mpCancelSwap();
  if(fr){ fr.removeAttribute('src'); if(!had) fr.style.display='none'; }
  if(!had){ mpHideImg(); mpCard(opts.card||'Cargando…'); }
  else { qs('#mpCard').style.display='none'; if(cur) cur.style.display='block'; }
  next.autoplay=!opts.paused; next.playsInline=true; mpApplyVolTo(next);
  function fail(){
    if(!MP.swap||MP.swap.next!==next) return;
    mpCancelSwap();
    if(cors){ var o={},k; for(k in opts) o[k]=opts[k]; o.sinCors=true; mpLoadVideo(url,o); return; }
    mpLive(false); mpCard('No se pudo cargar el vídeo'); mpStatus('Error de reproducción');
  }
  function ready(){
    if(!MP.swap||MP.swap.next!==next) return;
    mpCancelSwap();
    mpApplyRateTo(next);
    mpRevealNext(next);
    if(opts.onReady) opts.onReady();
  }
  MP.swap={next:next,ready:ready,fail:fail,t:setTimeout(fail,20000)};
  next.addEventListener('playing',ready);
  next.addEventListener('canplay',ready);
  next.addEventListener('error',fail);
  next.src=url; mpApplyRateTo(next);
  if(opts.segmento){
    var sg=opts.segmento;
    next.addEventListener('loadedmetadata',function(){
      if(MP.segmento!==sg)return;
      try{next.currentTime=sg.lista[sg.i].inicio;sg.listo=true;sg.video=next;}catch(e){}
    },{once:true});
  }
  if(!opts.paused) next.play().catch(function(){ try{ next.muted=true; next.play().catch(function(){}); }catch(e){} });
}
function mpTune(msg){
  mpCancelLocalPending();
  var list=mpPlaylist(), fr=qs('#mpFrame'), tags=mpTagList();
  MP.localPlaying=false;
  if(list.length){
    mpRestorePiece(list);
    if(MP.piece<0||MP.piece>=list.length) MP.piece=0;
    MP.list=list;
    var piece=list[MP.piece];
    MP.cur=piece.tag||tags[0]||'win95';
  } else {
    var n=tags.length;
    if(!n){ if(!mpHasPicture()) mpCard('Esperando contenidos de admira.studio…'); mpStatus('Sin hashtag'); mpLive(false); mpUpdatePos(); return; }
    MP.cur=tags[MP.idx%n];
    MP.list=mpPiezas(MP.cur);
    if(MP.piece>=MP.list.length) MP.piece=0;
  }
  var piece=MP.list[MP.piece], url=piece?mpSafeUrl(piece.url):'', title=(piece&&piece.titulo)?piece.titulo:(mpTag());
  mpTitle('admira.tv '+mpTag()); qs('#mpTag').textContent=mpTag();
  clearTimeout(MP.timer2); mpLive(false); mpUpdatePos();
  if(url){
    mpRememberPiece();
    MP.mode='video'; MP.t0=now();
    mpStatus('Cargando '+title+' · '+mpTag()+' · '+mpPosText()+' · desde admira.studio');
    mpLoadVideo(url,{card:msg||('Sintonizando '+mpTag()+'…'),onReady:function(){
      var p=MP.list[MP.piece], pos=mpPosText();
      mpTitle((p&&p.titulo?p.titulo+' · ':'')+'admira.tv '+mpTag());
      mpStatus((p&&p.titulo?p.titulo+' · ':'')+mpTag()+(pos?' · '+pos:'')+' · desde admira.studio');
      mpUpdatePos();
    }});
    return;
  }
  var canal=mpUrl(MP.cur);
  if(!canal){ if(fr) fr.removeAttribute('src'); if(!mpHasPicture()){ mpClearMedia(); mpCard('Esperando contenidos de admira.studio…'); } mpStatus('Sin conectar: falta la pantalla de admira.tv'); mpUpdatePos(); return; }
  MP.mode='iframe'; MP.t0=now();
  mpAllVids().forEach(function(v){ try{ v.pause(); }catch(e){} });
  if(!mpHasPicture()) mpCard(msg||'Sintonizando el canal…');
  fr.setAttribute('src',canal); mpStatus('Conectando con admira.tv… '+mpTag());
  MP.timer2=setTimeout(function(){
    if(!MP.playing||MP.paused) return; mpShowFrame();
    var pos=mpPosText();
    mpStatus('Canal '+CONFIG.mediaPlayer.screen+' · '+mpTag()+(pos?' · '+pos:'')+' · desde admira.studio');
    mpUpdatePos();
  },2500);
}
function mpPlay(){
  var v=mpVid();
  if(mpLocalPending){MP.playing=true;MP.paused=false;mpToggleIcon();return;}
  MP.playing=true; MP.paused=false;
  if(MP.mode==='video'&&v&&v.getAttribute('src')){
    mpShowVideo(); mpApplyVol(); v.play().catch(function(){}); mpLive(true); mpToggleIcon();
    var piece=MP.list[MP.piece];
    mpStatus((piece&&piece.titulo?piece.titulo+' · ':'')+mpTag()+' · desde admira.studio');
    return;
  }
  if(MP.mode==='iframe'&&qs('#mpFrame').getAttribute('src')){
    mpShowFrame(); mpToggleIcon();
    mpStatus('Canal '+CONFIG.mediaPlayer.screen+' · '+mpTag()+' · desde admira.studio');
    return;
  }
  MP.t0=now();
  mpLoadTags(function(){ if(!MP.playing||MP.paused) return; mpTune(); });
  clearInterval(MP.rot);
  MP.rot=setInterval(function(){
    if(!MP.playing||MP.paused||MP.mode==='video') return;
    var list=mpPlaylist();
    if(list.length>1){ mpNextPiece(true); return; }
    var l=mpTagList(); if(l.length<2) return;
    MP.idx++; MP.piece=0; MP.t0=now(); mpTune('Cambiando a #'+l[MP.idx%l.length]+'…');
  },(CONFIG.mediaPlayer.rotateSeconds||60)*1000);
  mpToggleIcon();
}
function mpPause(){
  if(!MP.playing&&MP.mode==='none') return;
  MP.paused=true; MP.playing=false;
  var v=mpVid();
  if(MP.mode==='video'&&v){ try{ v.pause(); }catch(e){} }
  else { qs('#mpFrame').style.display='none'; qs('#mpCard').style.display='flex'; qs('#mpMsg').textContent='En pausa'; }
  mpStatus('En pausa'); mpToggleIcon();
}
function mpTogglePlay(){ if(MP.playing&&!MP.paused) mpPause(); else mpPlay(); }
function mpStop(msg){
  mpCancelLocalPending();
  if(mpMando())mpMando().stopPrefetch('media');
  MP.segmento=null;
  MP.playing=false; MP.paused=false; clearTimeout(MP.timer); clearTimeout(MP.timer2); clearInterval(MP.rot);
  mpCancelSwap();
  var v=mpVid();
  if(MP.mode==='video'&&v&&v.getAttribute('src')){ try{ v.pause(); v.currentTime=0; }catch(e){} }
  else if(MP.mode==='iframe'){ qs('#mpFrame').removeAttribute('src'); }
  mpAllVids().forEach(function(x){ if(x!==v){ try{ x.pause(); }catch(e){} } });
  if(MP.mode==='image'){ /* se queda el fotograma de la imagen detenida */ }
  mpCard(msg||'Detenido'); mpLive(false); mpStatus(msg||'Detenido'); MP.t0=now(); mpToggleIcon();
}
function mpSkip(dir){
  var list=mpPlaylist(), label=dir<0?'Anterior':'Siguiente';
  if(MP.localPlaying&&MP.local&&MP.local.stock){
    var ks=mpStockIdx(list);
    if(ks>=0){ MP.piece=ks; MP.localPlaying=false; }
    else if(list.length&&MP.known){ MP.piece=dir<0?0:list.length-1; MP.localPlaying=false; }
  }
  if(!MP.known){ mpStatus('Cargando playlist…'); return; }
  if(!list.length){ mpStatus('Playlist vacía · 0/0'); mpUpdatePos(); return; }
  mpRestorePending=false;
  MP.list=list;
  MP.piece=(MP.piece+dir+list.length)%list.length;
  MP.t0=now();
  MP.playing=true; MP.paused=false;
  var n=list[MP.piece];
  mpTune(n&&n.titulo?(label+': '+n.titulo+'…'):(label+' · '+mpTag()+'…'));
  mpToggleIcon();
  mpPaintList();
}
function mpToggleRepeat(){
  MP.repeat=!MP.repeat;
  mpAllVids().forEach(function(v){ v.loop=MP.repeat; });
  mpStatus(MP.repeat?'Repetir pieza: activado':'Repetir pieza: desactivado');
}
function mpPrevPiece(){ mpSkip(-1); }
function mpNextPiece(auto){
  if(auto&&(!MP.playing||MP.paused)) return;
  var list=mpPlaylist();
  if(auto&&!list.length){
    var tags=mpTagList();
    if(MP.list&&MP.piece<MP.list.length-1){ MP.piece++; MP.t0=now(); mpTune(); return; }
    if(tags.length>1){ MP.idx++; MP.piece=0; MP.t0=now(); mpTune('Cambiando a #'+tags[MP.idx%tags.length]+'…'); return; }
    MP.piece=0; MP.t0=now(); mpTune();
    return;
  }
  mpSkip(1);
}
function mpGoTo(i){
  var list=mpPlaylist();
  if(MP.localPlaying&&MP.local&&MP.local.stock) MP.localPlaying=false;
  if(!MP.known){ mpStatus('Cargando playlist…'); return; }
  if(!list.length){ mpStatus('Playlist vacía · 0/0'); mpUpdatePos(); return; }
  i=+i; if(i<0||i>=list.length) return;
  mpRestorePending=false;
  MP.list=list; MP.piece=i; MP.t0=now();
  MP.playing=true; MP.paused=false;
  var n=list[i];
  mpTune(n&&n.titulo?('Reproduciendo: '+n.titulo+'…'):('Reproduciendo · '+mpTag()+'…'));
  mpToggleIcon();
  mpPaintList();
}
function mpListOpen(){ var el=qs('#mpList'); return !!(el&&el.classList.contains('on')); }
var mpListFirma=null,mpListComp=null,mpListActual=-1,mpListFuenteAnterior=null;
function mpListAsegurarSitio(){
  var w=qs('#mpw'),panel=qs('#mpListPanel');if(!w||!panel||w.classList.contains('max')||mpIsFs())return;
  var alto=Number(__w95.DESK_H)||w.parentNode.clientHeight||window.innerHeight;
  var deseado=mpListPrefs().alto;
  mpListSetAlto(deseado,false);
  if(!mpListComp&&alto-w.offsetHeight<Math.min(deseado,140)){
    var original=w.style.height||(w.offsetHeight+'px');
    w.style.height=Math.max(190,alto-Math.min(deseado,160))+'px';
    mpListComp={original:original,reducido:w.style.height};
  }
  if(alto-w.offsetHeight<deseado)mpListSetAlto(Math.max(100,alto-w.offsetHeight),false);
  var panelAlto=parseFloat(panel.style.height)||deseado;
  if(w.offsetTop+w.offsetHeight+panelAlto>alto)w.style.top=Math.max(0,Math.round(alto-w.offsetHeight-panelAlto))+'px';
  try{winSaveRect(w);}catch(e){}
}
function mpListRestaurarAlto(){
  var w=qs('#mpw');
  if(w&&mpListComp&&w.style.height===mpListComp.reducido){w.style.height=mpListComp.original;try{winSaveRect(w);}catch(e){}}
  mpListComp=null;
}
function mpListRestaurar(){
  if(MP.open&&!mpIsFs()&&!mpListOpen()&&mpListPrefs().abierta)mpShowList(false);
}
/* Panel de lista acoplado debajo del reproductor, como el editor de listas de Winamp. */
var MP_LIST_PREF='win95.amp-media.lista.v1';
var mpListSel=[],mpListAnchor=null,mpListDragBound=false;
function mpListPrefs(){
  try{var d=JSON.parse(localStorage.getItem(MP_LIST_PREF)||'{}')||{};return {abierta:d.abierta===true,alto:Math.max(100,Math.min(700,Number(d.alto)||190))};}
  catch(e){return {abierta:false,alto:190};}
}
function mpListSave(cambios){
  try{localStorage.setItem(MP_LIST_PREF,JSON.stringify(Object.assign(mpListPrefs(),cambios)));}catch(e){}
}
function mpListNombre(){
  var t=typeof plSelected==='function'?plSelected():'win95';
  return mpNombreLista(t);
}
function mpNombreLista(t){ return t==='win95'?'Win95':String(t||'Win95'); }
function mpListDock(){
  var w=qs('#mpw'),panel=qs('#mpListPanel');if(!w||!panel)return;
  var b=qs('#mpEject'),visible=MP.open&&mpListOpen()&&w.style.display!=='none'&&!w.hidden&&getComputedStyle(w).display!=='none'&&getComputedStyle(w).visibility!=='hidden'&&!mpIsFs()&&!w.classList.contains('fs');
  if(!visible){panel.hidden=true;return;}
  if(panel.parentNode!==w.parentNode)w.parentNode.insertBefore(panel,w.nextSibling);
  panel.hidden=false;
  panel.style.left=w.offsetLeft+'px';
  panel.style.top=(w.offsetTop+w.offsetHeight)+'px';
  panel.style.width=w.offsetWidth+'px';
  panel.style.zIndex=getComputedStyle(w).zIndex;
  panel.classList.toggle('inactive',w.classList.contains('inactive'));
  if(b)b.setAttribute('aria-expanded','true');
}
function mpListSetAlto(h,guardar){
  var panel=qs('#mpListPanel');if(!panel)return;
  h=Math.round(Math.max(100,Math.min(700,h)));
  panel.style.height=h+'px';
  if(guardar)mpListSave({alto:h});
}
function mpListMountedPanel(){
  var existe=qs('#mpListPanel');if(existe)return existe;
  var w=qs('#mpw'),el=qs('#mpList');if(!w||!el)return null;
  var panel=document.createElement('section');
  panel.id='mpListPanel';panel.hidden=true;panel.setAttribute('data-no-traducir','');
  panel.setAttribute('role','region');panel.setAttribute('aria-label','Lista de reproducción');
  panel.innerHTML='<div class="mp-list-title"><span class="mp-list-name">Lista de reproducción</span><button type="button" class="mp-list-close" aria-label="Cerrar lista de reproducción" title="Cerrar">×</button></div><div id="mpListAll" role="button" tabindex="0" title="Arrastra para emitir toda la lista en bucle"></div>';
  w.parentNode.insertBefore(panel,w.nextSibling);
  panel.appendChild(el);
  el.setAttribute('aria-multiselectable','true');
  var grip=document.createElement('div');grip.className='mp-list-resize';
  grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-orientation','horizontal');
  grip.setAttribute('aria-label','Cambiar alto de la lista de reproducción');grip.title='Arrastra para cambiar el alto';
  panel.appendChild(grip);
  mpListSetAlto(mpListPrefs().alto,false);
  panel.querySelector('.mp-list-close').addEventListener('click',function(e){e.stopPropagation();mpHideList(true);qs('#mpEject').focus();});
  panel.addEventListener('pointerdown',function(){if(w.classList.contains('inactive'))focusWin(w);});
  var title=panel.querySelector('.mp-list-title');
  title.addEventListener('pointerdown',function(e){
    if(e.button!==0||e.target.closest('button')||w.classList.contains('max'))return;
    e.preventDefault();focusWin(w);
    var x=e.clientX,y=e.clientY,l=w.offsetLeft,t=w.offsetTop;
    var pr=w.parentNode.getBoundingClientRect(),sx=w.parentNode.offsetWidth?pr.width/w.parentNode.offsetWidth:1,sy=w.parentNode.offsetHeight?pr.height/w.parentNode.offsetHeight:1;
    title.setPointerCapture(e.pointerId);
    function move(ev){
      var maxL=Math.max(0,w.parentNode.clientWidth-w.offsetWidth),maxT=Math.max(0,w.parentNode.clientHeight-40);
      w.style.left=Math.round(Math.max(0,Math.min(maxL,l+(ev.clientX-x)/(sx||1))))+'px';
      w.style.top=Math.round(Math.max(0,Math.min(maxT,t+(ev.clientY-y)/(sy||1))))+'px';
      mpListDock();
    }
    function end(){title.removeEventListener('pointermove',move);title.removeEventListener('pointerup',end);title.removeEventListener('pointercancel',end);try{winSaveRect(w);}catch(err){}}
    title.addEventListener('pointermove',move);title.addEventListener('pointerup',end);title.addEventListener('pointercancel',end);
  });
  grip.addEventListener('pointerdown',function(e){
    if(e.button!==0)return;e.preventDefault();e.stopPropagation();
    var y=e.clientY,h=panel.offsetHeight,r=panel.getBoundingClientRect(),scale=h?r.height/h:1;
    grip.setPointerCapture(e.pointerId);
    function move(ev){mpListSetAlto(h+(ev.clientY-y)/(scale||1),false);}
    function end(){grip.removeEventListener('pointermove',move);grip.removeEventListener('pointerup',end);grip.removeEventListener('pointercancel',end);mpListSave({alto:panel.offsetHeight});}
    grip.addEventListener('pointermove',move);grip.addEventListener('pointerup',end);grip.addEventListener('pointercancel',end);
  });
  grip.addEventListener('keydown',function(e){
    if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
    e.preventDefault();e.stopPropagation();
    mpListSetAlto(panel.offsetHeight+(e.key==='ArrowDown'?20:-20),true);
  });
  if(typeof MutationObserver!=='undefined')new MutationObserver(mpListDock).observe(w,{attributes:true,attributeFilter:['style','class','hidden']});
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(mpListDock).observe(w);
  window.addEventListener('resize',mpListDock);
  return panel;
}
function mpListDur(p){
  var d=mpDurDe(p);
  if(d>0)return mpTimeText(d);
  return p&&/^(imagen|image)$/i.test(String(p.tipo||''))?'Imagen':'--:--';
}
function mpListActualizar(){
  var el=qs('#mpList');if(!el||!mpListOpen())return;
  var list=mpPlaylist();
  Array.prototype.forEach.call(el.querySelectorAll('.it[data-i]'),function(row){
    var p=list[Number(row.getAttribute('data-i'))],d=row.querySelector('.dur');
    if(p&&d&&row.getAttribute('data-mp-key')===mpPiezaClave(p)){var t=mpListDur(p);if(mpUiOriginal(d)!==t)d.textContent=t;}
  });
}
function mpListMarcar(){
  var el=qs('#mpList');if(!el)return;
  Array.prototype.forEach.call(el.querySelectorAll('.it'),function(row){
    var k=row.getAttribute('data-mp-key'),on=mpListSel.indexOf(k)>=0;
    row.classList.toggle('elegida',on);
    row.setAttribute('aria-selected',on||(!mpListSel.length&&row.classList.contains('sel'))?'true':'false');
  });
}
function mpListElegir(row,e){
  var k=row.getAttribute('data-mp-key');if(k==null)return;
  var rows=Array.prototype.slice.call(qs('#mpList').querySelectorAll('.it')),keys=rows.map(function(r){return r.getAttribute('data-mp-key');});
  if(e.shiftKey&&mpListAnchor!=null&&keys.indexOf(mpListAnchor)>=0){
    var a=keys.indexOf(mpListAnchor),b=keys.indexOf(k),rango=keys.slice(Math.min(a,b),Math.max(a,b)+1);
    mpListSel=(e.ctrlKey||e.metaKey)?mpListSel.concat(rango.filter(function(x){return mpListSel.indexOf(x)<0;})):rango;
  }else if(e.ctrlKey||e.metaKey){
    mpListSel=mpListSel.indexOf(k)>=0?mpListSel.filter(function(x){return x!==k;}):mpListSel.concat([k]);
    mpListAnchor=k;
  }else{mpListSel=[k];mpListAnchor=k;}
  mpListMarcar();
}
function mpListReproducir(it){
  if(!it)return;
  if(it.getAttribute('data-local')){mpPlayLocal(MP.local);return;}
  MP.localPlaying=false;
  mpGoTo(it.getAttribute('data-i'));
}


function mpPaintList(){
  var el=qs('#mpList'); if(!el||!mpListOpen()) return;
  var panel=mpListMountedPanel(), list=mpPlaylist(), i, row, p;
  var stockEnLista=!!(MP.local&&MP.local.stock&&mpStockIdx(list)>=0);
  var fuente=String(typeof plSelected==='function'?plSelected():'win95');
  if(mpListFuenteAnterior!==fuente){mpListSel=[];mpListAnchor=null;mpListFuenteAnterior=fuente;}
  var claves=list.map(mpPiezaClave);
  mpListSel=mpListSel.filter(function(k){return claves.indexOf(k)>=0;});
  var all=panel&&panel.querySelector('#mpListAll');
  if(all){var etiqueta='⠿ Toda la playlist ('+list.length+')';if(mpUiOriginal(all)!==etiqueta)all.textContent=etiqueta;}
  if(panel)panel.querySelector('.mp-list-name').textContent='Lista de reproducción · '+(fuente==='win95'?'Win95':'#'+fuente);
  var datos=list.map(function(p,i){return [mpPiezaClave(p),p&&p.titulo||'',(!MP.localPlaying&&i===MP.piece)||(stockEnLista&&i===mpStockIdx(list)),p&&p.tag||''];});
  var firma=JSON.stringify([fuente,MP.known,!!MP.local,MP.local&&MP.local.titulo,!!MP.localPlaying,stockEnLista,datos]);
  mpListActualizar();
  if(firma===mpListFirma){mpListMarcar();return;}
  mpListFirma=firma;
  var focused=el.contains(document.activeElement)?document.activeElement:null;
  var focusKey=focused&&focused.getAttribute('data-local')?'local':focused&&focused.getAttribute('data-i');
  var scroll=el.scrollTop;
  el.innerHTML='';
  if(!MP.known&&!MP.local){ el.innerHTML='<div class="empty">Cargando playlist…</div>'; return; }
  if(!list.length&&!MP.local){ el.innerHTML='<div class="empty">No hay contenidos (0/0)</div>'; return; }
  function crear(numero,titulo,duracion,actual){
    var r=document.createElement('div');
    r.className='it'+(actual?' sel':'');
    r.setAttribute('role','option');r.tabIndex=-1;
    r.setAttribute('aria-selected',actual?'true':'false');
    if(actual)r.setAttribute('aria-current','true');
    [['num',numero],['t',titulo],['dur',duracion]].forEach(function(c){
      var sp=document.createElement('span');sp.className=c[0];sp.textContent=c[1];r.appendChild(sp);
    });
    return r;
  }
  if(MP.local&&!stockEnLista){
    row=crear('—',MP.local.titulo||'Archivo local',mpListDur(MP.local),!!MP.localPlaying);
    if(!MP.local.titulo||MP.local.mpTituloGenerado)row.querySelector('.t').setAttribute('data-mp-generado','');
    row.setAttribute('data-local','1');el.appendChild(row);
  }
  for(i=0;i<list.length;i++){
    p=list[i]||{};
    row=crear((i+1)+'.',p.titulo||('Pieza '+(i+1)),mpListDur(p),datos[i][2]);
    if(!p.titulo||p.mpTituloGenerado)row.querySelector('.t').setAttribute('data-mp-generado','');
    row.setAttribute('data-i',String(i));
    row.setAttribute('data-mp-key',mpPiezaClave(p));
    row.setAttribute('data-mp-id',String(p.stockId||p.id||p.url||''));
    row.title=(p.titulo?p.titulo+' · ':'')+(p.tag?'#'+p.tag+' · ':'')+'Doble clic para reproducir · Arrastra a una pantalla de XpaceOS para emitirlo';
    el.appendChild(row);
  }
  if(focusKey!==null&&focusKey!==undefined){
    var restore=el.querySelector(focusKey==='local'?'[data-local]':'[data-i="'+focusKey+'"]');
    (restore||el).focus({preventScroll:true});
  }
  mpListMarcar();
  el.scrollTop=scroll;
  if(mpListActual!==MP.piece){
    mpListActual=MP.piece;
    row=el.querySelector('.it.sel');
    if(row&&row.scrollIntoView)try{row.scrollIntoView({block:'nearest'});}catch(e){row.scrollIntoView();}
  }
}
function mpListKey(e){
  if(e.altKey||e.ctrlKey||e.metaKey||!mpListOpen()) return;
  var el=qs('#mpList'), rows=Array.prototype.slice.call(el.querySelectorAll('.it'));
  if(e.key==='Escape'){
    e.preventDefault(); e.stopPropagation(); mpHideList(true); qs('#mpEject').focus(); return;
  }
  if(['ArrowDown','ArrowUp','Home','End','Enter',' '].indexOf(e.key)<0) return;
  e.preventDefault(); e.stopPropagation();
  if(!rows.length) return;
  var i=rows.indexOf(document.activeElement), on=el.querySelector('.it.sel');
  if(i<0) i=Math.max(0,rows.indexOf(on));
  if(e.key==='Enter'||e.key===' '){ if(typeof mpListReproducir==='function')mpListReproducir(rows[i]);else rows[i].click(); return; }
  if(e.key==='Home') i=0;
  else if(e.key==='End') i=rows.length-1;
  else i=Math.max(0,Math.min(rows.length-1,i+(e.key==='ArrowDown'?1:-1)));
  rows[i].focus({preventScroll:true});
  rows[i].scrollIntoView({block:'nearest'});
}
function mpShowList(enfocar){
  if(mpIsFs()) return;
  var el=qs('#mpList'), b=qs('#mpEject'); if(!el) return;
  var nueva=!mpListOpen();
  mpListMountedPanel();
  el.classList.add('on');
  if(b){ b.classList.add('pressed'); b.title='Ocultar lista'; b.setAttribute('aria-pressed','true'); b.setAttribute('aria-controls','mpListPanel'); }
  if(nueva){mpListFirma=null;mpListActual=-1;mpListAsegurarSitio();}
  mpListDock();
  mpPaintList();
  mpPedirDuraciones();
  if(enfocar!==false)el.focus({preventScroll:true});
}
function mpHideList(usuario){
  var el=qs('#mpList'), b=qs('#mpEject'); if(!el) return;
  el.classList.remove('on');
  if(usuario===true){mpListSave({abierta:false});mpListRestaurarAlto();}
  if(b){ b.classList.remove('pressed'); b.title='Lista de reproducción'; b.setAttribute('aria-pressed','false'); b.setAttribute('aria-expanded','false'); }
  var panel=qs('#mpListPanel');if(panel)panel.hidden=true;
}
function mpToggleList(){ if(mpListOpen()) mpHideList(true); else {mpShowList();mpListSave({abierta:true});} }
function mpSync(){
  mpApplyVol();
  if(!MP.playing||MP.paused||MP.mode!=='iframe'||!MP.cur) return;
  var u=mpUrl(MP.cur), fr=qs('#mpFrame'); if(u&&fr.getAttribute('src')!==u) fr.setAttribute('src',u);
}
/* Escala del área de imagen; el cromado conserva botones y menús legibles. */
function mpSetScale(scale){
  if([0.5,1,2].indexOf(scale)<0) return;
  var w=qs('#mpw'), stage=qs('#mpStage'); if(!w||!stage) return;
  if(mpIsFs()) mpExitFS();
  if(w.classList.contains('max')) mpMaximize(false);
  var fit=Math.min(scale,Math.max(1,__w95.DESK_W-12)/344,Math.max(1,__w95.DESK_H-142)/256);
  var sw=Math.round(344*fit), sh=Math.round(256*fit);
  var width=Math.min(__w95.DESK_W,Math.max(300,sw+12)), height=sh+142;
  w.style.width=width+'px'; w.style.height=height+'px';
  stage.style.width=sw+'px'; stage.style.marginLeft='auto'; stage.style.marginRight='auto';
  w.style.left=Math.round(clamp(w.offsetLeft,0,Math.max(0,__w95.DESK_W-width)))+'px';
  w.style.top=Math.round(clamp(w.offsetTop,0,Math.max(0,__w95.DESK_H-height)))+'px';
  MP.max=false; MP.rect=null;
  winSaveRect(w);
  mpUpdatePos();
  mpStatus('Escala '+(scale*100)+' %'+(fit<scale?' · ajustada al escritorio':''));
}
function mpRestoreSize(){
  var w=qs('#mpw'); if(!w) return;
  winRestore(w);
  MP.max=false; MP.rect=null;
}
function mpMaximize(on){
  var w=qs('#mpw'); if(!w) return;
  if(on){ if(!w.classList.contains('max')) winMaximize(w); }
  else if(w.classList.contains('max')) winRestore(w);
  MP.max=w.classList.contains('max');
  mpUpdatePos();
}
function mpWinMax(){ var w=qs('#mpw'); return !!(w&&w.classList.contains('max')); }
function mpInCssFS(){ var s=qs('#mpStage'); return !!(s&&s.classList.contains('mp-fs-css')); }
function mpVidWebkitFS(){ var v=mpVid(); return !!(v&&v.webkitDisplayingFullscreen); }
function mpFsEl(){ return document.fullscreenElement||document.webkitFullscreenElement||document.mozFullScreenElement||null; }
function mpApiFS(){
  var el=mpFsEl(); if(!el) return false;
  var stage=qs('#mpStage'), w=qs('#mpw'), v=mpVid();
  if(el===stage||el===w||el===v||(stage&&stage.contains(el))) return true;
  if(MP.wantFs&&(el===document.documentElement||el===document.body)) return true;
  return false;
}
function mpIsFs(){ return !!(mpApiFS()||mpInCssFS()||mpVidWebkitFS()); }
function mpCssFS(on){
  var stage=qs('#mpStage'), w=qs('#mpw');
  if(on){
    MP.wantFs=true;
    if(stage){
      if(!MP.stageHome){ MP.stageHome=stage.parentNode; MP.stageNext=stage.nextSibling; }
      document.body.appendChild(stage);
      stage.classList.add('mp-fs-css');
    }
    document.documentElement.classList.add('mp-fs-on');
  } else {
    if(stage){
      stage.classList.remove('mp-fs-css');
      if(MP.stageHome){
        if(MP.stageNext&&MP.stageNext.parentNode===MP.stageHome) MP.stageHome.insertBefore(stage, MP.stageNext);
        else MP.stageHome.appendChild(stage);
      }
    }
    document.documentElement.classList.remove('mp-fs-on');
    if(!mpFsEl()) MP.wantFs=false;
  }
  if(w){ /* el cromado de la ventana no entra en el fallback: el escenario cubre el viewport */ }
  mpUpdatePos();
}
function mpRequestFS(){
  mpHideList();
  if(typeof closeMpMenu==='function') closeMpMenu();
  if(!MP.open) return;
  MP.wantFs=true;
  var request=MP.fsRequest=(MP.fsRequest||0)+1;
  function wanted(){ return MP.open&&MP.wantFs&&MP.fsRequest===request; }
  /* Sale del #stage con transform (CRT) antes del Fullscreen API: en Firefox
     un ancestro transformado hace que el FS del #mpw deje el cromado visible. */
  mpCssFS(true);
  var stage=qs('#mpStage');
  var el=stage||qs('#mpw');
  var fn=el&&(el.requestFullscreen||el.webkitRequestFullscreen||el.mozRequestFullScreen||el.msRequestFullscreen);
  function cssOnly(){ if(wanted()&&!mpApiFS()&&!mpVidWebkitFS()) mpCssFS(true); }
  function tryDocThenCss(){
    if(!wanted()||mpApiFS()||mpVidWebkitFS()) return;
    var root=document.documentElement;
    var rf=root.requestFullscreen||root.webkitRequestFullscreen||root.mozRequestFullScreen;
    if(rf){
      var p2;
      try{ p2=rf.call(root,{navigationUI:'hide'}); }catch(e1){ try{ p2=rf.call(root); }catch(e2){ cssOnly(); return; } }
      var check2=function(){ setTimeout(function(){ if(!wanted()) return; if(!mpApiFS()) mpCssFS(true); else { document.documentElement.classList.add('mp-fs-on'); mpCssFS(true); } }, 300); };
      if(p2&&typeof p2.then==='function') p2.then(function(){ if(!wanted()) return; document.documentElement.classList.add('mp-fs-on'); mpCssFS(true); }).catch(function(){ cssOnly(); });
      else check2();
      return;
    }
    cssOnly();
  }
  function fallback(){ if(wanted()) tryDocThenCss(); }
  function after(p){
    var check=function(){ if(wanted()) setTimeout(fallback, 300); };
    if(p&&typeof p.then==='function') p.then(check).catch(function(){ fallback(); });
    else check();
  }
  if(fn){
    var p;
    try{ p=fn.call(el,{navigationUI:'hide'}); }catch(e){ try{ p=fn.call(el); }catch(e2){ p=null; fn=null; } }
    if(fn){ after(p); return; }
  }
  var v=mpVid();
  if(v&&MP.mode==='video'&&typeof v.webkitEnterFullscreen==='function'){
    try{ v.webkitEnterFullscreen(); after(); return; }catch(e){}
  }
  tryDocThenCss();
}
function mpExitFS(){
  var ours=MP.wantFs;
  MP.wantFs=false; MP.apiFsOnce=false; MP.fsRequest=(MP.fsRequest||0)+1;
  try{
    var v=mpVid();
    if(v&&v.webkitDisplayingFullscreen&&typeof v.webkitExitFullscreen==='function') v.webkitExitFullscreen();
    var el=mpFsEl();
    if(el&&ours){
      var fn=document.exitFullscreen||document.webkitExitFullscreen||document.mozCancelFullScreen;
      if(fn) fn.call(document);
    }
  }catch(e){}
  if(mpInCssFS()||document.documentElement.classList.contains('mp-fs-on')) mpCssFS(false);
  mpUpdatePos();
  if(ours)setTimeout(mpListRestaurar,0);
}
function mpToggleFS(){ if(mpIsFs()) mpExitFS(); else mpRequestFS(); }
function mpPropertiesText(){
  var p=MP.localPlaying?MP.local:(MP.mode!=='none'&&MP.list[MP.piece]);
  if(!p&&MP.mode!=='iframe') return 'No hay ninguna pieza abierta.\nAbra un archivo o reproduzca una pieza de la lista.';
  var remote=!MP.swap&&MP.mode==='iframe', image=!MP.swap&&MP.mode==='image', v=MP.swap?MP.swap.next:mpVid();
  var media=!remote&&!image&&v&&v.getAttribute('src')?v:null;
  var duration='No disponible', resolution='No disponible', format='No disponible';
  if(image) duration='No aplica (imagen fija)';
  else if(media&&media.readyState>=1&&media.duration===Infinity) duration='En directo (sin duración fija)';
  else {
    var seconds=media&&media.readyState>=1&&isFinite(media.duration)&&media.duration>0?media.duration:(!remote&&p?Number(p.duracion):0);
    if(isFinite(seconds)&&seconds>0){
      var total=Math.floor(seconds), h=Math.floor(total/3600), m=Math.floor(total/60)%60, s=total%60;
      duration=(h?h+':'+pad2(m):String(m))+':'+pad2(s);
    }
  }
  var width=0, height=0;
  if(image){ var img=qs('#mpImg'); if(img&&img.complete){ width=img.naturalWidth; height=img.naturalHeight; } }
  else if(media&&media.readyState>=1){ width=media.videoWidth; height=media.videoHeight; }
  if(width>0&&height>0) resolution=width+' × '+height+' px';
  else if(p&&p.tipo==='audio') resolution='No aplica (audio)';
  if(!remote&&p){
    if(p.mime) format=p.mime;
    else {
      var path='';
      try{ path=new URL(p.url,location.href).pathname; }catch(e){}
      if(p.local) path=p.titulo||path;
      var ext=/\.([a-z0-9]{2,5})$/i.exec(path);
      if(ext&&/^(mp4|webm|mov|m4v|mkv|avi|mp3|m4a|aac|wav|ogg|flac|png|jpe?g|gif|webp|avif|svg)$/i.test(ext[1])) format=ext[1].toUpperCase()+' (extensión)';
    }
  }
  var link=mpPieceLink();
  return 'Pieza: '+(p&&p.titulo||'Canal de admira.tv')+'\nDuración: '+duration+'\nFormato: '+format+'\nResolución: '+resolution+(link?'\nEnlace público: '+link:'')+'\n\n'+(remote?'El canal integrado no expone sus metadatos.':'Datos disponibles al abrir este cuadro. Si la pieza está cargando, ciérrelo y vuelva a abrirlo.');
}
function mpUiDialogo(title,kind){
 var w=DLGS[title];if(!w)return;
 w.setAttribute('data-mp-dialog',kind);w.setAttribute('data-no-traducir','');
 if(kind==='propiedades'){
   var p=MP.localPlaying?MP.local:(MP.mode!=='none'&&MP.list[MP.piece]);
   if(p&&p.mpTituloGenerado)w.setAttribute('data-mp-generado',p.titulo);else w.removeAttribute('data-mp-generado');
 }
 if(mpUiObs){mpUiRegistrar(w);mpUiArbol(w,mpEnSeg());}
}
function mpProperties(){
  var title='Propiedades · Admira Media Player', text=mpPropertiesText(), w=DLGS[title];
  if(w) qs('.msg',w).textContent=text;
  msgBox(title,text,'info');
  mpUiDialogo(title,'propiedades');
  w=DLGS[title]; if(w){ w.style.width='380px'; var msg=qs('.msg',w); msg.style.overflowWrap='anywhere'; msg.style.userSelect='text'; msg.style.webkitUserSelect='text'; }
}
function mpSetFit(fill){
  if(MP.mode==='iframe') return;
  qs('#mpStage').classList.toggle('mp-fill',!!fill);
  mpStatus(fill?'Llenar · recorta los bordes, sin deformar':'Ajustar · muestra la pieza completa, sin deformar');
}
/* #7982 · Salto exacto sin cambiar el estado de reproducción. */
function mpParseTime(value){
  var text=String(value==null?'':value).trim();
  if(!/^\d+(?::[0-5]\d){0,2}$/.test(text)) return null;
  var parts=text.split(':'), seconds=0;
  for(var i=0;i<parts.length;i++) seconds=seconds*60+Number(parts[i]);
  return isFinite(seconds)&&seconds<=Number.MAX_SAFE_INTEGER?seconds:null;
}
function mpGoTime(){
  var d=mpSeekDuration(); if(!d) return;
  var old=qs('#mpGoTimeDlg'); if(old){ focusWin(old); qs('input',old).focus(); return; }
  var video=mpVid(), src=video.currentSrc||video.getAttribute('src');
  var w=document.createElement('div'); w.id='mpGoTimeDlg'; w.className='win dlg note-dlg'; w.setAttribute('data-no-traducir',''); w.style.width='320px';
  w.setAttribute('role','dialog'); w.setAttribute('aria-labelledby','mpGoTimeTitle');
  w.innerHTML='<div class="tb"><span class="t" id="mpGoTimeTitle">Ir a tiempo</span><span class="x gap">×</span></div><div class="body"><label for="mpGoTimeInput">Posición (segundos, mm:ss o h:mm:ss):</label><input id="mpGoTimeInput" type="text" spellcheck="false" maxlength="16" aria-describedby="mpGoTimeHint mpGoTimeError"><div id="mpGoTimeHint"></div><div id="mpGoTimeError" role="alert"></div></div><div class="acts"><button class="btn" data-ok>Ir</button> <button class="btn" data-cancel>Cancelar</button></div>';
  __w95.desk.appendChild(w); w.style.left='150px'; w.style.top='70px';
  var inp=qs('input',w), error=qs('#mpGoTimeError',w);
  inp.value=mpTimeText(Number(video.currentTime)||0);
  qs('#mpGoTimeHint',w).textContent='Entre 00:00 y '+mpTimeText(d)+'. Conserva la pausa o reproducción.';
  function close(){ removeTask(w.id); if(w.parentNode) w.parentNode.removeChild(w); if(MP.open){ focusWin(qs('#mpw')); qs('#mpPlay').focus(); } }
  function go(){
    if(!MP.open||mpVid()!==video||(video.currentSrc||video.getAttribute('src'))!==src||!mpSeekDuration()){
      error.textContent='La pieza cambió. Cierra y vuelve a abrir Ir a tiempo.'; return;
    }
    var seconds=mpParseTime(inp.value), duration=mpSeekDuration();
    if(seconds===null||seconds>duration){
      error.textContent='Escribe una posición válida entre 00:00 y '+mpTimeText(duration)+'.';
      inp.setAttribute('aria-invalid','true'); inp.focus(); return;
    }
    mpSeekTo(seconds/duration); close();
  }
  inp.addEventListener('input',function(){ error.textContent=''; inp.removeAttribute('aria-invalid'); });
  w.addEventListener('keydown',function(e){ e.stopPropagation(); if(e.key==='Escape'){ e.preventDefault(); close(); } else if(e.key==='Enter'&&e.target===inp){ e.preventDefault(); go(); } });
  qs('[data-ok]',w).addEventListener('click',go); qs('[data-cancel]',w).addEventListener('click',close); qs('.x.gap',w).addEventListener('click',close);
  addTask(w.id,'Ir a tiempo','media',[w]); makeDraggable(qs('.tb',w),w);
  w.addEventListener('pointerdown',function(){ focusWin(w); }); focusWin(w); inp.focus(); inp.select();
}
function mpPieceLink(){
  if(MP.localPlaying||MP.swap||MP.mode!=='video') return '';
  var v=mpVid(), src=v?v.getAttribute('src'):'';
  if(typeof mpLocalBlobs!=='undefined')mpLocalBlobs.forEach(function(b){if(b.url===src)src=b.original;});
  var url=v?mpSafeUrl(src):'';
  return /^https:\/\//.test(url)?url:'';
}
function mpCopyPieceLink(){
  var url=mpPieceLink();
  if(!url){ mpStatus('Esta pieza no tiene un enlace público para copiar'); return; }
  function failed(){ mpStatus('No se pudo copiar · consulta el enlace en Archivo → Propiedades'); }
  if(!navigator.clipboard||!navigator.clipboard.writeText){ failed(); return; }
  try{ navigator.clipboard.writeText(url).then(function(){ mpStatus('Enlace de la pieza copiado'); },failed); }
  catch(e){ failed(); }
}
// Enviar a los ventiladores de AdmiraNeXT05 (Carlos, 1-dic-2026 · t148u). La pieza que suena va a un ventilador
// (modo independiente; los demás siguen con lo que tenían) o a los 7 a la vez (repetir). Manda con el pase de 1 h
// de admira.store (el mismo del gemelo de AInimation): se abre una ventana de admira.store, comprueba la sesión y
// devuelve el pase por postMessage. Sin claves en el navegador ni secretos nuevos.
var MP_VENT_API='https://www.admira.store/supercomputer/pc-cocina/api', MP_VENT={pase:'',exp:0,pend:null};
function mpVentPieza(){
  var p=MP.list&&MP.list[MP.piece], id=p?String(p.id||p.stockId||''):'';
  return /^[A-Za-z0-9-]{1,80}$/.test(id)&&String(p.tipo||'video')!=='audio'?id:'';
}
function mpVentPase(){
  return new Promise(function(ok,ko){
    if(MP_VENT.pase&&MP_VENT.exp*1000>Date.now()+60000){ ok(MP_VENT.pase); return; }
    var w=window.open(MP_VENT_API+'/enlace?o='+encodeURIComponent(location.origin),'admira-pase','width=480,height=560');
    if(!w){ ko(new Error('Permite ventanas emergentes de admira.store')); return; }
    var t=setTimeout(function(){ window.removeEventListener('message',on); ko(new Error('No llegó el pase de admira.store')); },120000);
    function on(e){
      if(e.origin!=='https://www.admira.store'||!e.data||e.data.type!=='admira:supercomputer:pase') return;
      clearTimeout(t); window.removeEventListener('message',on);
      if(e.data.error||!e.data.pase){ ko(new Error('Tu acceso a admira.store es de solo lectura')); return; }
      MP_VENT.pase=e.data.pase; MP_VENT.exp=Number(e.data.exp)||0; ok(MP_VENT.pase);
    }
    window.addEventListener('message',on);
  });
}
function mpVentEscena(actual,n,id){
  if(!n) return {modo:'repetir',piezas:[id],audio:actual&&actual.audio};
  var ids={}, k;
  for(k=1;k<=7;k++){
    var antes=actual&&actual.modo==='independiente'&&actual.ids&&actual.ids[String(k)];
    var v=antes&&antes.length?antes:(actual&&actual.piezas&&actual.piezas.length?actual.piezas:[]);
    if(v.length) ids[String(k)]=v.slice(0,12);
  }
  ids[String(n)]=[id];
  return {modo:'independiente',ids:ids,audio:actual&&actual.audio};
}
function mpEnviarVentilador(n){
  var id=mpVentPieza(); if(!id){ mpStatus('Esta pieza no se puede mandar a los ventiladores (solo vídeo o imagen del Stock)'); return; }
  var destino=n?'el ventilador '+n:'los 7 ventiladores';
  mpStatus('Mandando a '+destino+'…');
  mpVentPase().then(function(pase){
    return fetch(MP_VENT_API+'/estado',{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }).then(function(est){
      var actual=est&&est.deseado&&est.deseado.escena||null;
      return fetch(MP_VENT_API+'/escena',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+pase},body:JSON.stringify(mpVentEscena(actual,n,id))});
    });
  }).then(function(r){
    if(r.status===401){ MP_VENT.pase=''; throw new Error('El pase caducó: vuelve a mandar'); }
    if(!r.ok) throw new Error('admira.store respondió '+r.status);
    mpStatus('En '+destino+' de AdmiraNeXT05 · llega en unos segundos');
  }).catch(function(e){ mpStatus('No se pudo mandar: '+(e&&e.message||e)); });
}
function mpVentMenu(){
  var ok=!!mpVentPieza(), out=[];
  for(var n=1;n<=7;n++) (function(n){ out.push({l:'AdmiraNeXT05 · Ventilador '+n,disabled:!ok,fn:function(){ mpEnviarVentilador(n); }}); })(n);
  out.push({sep:1},{l:'AdmiraNeXT05 · Todos (los 7 a la vez)',disabled:!ok,fn:function(){ mpEnviarVentilador(0); }});
  if(!ok) out.push({l:'Solo vídeo o imagen del Stock que esté sonando',disabled:true});
  return out;
}
function closeMpMenu(){
  var m=qs('#mp-menu'); if(m){ m.hidden=true; m.innerHTML=''; }
  qsa('#mp-menubar span').forEach(function(s){ s.classList.remove('open','hl'); });
}
function openMpMenu(kind,btn){
  var m=qs('#mp-menu'), win=qs('#mpw'); if(!m||!win||!btn) return;
  var menus={
    archivo:[
      {l:'Abrir...',acc:'Ctrl+O',fn:mpAbrirLocal},
      {l:'Importar...',fn:mpImportar},
      {sep:1},
      {l:'Propiedades',fn:mpProperties},
      {sep:1},
      {l:'Salir',fn:closeMedia}
    ],
    edicion:[{l:'Ir a tiempo...',disabled:!mpSeekDuration(),fn:mpGoTime},{l:'Repetir vídeo',checked:MP.repeat,fn:mpToggleRepeat},{l:'Copiar enlace de la pieza',disabled:!mpPieceLink(),fn:mpCopyPieceLink}]
      .concat(mpPieceLink()?[]:[{l:'Solo vídeos con enlace público; no archivos locales ni canales',disabled:true}]),
    dispositivo:mpRateMenu(),
    escala:[
      {l:'Ajustar (pieza completa)',checked:!qs('#mpStage').classList.contains('mp-fill'),disabled:MP.mode==='iframe',fn:function(){ mpSetFit(false); }},
      {l:'Llenar (recorta bordes)',checked:qs('#mpStage').classList.contains('mp-fill'),disabled:MP.mode==='iframe',fn:function(){ mpSetFit(true); }}
    ].concat([{sep:1},{l:'50 %',fn:function(){mpSetScale(0.5);}},{l:'100 %',fn:function(){mpSetScale(1);}},{l:'Doble (200 %)',fn:function(){mpSetScale(2);}}]).concat(MP.mode==='iframe'?[{l:'El canal controla su escala',disabled:true}]:[]),

    enviar:mpVentMenu(),
    ayuda:[{l:'Atajos de teclado...',fn:mpKeyboardHelp},{sep:1},{l:'Acerca de Admira Media Player...',fn:function(){ mpStatus('Admira Media Player · contenidos de admira.studio'); }}]
  };
  var items=menus[kind]; if(!items) return;
  m.innerHTML='';
  items.forEach(function(it){
    if(it.sep){ var s=document.createElement('div'); s.className='msep'; m.appendChild(s); return; }
    var row=document.createElement('div'); row.className='mi2'+(it.disabled?' disabled':'');
    row.setAttribute('role','menuitem'); row.setAttribute('aria-disabled',String(!!it.disabled));
    if(typeof it.checked==='boolean'){
      row.setAttribute('role',kind==='edicion'?'menuitemcheckbox':'menuitemradio'); row.setAttribute('aria-checked',String(it.checked));
      row.setAttribute('aria-disabled',String(!!it.disabled));
      if(it.checked){ var mark=document.createElement('span'); mark.textContent='✓'; mark.style.cssText='position:absolute;left:5px'; row.appendChild(mark); }
    }
    row.appendChild(document.createTextNode(it.l));
    if(it.acc){ var a=document.createElement('i'); a.className='acc'; a.textContent=it.acc; row.appendChild(a); }
    if(!it.disabled){
      row.addEventListener('mouseenter',function(){ qsa('.mi2',m).forEach(function(r){ r.classList.toggle('hl',r===row); }); });
      row.addEventListener('click',function(){ var fn=it.fn; closeMpMenu(); if(fn) fn(); });
    }
    m.appendChild(row);
  });
  qsa('#mp-menubar span').forEach(function(s){ s.classList.toggle('open',s===btn); s.classList.toggle('hl',s===btn); });
  m.style.left=btn.offsetLeft+'px';
  m.style.top=(btn.offsetTop+btn.offsetHeight)+'px';
  m.hidden=false;
}
function mpWireMenu(){
  var bar=qs('#mp-menubar'); if(!bar||bar._wired) return; bar._wired=true;
  bar.addEventListener('click',function(e){
    var btn=e.target.closest('[data-mp-menu]'); if(!btn) return;
    e.stopPropagation();
    if(btn.classList.contains('open')) closeMpMenu();
    else openMpMenu(btn.getAttribute('data-mp-menu'),btn);
  });
  bar.addEventListener('pointerover',function(e){
    var open=qs('#mp-menubar span.open'); if(!open) return;
    var btn=e.target.closest('[data-mp-menu]'); if(!btn||btn===open) return;
    openMpMenu(btn.getAttribute('data-mp-menu'),btn);
  });
}
function mpRevokeLocal(){
  if(MP.localUrl){ try{ URL.revokeObjectURL(MP.localUrl); }catch(e){} }
  MP.localUrl=''; MP.local=null; MP.localPlaying=false;
}
function mpAbrirLocal(){
  var inp=qs('#mpFile'); if(!inp) return;
  inp.click();
}
function mpLocalFileKind(f){
  var type=(f.type||'').toLowerCase(), name=f.name||'';
  if(/^image\//.test(type)) return 'imagen';
  if(/^audio\//.test(type)) return 'audio';
  if(/^video\//.test(type)) return 'video';
  if(type&&type!=='application/octet-stream') return '';
  if(/\.(png|jpe?g|gif|webp|avif|svg)$/i.test(name)) return 'imagen';
  if(/\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(name)) return 'audio';
  return /\.(mp4|webm|mov|m4v|ogv)$/i.test(name)?'video':'';
}
function mpDroppedFile(files){
  for(var i=0;i<files.length;i++){
    var f=files[i];
    if(mpLocalFileKind(f)) return f;
  }
  return null;
}
function mpWireFileDrop(){
  var targets=[qs('#mpw'),qs('#mpStage')];
  function clear(){ targets.forEach(function(el){ if(el) el.classList.remove('mp-file-drop'); }); }
  targets.forEach(function(el){
    if(!el) return;
    el.addEventListener('dragover',function(e){
      if(!e.dataTransfer||Array.prototype.indexOf.call(e.dataTransfer.types,'Files')<0) return;
      e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect='copy';
      el.classList.add('mp-file-drop');
    });
    el.addEventListener('dragleave',function(e){ if(!el.contains(e.relatedTarget)) clear(); });
    el.addEventListener('drop',function(e){
      var files=e.dataTransfer&&e.dataTransfer.files;
      clear(); if(!files||!files.length) return;
      e.preventDefault(); e.stopPropagation();
      var f=mpDroppedFile(files);
      if(!f){ mpStatus('Archivo no compatible: arrastra un vídeo, audio o imagen.'); return; }
      mpOpenLocalFile(f);
      mpStatus((f.name||'Archivo local')+' · local · '+(files.length>1?'Abierto el primer archivo compatible. ':'')+'Solo en esta sesión; no se sube al catálogo.');
    });
  });
  window.addEventListener('dragend',clear);
}
function mpOpenLocalFile(f){
  if(!f) return;
  var url=URL.createObjectURL(f);
  if(MP.localUrl) try{ URL.revokeObjectURL(MP.localUrl); }catch(e){}
  MP.localUrl=url;
  var tipo=mpLocalFileKind(f)||'video';
  MP.local={mpTituloGenerado:!f.name,id:'local-'+Date.now(),titulo:f.name||'Archivo local',tipo:tipo,mime:f.type||'',url:url,tag:'local',local:true};
  if(!MP.open) openMedia(false);
  mpPlayLocal(MP.local);
}
function mpPlayLocal(rec){
  if(!rec||!rec.url) return;
  var et=rec.etiqueta||'local';
  MP.localPlaying=true;
  MP.playing=true; MP.paused=false;
  mpTitle((rec.titulo||'Archivo local')+' · '+et);
  qs('#mpTag').textContent='#'+et;
  mpStatus(rec.cargando||((rec.titulo||'Archivo local')+' · '+et));
  mpUpdatePos(); mpPaintList(); mpToggleIcon();
  if(rec.tipo==='imagen'){
    mpCancelSwap();
    mpShowImg(rec.url);
    mpLive(true);
    return;
  }
  mpLoadVideo(rec.url,{card:rec.cargando||'Abriendo archivo local…',onReady:function(){
    if(rec.inicio){ try{ mpVid().currentTime=rec.inicio; }catch(e){} rec.inicio=0; }
    mpTitle((rec.titulo||'Archivo local')+' · '+et);
    mpStatus((rec.titulo||'Archivo local')+' · '+et+(rec.stock?' · id '+rec.id:''));
    mpUpdatePos();
  }});
}
/* 12-dic-2026: al abrir una pieza del Stock, se sitúa en la playlist (la seleccionada) para que |◀ ▶| naveguen desde ella.
   Si no está en la playlist, se añade al final (MP.stockExtra). Sigue sonando como pieza del Stock. */
function mpStockSituar(id){
  if(MP.stockWant!==id||!MP.local||!MP.local.stock||String(MP.local.id)!==id) return;
  if(!MP.known) return;
  var list=mpPlaylist(), i, k=-1;
  for(i=0;i<list.length;i++) if(mpMismoId(list[i],id)){ k=i; break; }
  if(k<0){
    MP.stockExtra={mpTituloGenerado:!(MP.local&&MP.local.titulo)||!!MP.local.mpTituloGenerado,id:id,stockId:id,titulo:(MP.local&&MP.local.titulo)||('Pieza del Stock '+id),tipo:'video',duracion:0,url:(MP.local&&MP.local.url)||MP_STOCK+id+'/asset.mp4',tag:'stock'};
    list=mpPlaylist();
    for(i=0;i<list.length;i++) if(mpMismoId(list[i],id)){ k=i; break; }
  }
  if(k>=0){ MP.piece=k; MP.list=list; }
  MP.stockWant='';
  mpUpdatePos(); mpPaintList();
}
/* Reproducir una pieza del Stock de admira.studio por su id (Carlos, 11-dic-2026: el «Ver en Admira Media Player» del importador del
   Netscape). El fichero público es stock.admira.store/stock/<id>/asset.mp4 (CORS *, sin sesión); el título real sale de meta.json.
   Va como pieza suelta (igual que un archivo local): no toca la playlist oficial #AdmiraMediaPlayer ni las Descargas. */
var MP_STOCK='https://stock.admira.store/stock/';
function mpStockId(id){ id=String(id||'').trim(); return /^[A-Za-z0-9_-]{6,80}$/.test(id)?id:''; }
function mpMetaStockReintento(id,intento){
  return fetch(MP_STOCK+id+'/meta.json',{cache:'no-store'}).then(function(r){
    if(r.ok) return r.json();
    if(r.status===408||r.status===425||r.status===429||r.status>=500) throw new Error('meta '+r.status);
    return null;
  }).catch(function(e){
    if(intento>=3) throw e;
    return new Promise(function(resolve){setTimeout(resolve,1000*Math.pow(2,intento));}).then(function(){return mpMetaStockReintento(id,intento+1);});
  });
}
function mpPlayStock(id,info){
  id=mpStockId(id); if(!id) return false;
  info=info||{};
  mpRevokeLocal();
  var url=/^https:\/\/(api|stock)\.admira\.store\//.test(info.url||'')?info.url:MP_STOCK+id+'/asset.mp4';
  var rec={mpTituloGenerado:!info.titulo,id:id,titulo:String(info.titulo||('Pieza del Stock '+id)).slice(0,140),tipo:'video',mime:'video/mp4',url:url,inicio:Number(info.inicio)||0,tag:'stock',etiqueta:'Stock',local:true,stock:true,cargando:'Cargando del Stock de admira.studio · id '+id+'…'};
  MP.local=rec;
  if(!MP.open) openMedia(false); else focusWin(qs('#mpw'));
  if(PL.state==='play') pause();
  mpPlayLocal(rec);
  MP.stockWant=id;
  mpLoadTags(function(){ mpStockSituar(id); });
  try{
    var aplicarMeta=function(m){
      if(!m||MP.local!==rec) return;
      if(m.title){ rec.titulo=String(m.title).slice(0,140); rec.mpTituloGenerado=false; if(MP.stockExtra&&MP.stockExtra.id===id){ MP.stockExtra.titulo=rec.titulo; MP.stockExtra.mpTituloGenerado=false; } mpTitle(rec.titulo+' · Stock'); if(MP.mode==='video') mpStatus(rec.titulo+' · Stock · id '+id); mpPaintList(); }
    };
    mpMetaStockReintento(id,0).then(aplicarMeta).catch(function(){
      var esperas=[60000,120000,240000,300000];
      function diferir(n){
        if(n>=esperas.length||MP.local!==rec)return;
        var timer=setTimeout(function(){
          if(MP.local!==rec)return;
          mpMetaStockReintento(id,3).then(aplicarMeta).catch(function(){diferir(n+1);});
        },esperas[n]);
        if(timer&&typeof timer.unref==='function')timer.unref();
      }
      diferir(0);
    });
  }catch(e){}
  return true;
}
function mpImportar(){
  if(typeof NAP==='object') NAP.importar=true;
  if(typeof openNap==='function') openNap();
  if(typeof napTab==='function') napTab('search');
  mpStatus('Importar: busca en Napster (admira.studio) y elige un resultado');
}
function napImportarResult(){
  var r=NAP.results[NAP.sel]; if(!r) return;
  if(!r.url){ napDownload(); return; }
  r.tag=r.tag||napTagOf(r);
  rememberDescarga(r, r.tag);
  ensureDescargasFolder();
  syncDescargasFiles();
  if(!napEsVideo(r)) napEnsureTrack(r);
  if(PL.open) void refreshWinamp();
  if(typeof mpMergeDownloads==='function') mpMergeDownloads();
  openMediaFile({stockId:r.id,url:r.url,tag:r.tag,tipo:r.tipo,name:r.f||r.titulo,artist:r.artista,duration:r.duracion,size:r.size});
}
function mpPlayDownload(r){
  if(!r||!r.url) return;
  mpRestorePending=false;
  rememberDescarga(r, 'AdmiraMediaPlayer');
  ensureDescargasFolder(); syncDescargasFiles();
  var list=mpMergeDownloads(), i, k=String(r.id||r.stockId||r.url);
  for(i=0;i<list.length;i++){ if(mpPiezaClave(list[i])===k||String(list[i].id)===k||list[i].url===r.url){ MP.piece=i; break; } }
  openMedia(false);
  if(PL.state==='play') pause();
  MP.cur='AdmiraMediaPlayer';
  mpPlay();
}
function openMedia(autoplay){
  var w=qs('#mpw'); w.style.display='block'; MP.open=true;
  addTask('mpw',mpName(),'media',[w]); focusWin(w);
  mpTitle('admira.studio #'+'AdmiraMediaPlayer');
  mpLoadTags(function(){ mpMergeDownloads(); mpUpdatePos(); });
  mpUpdatePos();
  mpListRestaurar();
  if(autoplay){
    if(PL.state==='play') pause();
    if(!MP.playing||MP.paused) mpPlay();
  } else if(!MP.playing){
    mpCard(mpPlaylist().length?'Pulsa Reproducir para ver la playlist #AdmiraMediaPlayer.':'No hay vídeos descargados ni piezas con #AdmiraMediaPlayer.');
    mpStatus(mpPlaylist().length?('Lista: '+mpPlaylist().length+' vídeos · #AdmiraMediaPlayer'):'Sin vídeos. Descárgalos desde Napster.');
    mpToggleIcon();
  }
}
function closeMedia(){ mpExitFS(); mpHideList(); mpStop(); closeMpMenu(); mpRevokeLocal(); MP.open=false; qs('#mpw').style.display='none'; removeTask('mpw'); }
function mpTimeText(t){
  if(!isFinite(t)||t<0) return '--:--';
  t=Math.floor(t);
  var h=Math.floor(t/3600), m=Math.floor(t/60)%60, s=t%60;
  return (h?h+':'+String(m).padStart(2,'0'):String(m).padStart(2,'0'))+':'+String(s).padStart(2,'0');
}
function mpUpdateTime(){
  var el=qs('#mpTime'); if(!el) return;
  var v=mpVid(), d=mpSeekDuration();
  var text=d?mpTimeText(Math.max(0,Math.min(d,Number(v.currentTime)||0)))+' / '+mpTimeText(d):'--:-- / --:--';
  if(el.textContent!==text) el.textContent=text;
  mpEstadoSegmento();
}
var mpSegEstadoUltimo='';
function mpEstadoSegmento(){
  /* El segmento que suena cambia con la reproducción: se refresca la barra de estado solo cuando cambia. */
  var t=mpSegmentoActualTexto();
  if(t===mpSegEstadoUltimo) return;
  mpSegEstadoUltimo=t; mpPintarEstado();
}
function mpThumb(){
  if(!MP.open) return;
  mpUpdateTime(); mpAudioUI();
  var trk=qs('#mpw .mptrk'), thumb=qs('#mpThumb'), k=0, v=mpVid();
  if(MP.mode==='video'&&v&&v.duration&&isFinite(v.duration)&&v.duration>0) k=Math.max(0,Math.min(1,v.currentTime/v.duration));
  else if(MP.playing&&!MP.paused){ var R=CONFIG.mediaPlayer.rotateSeconds||60; k=((now()-MP.t0)/1000%R)/R; }
  mpSeekAria();
  mpUpdateTime();
  if(!MP.seek) thumb.style.left=Math.round(k*Math.max(0,(trk.offsetWidth-11)))+'px';
}
function mpSeekDuration(){
  var v=mpVid();
  return MP.mode==='video'&&!MP.swap&&v&&isFinite(v.duration)&&v.duration>0?v.duration:0;
}
function mpSeekAria(){
  var trk=qs('#mpw .mptrk'), d=mpSeekDuration(), v=mpVid();
  var t=d?Math.max(0,Math.min(d,Number(v.currentTime)||0)):0;
  trk.setAttribute('aria-disabled',d?'false':'true');
  trk.setAttribute('aria-valuemax',String(d));
  trk.setAttribute('aria-valuenow',String(t));
  trk.setAttribute('aria-valuetext',d?Math.floor(t)+' de '+Math.floor(d)+' segundos':'Posición no disponible');
}
function mpSeekKey(e){
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey) return;
  var d=mpSeekDuration(); if(!d) return;
  var t=Number(mpVid().currentTime)||0;
  if(e.key==='ArrowLeft'||e.key==='ArrowDown') t-=5;
  else if(e.key==='ArrowRight'||e.key==='ArrowUp') t+=5;
  else if(e.key==='Home') t=0;
  else if(e.key==='End') t=d;
  else return;
  e.preventDefault(); e.stopPropagation();
  mpSeekTo(Math.max(0,Math.min(d,t))/d);
}
function mpSeekRatio(e){
  var trk=qs('#mpw .mptrk'), r=trk.getBoundingClientRect(), w=Math.max(1,r.width-11);
  return Math.max(0,Math.min(1,(e.clientX-r.left-5)/w));
}
function mpSeekPreview(e){
  var tip=qs('#mpSeekTime'), trk=qs('#mpw .mptrk'), d=mpSeekDuration();
  tip.hidden=!d;
  if(!d) return;
  tip.textContent=mpTimeText(mpSeekRatio(e)*d);
  var x=5+mpSeekRatio(e)*Math.max(0,trk.clientWidth-11), half=tip.offsetWidth/2;
  tip.style.left=Math.max(half,Math.min(trk.clientWidth-half,x))+'px';
}
function mpSeekTo(k){
  if(!mpSeekDuration()) return;
  k=Math.max(0,Math.min(1,k));
  var v=mpVid(), thumb=qs('#mpThumb'), trk=qs('#mpw .mptrk');
  thumb.style.left=Math.round(k*Math.max(0,(trk.offsetWidth-11)))+'px';
  if(MP.mode==='video'&&v&&v.duration&&isFinite(v.duration)&&v.duration>0){
    try{ v.currentTime=k*v.duration; }catch(e){}
    var t=Math.round(v.currentTime), d=Math.round(v.duration);
    mpStatus((MP.paused?'En pausa · ':'')+t+' / '+d+' s · '+mpTag());
    mpUpdateTime();
  }
  mpSeekAria();
  mpUpdateTime();
}
/* Mando remoto de admira.tv a pantalla completa. */
var mpMandoAdapter={
 active:function(){
   if(!MP.open||!mpIsFs())return false;
   var fs=mpFsEl();
   if(fs&&(fs.tagName==='VIDEO'))return false;
   var others=['ssLey','ssTv','ssPlaylist'];
   for(var i=0;i<others.length;i++){
     var o=document.getElementById(others[i]);
     if(o&&o.style.display&&o.style.display!=='none'&&!o.classList.contains('xo-solo-previo'))return false;
   }
   return true;
 },
 host:function(){
   var fs=mpFsEl(),st=qs('#mpStage'),w=qs('#mpw');
   if(fs===w&&w)return w.contains(st)?st:w;
   return st;
 },
 surfaces:function(){return [qs('#mpStage'),mpFsEl()===qs('#mpw')?qs('#mpw'):null];},
 opened:function(){if(!mpLocalPending)mpPrefetchLocal();},
 state:function(){
   var list=mpPlaylist(),idx=MP.localPlaying?(MP.local&&MP.local.stock?mpStockIdx(list):-1):MP.piece;
   var p=MP.localPlaying?MP.local:(MP.list[MP.piece]||list[MP.piece]||null);
   var extras={},tags=[];
   function addTag(x){
     if(Array.isArray(x)){x.forEach(addTag);return;}
     if(typeof x!=='string'||!x.trim())return;
     var y=x.trim();if(y.charAt(0)!=='#')y='#'+y;
     if(tags.indexOf(y)<0)tags.push(y);
   }
   function collect(x){
     if(!x)return;
     addTag(x.tag);addTag(x.tags);addTag(x.hashtags);addTag(x.etiquetas);
     ['artista','artist','descripcion','description','miniatura','thumb','thumbnail','poster'].forEach(function(k){
       if(!extras[k]&&typeof x[k]==='string'&&x[k])extras[k]=x[k];
     });
   }
   collect(p);
   if(p&&!(MP.localPlaying&&p.local&&!p.stock)){
     (MP.tagsCache||[]).forEach(function(t){
       if(!t||!Array.isArray(t.piezas))return;
       t.piezas.forEach(function(x){
         if(x&&((p.id&&x.id&&String(p.id)===String(x.id))||(p.url&&p.url===x.url)||(p.stockId&&x.id&&String(p.stockId)===String(x.id)))){
           collect(x);addTag(t.tag);
         }
       });
     });
   }
   var current=p?Object.assign({},p,extras):{};
   var v=mpVid(),d=mpSeekDuration(),elapsed=0;
   if(MP.mode==='video'&&v&&!mpLocalPending&&!MP.swap)elapsed=Number(v.currentTime)||0;
   if(!d&&p)d=mpDurDe(p);
   var pname=typeof plSelected==='function'?plSelected():'win95';
   var playlistName;
   if(MP.localPlaying&&!(MP.local&&MP.local.stock))playlistName=MP.local&&MP.local.etiqueta?MP.local.etiqueta:'local';
   else if(typeof __w95.plNombre==='function')playlistName=__w95.plNombre(pname);
   else playlistName=mpNombreLista(pname);
   var muted=!!__w95.SYSVOL.muted||!!(MP.mode==='video'&&v&&v.getAttribute('src')&&v.muted);
   return {
     current:current,items:list,index:list.length&&idx>=0&&idx<list.length?idx:-1,
     playlist:playlistName,tags:tags,duration:d,elapsed:elapsed,
     seekable:!!mpSeekDuration()&&!mpLocalPending,
     image:MP.mode==='image',channel:MP.mode==='iframe',audio:MP.mode!=='iframe',
     playing:!!(MP.playing&&!MP.paused),muted:muted,volume:Number(__w95.SYSVOL.v)||0,
     thumbnail:current.miniatura||current.thumb||current.thumbnail||current.poster||(MP.mode==='image'?current.url:'')||(v&&v.poster)||'',
     media:MP.mode==='image'?qs('#mpImg'):MP.mode==='video'&&!mpLocalPending&&!MP.swap?v:null
   };
 },
 prev:function(){mpSkip(-1);},
 next:function(){mpSkip(1);},
 goto:function(i){MP.localPlaying=false;MP.segmento=null;mpGoTo(i);},
 play:function(){
   if(MP.mode==='image'){MP.playing=!(MP.playing&&!MP.paused);MP.paused=!MP.playing;mpToggleIcon();return;}
   mpTogglePlay();
 },
 mute:function(){
   if(MP.mode==='iframe')return;
   var v=mpVid(),muted=!!__w95.SYSVOL.muted||!!(MP.mode==='video'&&v&&v.muted);
   __w95.SYSVOL.muted=!muted;
   if(!__w95.SYSVOL.muted&&!(__w95.SYSVOL.v>0))__w95.SYSVOL.v=.5;
   applySysVol();mpApplyVol();
 },
 volume:function(n){
   if(MP.mode==='iframe')return;
   if(n>0&&__w95.SYSVOL.muted)__w95.SYSVOL.muted=false;
   mpSetVolume(n);mpApplyVol();
 },
 seek:function(k){if(!mpLocalPending)mpSeekTo(k);},
 exit:function(){mpExitFS();}
};
function wireMando(){
 if(mpMando())mpMando().register(mpMandoAdapter);
}

function wireMedia(){
 wireMando();
  window.addEventListener('keydown',mpKeydown,true);
  qs('#mpStage').title='F: pantalla completa · Esc: salir · Espacio: reproducir/pausar · ←/→: 5 segundos · M: silenciar';
  qs('#mpMax').title='Pantalla completa (F · Esc para salir)';
  qs('#mpMax').setAttribute('aria-keyshortcuts','f');
  qs('#mpVolume').addEventListener('input',function(){ mpSetVolume(this.value); });
  qs('#mpMute').addEventListener('click',mpToggleMute);
  qs('#mpT').textContent=mpName(); qs('#mpTag').textContent=mpTag();
  var g={mpPlay:TP.bPlay,mpStop:TP.bStop,mpPrev:TP.bPrev,mpNext:TP.bNext,mpEject:TP.bEject};
  Object.keys(g).forEach(function(id){ qs('#'+id).innerHTML='<svg viewBox="0 0 9 9"><path d="'+g[id]+'"/></svg>'; });
  qs('#mpPlay').title='Reproducir'; qs('#mpStop').title='Detener';
  qs('#mpPrev').title='Anterior'; qs('#mpNext').title='Siguiente';
  qs('#mpEject').title='Lista de reproducción'; qs('#mpEject').setAttribute('aria-pressed','false');
  qs('#mpPlay').addEventListener('click',function(e){ e.stopPropagation(); mpTogglePlay(); });
  qs('#mpStop').addEventListener('click',function(e){ e.stopPropagation(); mpStop('Detenido'); });
  qs('#mpPrev').addEventListener('click',function(e){ e.stopPropagation(); mpPrevPiece(); });
  qs('#mpNext').addEventListener('click',function(e){ e.stopPropagation(); mpNextPiece(); });
  qs('#mpEject').addEventListener('click',function(e){ e.stopPropagation(); mpToggleList(); });
  qs('#mpList').addEventListener('keydown',mpListKey);
  qs('#mpList').addEventListener('click',function(e){
    var it=e.target.closest('.it'); if(!it) return;
    e.stopPropagation();
    if(e.detail>1)return;
    mpListElegir(it,e);
  });
  qs('#mpList').addEventListener('dblclick',function(e){
    var it=e.target.closest('.it'); if(!it) return;
    e.stopPropagation(); e.preventDefault();
    mpListReproducir(it);
  });
  qs('[data-close="mpw"]').addEventListener('click',closeMedia);
  qs('[data-min="mpw"]').addEventListener('click',function(){ if(mpIsFs()) mpExitFS(); minimize('mpw'); });
  qs('#mpMax').addEventListener('click',function(e){ e.stopPropagation(); mpToggleFS(); });
  /* t1395u: doble clic en la barra maximiza o restaura (lo hace wireWinChrome → winToggleMax).
     Un clic simple no maximiza, para poder arrastrar. El □ es pantalla completa sin marco. */
  qs('#mpw .tb').addEventListener('dblclick',function(){ MP.max=qs('#mpw').classList.contains('max'); mpUpdatePos(); });
  qs('#mpw .mpv').addEventListener('dblclick',function(e){ e.preventDefault(); e.stopPropagation(); if(!mpListOpen()) mpToggleFS(); });
  var trk=qs('#mpw .mptrk');
  trk.addEventListener('keydown',mpSeekKey);
  trk.addEventListener('pointerdown',function(e){
    if(e.button!==0||!mpSeekDuration()) return;
    e.preventDefault(); e.stopPropagation(); MP.seek=true;
    mpSeekPreview(e);
    try{ trk.setPointerCapture(e.pointerId); }catch(err){}
    mpSeekTo(mpSeekRatio(e));
  });
  trk.addEventListener('pointermove',function(e){ mpSeekPreview(e); if(MP.seek) mpSeekTo(mpSeekRatio(e)); });
  trk.addEventListener('pointerleave',function(){ if(!MP.seek) qs('#mpSeekTime').hidden=true; });
  function endSeek(e){ if(!MP.seek) return; MP.seek=false; qs('#mpSeekTime').hidden=true; try{ trk.releasePointerCapture(e.pointerId); }catch(err){} }
  trk.addEventListener('pointerup',endSeek); trk.addEventListener('pointercancel',endSeek); trk.addEventListener('lostpointercapture',endSeek);
  function mpWireVid(v){
    if(!v||v._mpWired) return; v._mpWired=true;
    ['timeupdate','durationchange','loadedmetadata','emptied','seeked'].forEach(function(event){ v.addEventListener(event,function(){ if(v===mpVid()) mpUpdateTime(); }); });
    v.addEventListener('playing',function(){
      if(!MP.open||v!==mpVid()) return;
      MP.playing=true; MP.paused=false; mpToggleIcon();
      if(MP.localPlaying){ mpStatus((MP.local&&MP.local.titulo?MP.local.titulo+' · ':'')+((MP.local&&MP.local.etiqueta)||'local')+(MP.local&&MP.local.stock?' · id '+MP.local.id:'')); mpUpdatePos(); return; }
      var piece=MP.list[MP.piece];
      mpTitle((piece&&piece.titulo?piece.titulo+' · ':'')+'admira.tv '+mpTag());
      var pos=mpPosText();
      mpStatus((piece&&piece.titulo?piece.titulo+' · ':'')+mpTag()+(pos?' · '+pos:'')+' · desde admira.studio');
      mpUpdatePos();
    });
    v.addEventListener('pause',function(){
      if(!MP.open||MP.seek||v!==mpVid()) return;
      if(!MP.playing&&MP.paused) mpStatus('En pausa');
    });
    v.addEventListener('ended',function(){ if(v!==mpVid()) return; if(MP.segmento&&MP.segmento.video===v){mpSeguienteSegmento(true);return;} if(MP.localPlaying){ mpStop('Detenido'); return; } mpNextPiece(true); });
    v.addEventListener('error',function(){
      if(!MP.open||(MP.swap&&MP.swap.next===v)) return;
      if(v!==mpVid()) return;
      mpLive(false); mpCard('No se pudo cargar el vídeo'); mpStatus('Error de reproducción · '+(MP.localPlaying?'local':mpTag()));
    });
  }
  MP.wireVid=mpWireVid;
  mpAllVids().forEach(mpWireVid);
  window.addEventListener('message',function(e){
    if(!e.data||e.data.source!=='admira-tv-canal') return;
    if(!/^https:\/\/(www\.)?admira\.tv$/.test(e.origin)) return;
    if(MP.playing&&!MP.live&&MP.mode==='iframe'){ mpLive(true); mpStatus('En directo desde admira.tv · '+mpTag()+' (admira.studio)'); }
  });
  function mpOnFsChange(){
    if(mpApiFS()||mpVidWebkitFS()){ MP.apiFsOnce=true; mpUpdatePos(); return; }
    /* En Firefox Esc cierra el Fullscreen API y a menudo no llega el keydown.
       Si la API sí llegó a entrar, al salir hay que quitar también el overlay CSS. */
    if(MP.apiFsOnce || !MP.wantFs){
      MP.apiFsOnce=false; MP.wantFs=false;
      if(mpInCssFS()||document.documentElement.classList.contains('mp-fs-on')) mpCssFS(false);
    }
    mpUpdatePos();
    setTimeout(mpListRestaurar,0);
  }
  document.addEventListener('fullscreenchange',mpOnFsChange);
  document.addEventListener('webkitfullscreenchange',mpOnFsChange);
  document.addEventListener('mozfullscreenchange',mpOnFsChange);
  mpAllVids().forEach(function(vid){
    vid.addEventListener('webkitbeginfullscreen',mpUpdatePos);
    vid.addEventListener('webkitendfullscreen',function(){ mpUpdatePos(); });
  });
  mpWireMenu();
  mpWireFileDrop();
  qs('#mpFile').addEventListener('change',function(){
    var f=this.files&&this.files[0]; this.value='';
    if(f) mpOpenLocalFile(f);
  });
  document.addEventListener('mousedown',function(e){
    var m=qs('#mp-menu'), bar=qs('#mp-menubar');
    if(!m||m.hidden) return;
    if(m.contains(e.target)||(bar&&bar.contains(e.target))) return;
    closeMpMenu();
  },true);
  window.addEventListener('keydown',function(e){
    if(e.key!=='Escape') return;
    if(mpIsFs()){ mpExitFS(); e.preventDefault(); e.stopPropagation(); }
  },true);
  setInterval(mpThumb,250);
  mpLoadTags(function(){ mpUpdatePos(); mpPaintList(); }); setInterval(function(){ MP.tagsAt=0; MP.playlist=null; mpLoadTags(function(){ if(MP.open){ mpUpdatePos(); mpPaintList(); } }); },60000);
  mpToggleIcon(); mpUpdatePos();
}
/* XpaceOS pide la pieza que se va a arrastrar: una fila de la playlist o la pieza actual. */
document.addEventListener('admira-mp-pieza',function(e){
  var det=e.detail; if(!det||typeof det!=='object')return;
  var list=mpPlaylist(), p=null;
  if(det.fila==='local')p=MP.local;
  else if(typeof det.fila==='number')p=list[det.fila]||null;
  else if(MP.localPlaying&&MP.local)p=MP.local;
  else p=list[MP.piece>=0&&MP.piece<list.length?MP.piece:0]||null;
  det.pieza=p;
  det.duplicarDuraciones=true;
  var conDur=function(x){
    if(!x)return x;
    var c={};for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))c[k]=x[k];
    var dur=mpDurDe(x);if(dur>0)c.duracion=dur;
    return c;
  };
  det.previo=conDur(p);
  if(det.toda){
    det.lista=list.slice();
    det.tag=String(typeof plSelected==='function'?plSelected():'win95');
    det.titulo='Playlist '+(det.tag==='win95'?'Win95':'#'+det.tag);
  }else if(typeof det.fila==='number'&&p&&mpListSel.length>1&&mpListSel.indexOf(mpPiezaClave(p))>=0){
    det.lista=list.filter(function(x){return mpListSel.indexOf(mpPiezaClave(x))>=0;});
    det.titulo='Selección';
  }
  det.previos=(Array.isArray(det.lista)?det.lista:(p?[p]:[])).map(conDur);
});
/* marcador no duplicado */
/* Segmentador de vídeos largos del Admira Media Player, igual que Winamp (Carlos, 1-ene-2027):
   un clic en un segmento salta a su inicio y el vídeo sigue entero; la barra de estado dice el segmento que suena. */
function mpEnSeg(){
  try{
    if(window.AdmiraIdioma&&typeof window.AdmiraIdioma.lang==='function') return String(window.AdmiraIdioma.lang()).slice(0,2)==='en';
    return String(localStorage.getItem('admiranext_expert_lang')||localStorage.getItem('xtanco_lang')||document.documentElement.lang||'es').slice(0,2)==='en';
  }catch(e){ return false; }
}
function mpSaltarSegmento(d){
  if(!Array.isArray(d.segmentos)||!d.segmentos.length)return;
  var list=mpPlaylist(),i=list.findIndex(function(p){return mpIdStock(p)===d.id;});
  if(i<0)return;
  var k=Math.max(0,Math.min(d.segmentos.length-1,Number(d.indice)||0)),seg=d.segmentos[k];
  var indice={id:d.id,lista:d.segmentos};
  var actual=mpVid(),p=list[i],url=p&&mpSafeUrl(p.url);
  if(!url)return;
  var playing=MP.list[MP.piece];
  MP.segmento=null;
  if(actual&&MP.mode==='video'&&!MP.localPlaying&&!MP.swap&&playing&&mpIdStock(playing)===d.id&&actual.getAttribute('src')&&actual.readyState>=1){
    MP.piece=i;MP.list=list;MP.playing=true;MP.paused=false;
    try{actual.currentTime=seg.inicio;}catch(e2){}
    actual.play().catch(function(){});
  }else{
    mpRestorePending=false;MP.localPlaying=false;MP.list=list;MP.piece=i;MP.t0=now();
    MP.playing=true;MP.paused=false;MP.mode='video';
    clearTimeout(MP.timer);clearTimeout(MP.timer2);
    mpLoadVideo(url,{card:mpEnSeg()?'Loading segment…':'Cargando segmento…',onReady:function(){
      var v=mpVid();
      try{ if(v) v.currentTime=seg.inicio; }catch(e3){}
      mpUpdateTime();
    }});
    var poner=function(){ var v=mpVid(); if(!v)return; var f=function(){ try{ v.currentTime=seg.inicio; }catch(e4){} mpUpdateTime(); }; if(v.readyState>=1) f(); else v.addEventListener('loadedmetadata',f,{once:true}); };
    setTimeout(poner,0);
  }
  MP.indiceSeg=indice;
  mpToggleIcon();mpPaintList();mpUpdateTime();
  mpPintarEstado();
}
function mpSegmentoActualTexto(){
  var actual0=MP.localPlaying?(MP.local&&MP.local.stock?MP.local:null):(MP.list&&MP.list[MP.piece]);
  var id0=actual0?mpIdStock(actual0):'';
  var pub=null; try{ pub=window.AdmiraMpIndices&&id0?window.AdmiraMpIndices[id0]:null; }catch(e){}
  var ix=pub&&pub.length>=2?{id:id0,lista:pub}:MP.indiceSeg; if(!ix||!ix.lista||ix.lista.length<2) return '';
  if(MP.segmento) return '';
  var actual=MP.localPlaying?(MP.local&&MP.local.stock?MP.local:null):(MP.list&&MP.list[MP.piece]);
  if(!actual||MP.mode!=='video'||mpIdStock(actual)!==ix.id) return '';
  var v=mpVid(); if(!v||!isFinite(v.currentTime)) return '';
  var t=v.currentTime, k=-1;
  for(var j=0;j<ix.lista.length;j++){ if(t+0.25>=Number(ix.lista[j].inicio)) k=j; else break; }
  if(k<0) return '';
  var list=mpPlaylist(), i=list.findIndex(function(p){return mpIdStock(p)===ix.id;});
  return (mpEnSeg()?'Segment ':'Segmento ')+(i>=0?(i+1)+'.':'')+(k+1)+' · '+ix.lista[k].titulo;
}
window.addEventListener('admira:languagechange',function(){
  if(!MP.stBase&&!mpResumenLista()){
    var inicial=qs('#mpSt');
    if(inicial&&(inicial.textContent==='Listo'||inicial.textContent==='Ready')) inicial.textContent=mpEnSeg()?'Ready':'Listo';
    return;
  }
  mpPintarEstado();
});

/* Segmentos: la misma fuente que el índice de Winamp. */
function mpIdStock(p){
  if(!p)return '';
  var u=String(p.url||''),m=u.match(/^https:..(?:stock[.]admira[.]store[/]stock[/]|api[.]admira[.]store[/]stock[/]asset[/])([A-Za-z0-9][A-Za-z0-9_-]{2,79})(?:[/?#]|$)/i);
  if(m)return m[1];
  if(/^(blob:|file:|data:)/i.test(u))return '';
  return String(p.stockId||p.id||'').replace(/^(stock-|default:)/,'');
}
function mpSeguienteSegmento(terminado){
  var sg=MP.segmento,v=mpVid();
  if(!sg||!sg.listo||!v||v!==sg.video)return;
  var actual=sg.lista[sg.i],fin=actual.fin!=null?Number(actual.fin):(isFinite(v.duration)?v.duration:0);
  if(!terminado&&(!fin||v.currentTime<fin-0.04)){
    if(!v.seeking&&v.currentTime<actual.inicio-0.35){try{v.currentTime=actual.inicio;}catch(e){}}
    return;
  }
  if(v.seeking&&!terminado)return;
  sg.i=(sg.i+1)%sg.lista.length;
  var nuevo=sg.lista[sg.i];
  try{v.currentTime=nuevo.inicio;if(MP.playing&&!MP.paused&&v.paused)v.play().catch(function(){});}catch(e){}
  mpStatus('Segmento · '+nuevo.titulo);
}
var mpSegTimer=setInterval(function(){
  if(!MP.segmento)return;
  var sg=MP.segmento,v=mpVid();
  if(!MP.open){MP.segmento=null;return;}
  if(!sg.listo)return;
  if(v!==sg.video){
    // Durante el cambio de vídeo, el anterior puede seguir visible un instante.
    if(!MP.swap&&Date.now()-sg.at>3000)MP.segmento=null;
    return;
  }
  if(!MP.playing||MP.paused||MP.seek)return;
  mpSeguienteSegmento(false);
},100);
if(mpSegTimer&&mpSegTimer.unref)mpSegTimer.unref();

document.addEventListener('admira-mp-lista',function(e){
  var d=e.detail;if(!d)return;
  d.lista=mpPlaylist();
  d.durs=d.lista.map(function(p){return mpDurDe(p);});
  d.sonando=MP.segmento&&MP.segmento.lista[MP.segmento.i]?MP.segmento.lista[MP.segmento.i].clave:'';
  var actual=MP.localPlaying?(MP.local&&MP.local.stock?MP.local:null):(MP.list&&MP.list[MP.piece]);
  var vv=mpVid();
  d.actualId=actual&&MP.mode==='video'?mpIdStock(actual):'';
  d.tiempo=vv&&isFinite(vv.currentTime)?vv.currentTime:NaN;
  d.reproduciendo=!!(MP.open&&MP.playing&&!MP.paused&&d.actualId);
});
document.addEventListener('admira-mp-segmento',function(e){
  var d=e.detail;if(!d)return;
  if(d.accion==='seleccionar'){mpListSel=[];mpListAnchor=null;mpListMarcar();return;}
  if(d.accion==='saltar'){ mpSaltarSegmento(d); return; }
  if(d.accion!=='reproducir'||!Array.isArray(d.segmentos)||!d.segmentos.length)return;
  var list=mpPlaylist(),i=list.findIndex(function(p){return mpIdStock(p)===d.id;});
  if(i<0)return;
  var sg={lista:d.segmentos,i:0,listo:false,video:null,at:Date.now()};
  var actual=mpVid(),p=list[i],url=p&&mpSafeUrl(p.url);
  if(!url)return;
  var playing=MP.list[MP.piece];
  if(actual&&MP.mode==='video'&&!MP.localPlaying&&!MP.swap&&playing&&mpIdStock(playing)===d.id&&actual.getAttribute('src')&&actual.readyState>=1){
    MP.piece=i;MP.list=list;MP.playing=true;MP.paused=false;
    MP.segmento=sg;sg.video=actual;sg.listo=true;
    actual.loop=false;
    try{actual.currentTime=sg.lista[0].inicio;}catch(e2){}
    actual.play().catch(function(){});
  }else{
    mpRestorePending=false;MP.localPlaying=false;MP.list=list;MP.piece=i;MP.t0=now();
    MP.playing=true;MP.paused=false;MP.mode='video';
    clearTimeout(MP.timer);clearTimeout(MP.timer2);
    mpLoadVideo(url,{card:'Cargando segmento…',segmento:sg,onReady:function(){mpUpdateTime();}});
  }
  mpTitle(sg.lista[0].titulo+' · admira.tv');
  mpStatus('Segmento · '+sg.lista[0].titulo);
  mpToggleIcon();mpPaintList();
});

/* Idioma de toda la interfaz del Admira Media Player (Carlos, 1-ene-2027).
   Solo textos de la interfaz: los títulos del contenido y los hashtags se conservan.
   Al volver a español se repone exactamente el texto original. */
var MP_UI_EN=Object.assign({},MP_ESTADO_EN,{
 'Pulsa Reproducir para ver la playlist #AdmiraMediaPlayer.':'Press Play to see the #AdmiraMediaPlayer playlist.',
 'No hay vídeos descargados ni piezas con #AdmiraMediaPlayer.':'There are no downloaded videos or items with #AdmiraMediaPlayer.',
 'REPRODUCIENDO':'PLAYING','EN DIRECTO':'LIVE','SIN SEÑAL':'NO SIGNAL',
 'Lista de reproducción':'Playlist','Cerrar lista de reproducción':'Close playlist',
 'Cerrar':'Close','Arrastra para emitir toda la lista en bucle':'Drag to broadcast the entire playlist on a loop',
 'Cambiar alto de la lista de reproducción':'Resize playlist height','Arrastra para cambiar el alto':'Drag to change the height',
 'Playlist · flechas para navegar, Intro para reproducir, Escape para cerrar':'Playlist · arrow keys to navigate, Enter to play, Escape to close',
 'No hay contenidos (0/0)':'No content (0/0)','Imagen':'Image','Ocultar lista':'Hide playlist',
 'Pausa':'Pause','Reproducir':'Play','Detener':'Stop','Anterior':'Previous','Siguiente':'Next',
 'Mudo':'Muted','Sonido':'Sound','Activar sonido':'Unmute','Silenciar':'Mute','Volumen':'Volume',
 'Pantalla completa':'Full screen','Pantalla completa (F · Esc para salir)':'Full screen (F · Esc to exit)',
 'Arrastra aquí un vídeo, audio o imagen local para abrirlo':'Drag a local video, audio file or image here to open it',
 'F: pantalla completa · Esc: salir · Espacio: reproducir/pausar · ←/→: 5 segundos · M: silenciar':'F: full screen · Esc: exit · Space: play/pause · ←/→: 5 seconds · M: mute',
 'Posición: ←/→ 5 s, Inicio y Fin':'Position: ←/→ 5 s, Home and End',
 'Posición de reproducción':'Playback position','Posición no disponible':'Position unavailable',
 'Tiempo transcurrido y duración':'Elapsed time and duration',
 'Redimensionar':'Resize','Minimizar':'Minimize','Maximizar':'Maximize','Restaurar':'Restore',
 'Esperando contenidos de admira.studio…':'Waiting for content from admira.studio…',
 'Cargando…':'Loading…','No se pudo cargar el vídeo':'Could not load the video',
 'Sintonizando el canal…':'Tuning to the channel…','Abriendo archivo local…':'Opening local file…',
 'Abrir...':'Open...','Importar...':'Import...','Propiedades':'Properties','Salir':'Exit',
 'Ir a tiempo...':'Go to time...','Repetir vídeo':'Repeat video','Copiar enlace de la pieza':'Copy item link',
 'Solo vídeos con enlace público; no archivos locales ni canales':'Only videos with a public link; not local files or channels',
 'Ajustar (pieza completa)':'Fit (entire item)','Llenar (recorta bordes)':'Fill (crops edges)',
 'Doble (200 %)':'Double (200 %)','El canal controla su escala':'The channel controls its own scale',
 'AdmiraNeXT05 · Todos (los 7 a la vez)':'AdmiraNeXT05 · All (7 at once)',
 'Solo vídeo o imagen del Stock que esté sonando':'Only a Stock video or image that is currently playing',
 'Atajos de teclado...':'Keyboard shortcuts...','Acerca de Admira Media Player...':'About Admira Media Player...',
 'Propiedades · Admira Media Player':'Properties · Admira Media Player',
 'Atajos · Admira Media Player':'Shortcuts · Admira Media Player',
 'Aceptar':'OK','Cancelar':'Cancel','Ir':'Go','Ir a tiempo':'Go to time',
 'Posición (segundos, mm:ss o h:mm:ss):':'Position (seconds, mm:ss or h:mm:ss):',
 'La pieza cambió. Cierra y vuelve a abrir Ir a tiempo.':'The item changed. Close and reopen Go to time.',
 'No hay ninguna pieza abierta.':'No item is open.',
 'Abra un archivo o reproduzca una pieza de la lista.':'Open a file or play an item from the playlist.',
 'No disponible':'Not available','No aplica (imagen fija)':'Not applicable (still image)',
 'En directo (sin duración fija)':'Live (no fixed duration)','No aplica (audio)':'Not applicable (audio)',
 'El canal integrado no expone sus metadatos.':'The embedded channel does not expose its metadata.',
 'Datos disponibles al abrir este cuadro. Si la pieza está cargando, ciérrelo y vuelva a abrirlo.':'Data available when this window was opened. If the item is loading, close this window and open it again.',
 'Con Admira Media Player activo y el foco fuera de botones, campos, menús y listas:':'With Admira Media Player active and focus outside buttons, fields, menus and lists:',
 'F: entrar o salir de pantalla completa.':'F: enter or exit full screen.',
 'Esc: salir de pantalla completa.':'Esc: exit full screen.',
 'Espacio: reproducir o pausar.':'Space: play or pause.',
 'M: silenciar o activar sonido en audio, vídeo e imágenes.':'M: mute or unmute audio, video and images.',
 '← / →: retroceder o avanzar 5 segundos en audio y vídeo con duración conocida.':'← / →: skip back or forward 5 seconds in audio and video with a known duration.',
 'En la lista: ↑ / ↓, Inicio y Fin para elegir; Intro o Espacio para reproducir; Esc para cerrarla.':'In the playlist: ↑ / ↓, Home and End to choose; Enter or Space to play; Esc to close it.',
 'Los canales integrados pueden capturar las teclas: usa el botón □ para ampliar y Esc para salir.':'Embedded channels may capture keyboard input: use the □ button to expand and Esc to exit.',
 'Arrastra para enviar la pieza actual a una pantalla de XpaceOS':'Drag to send the current item to an XpaceOS screen',
 'Sin conexión con admira.live.':'No connection to admira.live.',
 'Esta pantalla no tiene un player de admira.tv en Planeta.':'This screen does not have an admira.tv player in Planet.',
 'Solo se pueden enviar contenidos del Stock de admira.tv. Los archivos locales no están en el Stock.':'Only content from admira.tv Stock can be sent. Local files are not in Stock.',
 'La lista contiene archivos locales o contenidos que no están en el Stock de admira.tv. No se ha enviado.':'The playlist contains local files or content that is not in the admira.tv Stock. Nothing was sent.',
 'Se pueden enviar como máximo 100 contenidos en una playlist.':'A maximum of 100 items can be sent in a playlist.',
 'Se pueden enviar como máximo 100 segmentos.':'A maximum of 100 segments can be sent.',
 'Necesitas una sesión con permiso para mandar a los players.':'You need a session with permission to send to the players.',
 'No se pudo enviar el contenido.':'Could not send the content.',
 'Enviando':'Sending','Enviado':'Sent','Descargando':'Downloading','Recibido':'Received',
 'Enviado; no se pudo guardar el seguimiento del acuse':'Sent; could not save acknowledgement tracking',
 'La sesión ya no tiene permiso':'The session no longer has permission',
 'No se recibió confirmación final del player':'No final confirmation was received from the player',
 'Suelta sobre una pantalla de XpaceOS':'Drop onto an XpaceOS screen'
});
Object.assign(MP_UI_EN,{"Segmentos no válidos": "Invalid segments", "La playlist debe contener entre 1 y 100 contenidos del Stock de admira.tv.": "The playlist must contain between 1 and 100 items from admira.tv Stock.", "Solo se pueden enviar contenidos del Stock de admira.tv.": "Only content from admira.tv Stock can be sent.", "La selección contiene pantallas no válidas.": "The selection contains invalid screens.", "Espera un momento antes de otra orden.": "Wait a moment before sending another command.", "No se pudieron comprobar varias piezas de la playlist en el Stock.": "Could not check several playlist items in Stock.", "Esta pieza no está en el Stock de admira.tv o el Stock no responde.": "This item is not in admira.tv Stock, or Stock is not responding.", "Esta pieza no se puede emitir en un player de admira.tv.": "This item cannot be broadcast on an admira.tv player.", "Este vídeo no contiene el segmento elegido. No se ha enviado.": "This video does not contain the selected segment. Nothing was sent.", "No hay un player de admira.tv emitiendo en esta pantalla": "No admira.tv player is broadcasting on this screen", "Esperando acuse del player": "Waiting for acknowledgement from the player", "El player rechazó la orden; comprueba que admira.tv esté actualizado": "The player rejected the command; check that admira.tv is up to date", "No se pudo descargar o emitir; sigue el contenido anterior": "Could not download or broadcast; previous content continues", "Otra orden sustituyó a esta": "Another command replaced this one", "Emitiendo; ya estaba descargado": "Broadcasting; already downloaded", "Descargado y emitido": "Downloaded and broadcast", "Orden recibida por el player": "Command received by the player", "El player no confirmó la orden": "The player did not confirm the command", "La cola de órdenes no aceptó el envío": "The command queue did not accept the transmission", "Cola de órdenes de admira.tv no disponible": "admira.tv command queue unavailable", "El Stock de admira.tv no responde.": "admira.tv Stock is not responding.", "admira.tv no responde": "admira.tv is not responding", "Confirmado por el player": "Confirmed by the player", "Ejecutada por el player": "Executed by the player", "El player rechazó la orden": "The player rejected the command"});
var MP_MENU_EN={
 archivo:'<u>F</u>ile',edicion:'<u>E</u>dit',dispositivo:'<u>D</u>evice',
 escala:'<u>S</u>cale',enviar:'Se<u>n</u>d',ayuda:'Hel<u>p</u>'
};

function mpUiTiene(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
function mpUiTitulo(t){
 /* Traduce únicamente etiquetas de la interfaz que preceden a un título; el título queda intacto. */
 var m=/^(Reproduciendo: |Reproduciendo · |Anterior: |Anterior · |Siguiente: |Siguiente · |Sintonizando |Cambiando a )([\s\S]*)$/.exec(t);
 if(!m)return null;
 var pref={'Reproduciendo: ':'Playing: ','Reproduciendo · ':'Playing · ','Anterior: ':'Previous: ','Anterior · ':'Previous · ','Siguiente: ':'Next: ','Siguiente · ':'Next · ','Sintonizando ':'Tuning to ','Cambiando a ':'Switching to '};
 return pref[m[1]]+m[2];
}
function mpUiLinea(s){
 var m;
 if(mpUiTiene(MP_UI_EN,s))return MP_UI_EN[s];
 if((m=/^Toda la playlist \((\d+)\)$/.exec(s)))return 'Entire playlist ('+m[1]+')';
 if((m=/^Lista de reproducción · ([\s\S]*)$/.exec(s)))return 'Playlist · '+m[1];
 if((m=/^Volumen (\d+) %$/.exec(s)))return 'Volume '+m[1]+' %';
 if((m=/^(\d+) de (\d+) segundos$/.exec(s)))return m[1]+' of '+m[2]+' seconds';
 if((m=/^(✓ )?Velocidad ([\d,]+)×( \(normal\))?$/.exec(s)))return (m[1]||'')+'Speed '+m[2].replace(',','.')+'×'+(m[3]||'');
 if((m=/^AdmiraNeXT05 · Ventilador (\d+)$/.exec(s)))return 'AdmiraNeXT05 · Fan '+m[1];
 if((m=/^Entre 00:00 y (.+)\. Conserva la pausa o reproducción\.$/.exec(s)))return 'Between 00:00 and '+m[1]+'. Keeps the paused or playing state.';
 if((m=/^Escribe una posición válida entre 00:00 y (.+)\.$/.exec(s)))return 'Enter a valid position between 00:00 and '+m[1]+'.';
 return mpEstadoEn(s);
}
function mpUiMotivo(s){
 if(mpUiTiene(MP_UI_EN,s))return MP_UI_EN[s];
 var cola=/^La cola de órdenes rechazó el envío \((\d+)\)$/.exec(s);
 if(cola)return 'The command queue rejected the transmission ('+cola[1]+')';
 var sin=/^(.*) no tiene un player de admira\.tv emitiendo\.$/.exec(s);
 if(sin)return sin[1]+' does not have an admira.tv player broadcasting.';

 var e=mpErrorEstadoEn(s);
 if(e!==s)return e;
 var m=/^Descargando(?:: | )(\d+(?:[.,]\d+)?)( ?%)$/.exec(s);
 if(m)return 'Downloading: '+m[1]+m[2];
 if(s.indexOf('#')>=0)return s;
 if(window.AdmiraIdioma&&typeof window.AdmiraIdioma.traducirTexto==='function'){
   var g=window.AdmiraIdioma.traducirTexto(s);
   if(typeof g==='string')return g;
 }
 return s;
}
function mpUiGrupo(s){
 return s.replace(/^(Selección)(?= · \d+ piezas|$)/,'Selection')
   .replace(/^(Playlist (?:Win95|#[^\s]+)|Selección|Selection) · (\d+) piezas$/,function(_,a,n){return a+' · '+n+' items';})
   .replace(/^(\d+) segmentos$/,'$1 segments');
}
function mpUiTexto(n,s){
 var e=n.parentElement;if(!e)return s;
 if(e.closest('#mp-menubar,#mpTag,script,style'))return s;
 if(e.closest('#mpSt'))return s;
 if(e.closest('#mpT')){
   var pref=mpName()+' - ';
   if(s.indexOf(pref)===0&&MP.localPlaying&&MP.local){
     if(MP.local.mpTituloGenerado){
       var gt=MP.local.titulo;
       if(gt&&s.indexOf(pref+gt)===0)return pref+mpTituloEstadoEn(gt)+s.slice((pref+gt).length);
     }
   }
   return s;
 }
 var lista=e.closest('#mpList');
 if(lista){
   if(e.closest('.t')&&e.closest('.it,.mp-seg')){
     if(e.hasAttribute('data-mp-generado')){
       var gen=/^Pieza (\d+)$/.exec(s);
       if(gen)return 'Item '+gen[1];
       return mpTituloEstadoEn(s);
     }
     return s;
   }
   if(e.closest('.dur'))return lista&&e.closest('.it')&&s==='Imagen'?'Image':s;
   if(e.closest('.empty'))return mpUiLinea(s);
   return s;
 }
 if(e.closest('.xo-arrastre-fantasma')){
   if(e.matches('.tit'))return e.hasAttribute('data-mp-generado')?mpUiGrupo(s):s;
   if(e.matches('.dur'))return s.split(' · ').map(function(x){
     return x.replace(/^Segmento /,'Segment ').replace(/–fin$/,'–end')
       .replace(/^(\d+) segmentos$/,'$1 segments').replace(/^(\d+) piezas$/,'$1 items')
       .replace(/^Duración no disponible$/,'Duration unavailable').replace(/^Duración /,'Duration ')
       .replace(/^Imagen$/,'Image').replace(/^Se transfiere el archivo completo$/,'The entire file is transferred');
   }).join(' · ');
 }
 var drag=e.closest('.xo-arrastre-aviso');
 if(drag&&e.closest('.cont')){
   if(e.classList.contains('fila')){
     var k=s.indexOf(': ');
     if(k<0)return mpUiMotivo(s);
     return s.slice(0,k+2)+mpUiMotivo(s.slice(k+2));
   }
   var env=/^Enviando «([\s\S]*)» a ([\s\S]*)…$/.exec(s);
   if(env)return 'Sending “'+(e.hasAttribute('data-mp-generado')?mpUiGrupo(env[1]):env[1])+'” to '+env[2]+'…';
   if(e.hasAttribute('data-mp-titulo')){
     var nom=e.getAttribute('data-mp-titulo');
     if(nom&&s.indexOf(nom)===0){
       var resto=s.slice(nom.length), modo=/ · (Extendido|Clonado)$/.exec(resto);
       if(modo)resto=resto.slice(0,modo.index)+(modo[1]==='Extendido'?' · Extended':' · Cloned');
       if(e.hasAttribute('data-mp-generado')){
         var q=/^«([\s\S]*)»$/.exec(nom);
         nom=q?'“'+mpUiGrupo(q[1])+'”':mpUiGrupo(nom);
       }
       return nom+resto;
     }
     return s;
   }
   return mpUiMotivo(s);
 }
 if(e.closest('.xo-arrastre-fantasma,.xo-drop-etiqueta')){
   return s.replace(/^(→ )?Soltar en (\d+) pantallas( · (Extendido|Clonado))?$/,function(_,a,num,__,mod){
     return (a||'')+'Drop on '+num+' screens'+(mod?' · '+(mod==='Extendido'?'Extended':'Cloned'):'');
   }).replace(/^(→ )?Soltar en ([\s\S]*)$/,function(_,a,d){return (a||'')+'Drop on '+d;})
     .replace(/^Suelta sobre una pantalla de XpaceOS$/,'Drop onto an XpaceOS screen');
 }
 if(e.id==='mpMsg'){
   var c=mpUiTitulo(s);if(c!=null)return c;
 }
 var dlg=e.closest('[data-mp-dialog="propiedades"]');
 if(dlg&&e.closest('.msg')&&s.indexOf('Pieza: ')===0){
   return s.split('\n').map(function(l,i){
     if(i===0){
       var t=l.slice(7);
       if(t==='Canal de admira.tv'&&MP.mode==='iframe')t='admira.tv channel';
       else if(dlg.getAttribute('data-mp-generado')===t)t=mpTituloEstadoEn(t);
       return 'Item: '+t;
     }
     var m=/^(Duración|Formato|Resolución|Enlace público): ([\s\S]*)$/.exec(l);
     if(m){
       var labels={'Duración':'Duration','Formato':'Format','Resolución':'Resolution','Enlace público':'Public link'};
       var v=m[2];
       if(m[1]!=='Enlace público')v=(mpUiTiene(MP_UI_EN,v)?MP_UI_EN[v]:v).replace(/^([A-Z0-9]+) \(extensión\)$/,'$1 (extension)');
       return labels[m[1]]+': '+v;
     }
     return mpUiTiene(MP_UI_EN,l)?MP_UI_EN[l]:l;
   }).join('\n');
 }
 if(s.indexOf('\n')>=0)return s.split('\n').map(function(l){return mpUiTiene(MP_UI_EN,l)?MP_UI_EN[l]:l;}).join('\n');
 var leading=/^([ \t]*⠿[ \t]*)([\s\S]*)$/.exec(s);
 var result=leading?leading[1]+mpUiLinea(leading[2]):mpUiLinea(s);
 return result;
}
function mpUiAtributo(e,a,s){
 if(e.closest('#mpTag'))return s;
 if(e.closest('.mp-seg-toggle'))return s;
 var row=e.closest('#mpList .it,#mpList .mp-seg');
 if(row){
   if(e!==row)return mpUiLineaSeguraAttr(s);
   if(a==='title'&&row.classList.contains('it')){
     var suf='Doble clic para reproducir · Arrastra a una pantalla de XpaceOS para emitirlo';
     if(s===suf||s.slice(-(suf.length+3))===' · '+suf)
       return s.slice(0,s.length-suf.length)+'Double-click to play · Drag to an XpaceOS screen to broadcast it';
     return s;
   }
   return s;
 }
 if(e.id==='mpT'||e.id==='mpImg')return s;
 if(e.closest('.xo-arrastre-fantasma .tit'))return s;
 return mpUiLinea(s);
}
function mpUiLineaSeguraAttr(s){return mpUiTiene(MP_UI_EN,s)?MP_UI_EN[s]:s;}

var mpUiMemo=typeof WeakMap==='function'?new WeakMap():null;
var mpUiObs=null,mpUiRaices=[];
function mpUiAplicar(obj,a,en){
 var mandoEl=obj.nodeType===1?obj:obj.parentElement;
 if(mandoEl&&mandoEl.closest&&mandoEl.closest('#admiraTvMando'))return;
 var v=a?obj.getAttribute(a):obj.nodeValue;
 if(v==null)return;
 var mapa=mpUiMemo.get(obj);if(!mapa){mapa={};mpUiMemo.set(obj,mapa);}
 var key=a||'#text',r=mapa[key];
 if(r&&v!==r.t){r=null;delete mapa[key];}
 if(!en){
   if(r){if(a)obj.setAttribute(a,r.o);else obj.nodeValue=r.o;delete mapa[key];}
   return;
 }
 var original=r?r.o:v,t;
 if(a)t=mpUiAtributo(obj,a,original);
 else{
   var partes=/^(\s*)([\s\S]*?)(\s*)$/.exec(original);
   t=partes[2]?partes[1]+mpUiTexto(obj,partes[2])+partes[3]:original;
 }
 if(t!==original)mapa[key]={o:original,t:t};else delete mapa[key];
 if(v!==t){if(a)obj.setAttribute(a,t);else obj.nodeValue=t;}
}
function mpUiOriginal(e){
 if(!e)return '';
 if(mpUiMemo&&e.childNodes.length===1){
   var n=e.firstChild,m=mpUiMemo.get(n),r=m&&m['#text'];
   if(r&&n.nodeValue===r.t)return r.o;
 }
 return e.textContent;
}
var MP_UI_ATTRS=['title','placeholder','aria-label','aria-valuetext','alt'];
function mpUiElemento(e,en){
 MP_UI_ATTRS.forEach(function(a){if(e.hasAttribute(a))mpUiAplicar(e,a,en);});
}
function mpUiArbol(base,en){
 if(!base)return;
 if(base.nodeType===1&&base.closest('#admiraTvMando'))return;
 if(base.nodeType===3){mpUiAplicar(base,null,en);return;}
 if(base.nodeType!==1)return;
 if(base.closest('#mp-menubar')&&base.closest('[data-mp-menu]')){
   var menu=base.closest('[data-mp-menu]'),kind=menu.getAttribute('data-mp-menu');
   if(mpUiTiene(MP_MENU_EN,kind)){
     if(menu._mpHtmlOriginal==null)menu._mpHtmlOriginal=menu.innerHTML;
     var html=en?MP_MENU_EN[kind]:menu._mpHtmlOriginal;
     if(menu.innerHTML!==html)menu.innerHTML=html;
   }
   return;
 }
 if(base.id==='mp-menubar'){
   Array.prototype.forEach.call(base.querySelectorAll('[data-mp-menu]'),function(x){mpUiArbol(x,en);});
   return;
 }
 mpUiElemento(base,en);
 var hijos=Array.prototype.slice.call(base.childNodes);
 hijos.forEach(function(c){mpUiArbol(c,en);});
}
var MP_UI_RAICES='#mpw,#mpStage,#mpListPanel,#mpGoTimeDlg,[data-mp-dialog],.xo-arrastre-aviso,.xo-arrastre-fantasma,.xo-drop-etiqueta';
var mpUiOpts={childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:MP_UI_ATTRS};
function mpUiEsTarea(e){
 if(!e||e.nodeType!==1||!e.matches('#tasks button.task'))return false;
 var m=mpUiMemo&&e.lastChild&&mpUiMemo.get(e.lastChild),r=m&&m['#text'];
 var t=r&&e.lastChild.nodeValue===r.t?r.o:e.textContent;
 return /^(Propiedades · Admira Media Player|Atajos · Admira Media Player|Ir a tiempo)$/.test(t);
}
function mpUiRegistrar(e){
 if(!e||e.nodeType!==1)return;
 if(e.parentElement&&e.parentElement.closest('[data-mp-idioma]'))return;
 if(e.hasAttribute('data-mp-idioma'))return;
 e.setAttribute('data-mp-idioma','');
 e.setAttribute('data-no-traducir','');
 mpUiRaices=mpUiRaices.filter(function(x){return x.isConnected;});
 mpUiRaices.push(e);
 if(mpUiObs)mpUiObs.observe(e,mpUiOpts);
 mpUiArbol(e,mpEnSeg());
}
function mpUiBuscar(e){
 if(!e||e.nodeType!==1)return;
 if(e.matches(MP_UI_RAICES)||mpUiEsTarea(e))mpUiRegistrar(e);
 if(e.firstElementChild){
   Array.prototype.forEach.call(e.querySelectorAll(MP_UI_RAICES+',#tasks button.task'),function(x){
     if(x.matches(MP_UI_RAICES)||mpUiEsTarea(x))mpUiRegistrar(x);
   });
   if(e.id==='tasks')Array.prototype.forEach.call(e.children,function(x){if(mpUiEsTarea(x))mpUiRegistrar(x);});
 }
}
function mpUiTodo(){
 if(!mpUiMemo||typeof document==='undefined'||!document.body)return;
 mpUiBuscar(document.body);
 var en=mpEnSeg();
 mpUiRaices=mpUiRaices.filter(function(x){return x.isConnected;});
 /* Al mover el escenario a pantalla completa puede quedar dentro de otra raíz registrada al volver. */
 mpUiArbolesRaiz().forEach(function(e){mpUiArbol(e,en);});
}
function mpUiArbolesRaiz(){
 var roots=Array.prototype.slice.call(document.querySelectorAll('[data-mp-idioma]'));
 return roots.filter(function(e){return !e.parentElement||!e.parentElement.closest('[data-mp-idioma]');});
}
function mpUiIniciar(){
 if(!mpUiMemo||typeof MutationObserver!=='function'||!document.body||mpUiObs)return;
 mpUiObs=new MutationObserver(function(cambios){
   var en=mpEnSeg();
   cambios.forEach(function(c){
     var t=c.target;
     if(!t||!t.isConnected)return;
     var el=t.nodeType===1?t:t.parentElement;
     if(!el)return;
     if(el.closest('#mp-menubar')){
       if(c.type==='childList')mpUiArbol(el,en);
       return;
     }
     if(c.type==='characterData')mpUiAplicar(t,null,en);
     else if(c.type==='attributes'){if(el.hasAttribute(c.attributeName))mpUiAplicar(el,c.attributeName,en);}
     else{
       /* Los textos ya traducidos conservan su original en memoria. */
       for(var i=0;i<c.addedNodes.length;i++)mpUiArbol(c.addedNodes[i],en);
     }
   });
 });
 mpUiTodo();
 var exterior=new MutationObserver(function(cambios){
   cambios.forEach(function(c){
     if(c.type==='characterData'){
       var p=c.target.parentElement,b=p&&p.closest('#tasks button.task');
       if(b&&mpUiEsTarea(b))mpUiRegistrar(b);
       return;
     }
     for(var i=0;i<c.addedNodes.length;i++){
       var n=c.addedNodes[i];
       if(n.nodeType===1){
         var dentro=n.parentElement&&n.parentElement.closest('[data-mp-idioma]');
         if(!dentro)mpUiBuscar(n);
       }else if(n.nodeType===3){
         var tb=n.parentElement&&n.parentElement.closest('#tasks button.task');
         if(tb&&mpUiEsTarea(tb))mpUiRegistrar(tb);
       }
     }
     if(c.target&&c.target.nodeType===1&&c.target.id==='tasks'){
       Array.prototype.forEach.call(c.target.children,function(x){if(mpUiEsTarea(x))mpUiRegistrar(x);});
     }
   });
 });
 exterior.observe(document.body,{childList:true,subtree:true});
 var tareas=document.getElementById('tasks');
 if(tareas){ /* Las tareas pueden reutilizar su botón: se observan sus cambios de texto. */
   new MutationObserver(function(){
     Array.prototype.forEach.call(tareas.children,function(x){if(mpUiEsTarea(x))mpUiRegistrar(x);});
   }).observe(tareas,{childList:true,subtree:true,characterData:true});
 }
 window.addEventListener('admira:languagechange',function(){mpUiTodo();});
}
if(typeof document!=='undefined'){
 if(document.body)mpUiIniciar();
 else document.addEventListener('DOMContentLoaded',mpUiIniciar,{once:true});
}

/* ---- lo que el escritorio usa del módulo ---- */
return {
mpNormTag:mpNormTag, mpPiezaClave:mpPiezaClave, mpMergeDownloads:mpMergeDownloads, mpPlaylist:mpPlaylist, mpUpdatePos:mpUpdatePos, mpHasContent:mpHasContent,
mpLoadTags:mpLoadTags, mpTune:mpTune, mpPlay:mpPlay, mpStop:mpStop, mpGoTo:mpGoTo, mpPaintList:mpPaintList,
mpSync:mpSync, mpOpenLocalFile:mpOpenLocalFile, mpPlayStock:mpPlayStock, napImportarResult:napImportarResult, mpPlayDownload:mpPlayDownload, openMedia:openMedia, closeMedia:closeMedia,
wireMedia:wireMedia, MP:MP
};
};
})();
