/* WinAmp (AdmirAmp) del escritorio Win95 · windows95/apps/winamp.js
   #8052 (1-dic-2026, Lucas con OK de Carlos): sale de windows95/index.html sin cambiar el comportamiento.
   El código de dentro es el mismo que había en el IIFE del escritorio. index.html carga este archivo antes
   de su script principal y lo instancia en el mismo punto del arranque donde vivía (Win95Apps.winamp):
   le pasa lo que usa del escritorio (__w95) y recibe lo que el escritorio usa de él.
   Las variables que el escritorio reasigna se leen en vivo como __w95.NOMBRE.
   Partes: reproductor (pistas, EQ, lista, visualizador), imán/acoplamiento de ventanas y abrir/cerrar + lista. */
(function(){
'use strict';
var apps=window.Win95Apps=window.Win95Apps||{};
apps.winamp=function(__w95){
/* ---- lo que el módulo usa del escritorio ---- */
var CONFIG=__w95.CONFIG, qs=__w95.qs, qsa=__w95.qsa, clamp=__w95.clamp, clampWinLeft=__w95.clampWinLeft, now=__w95.now, pad2=__w95.pad2, fmt=__w95.fmt;
var textW=__w95.textW, drawText=__w95.drawText, VCOL=__w95.VCOL, A=__w95.A, audioInit=__w95.audioInit, audioRunning=__w95.audioRunning, tryResume=__w95.tryResume, SEQ=__w95.SEQ;
var sfxDing=__w95.sfxDing, focusWin=__w95.focusWin, makeDraggable=__w95.makeDraggable, winRestore=__w95.winRestore, attachResize=__w95.attachResize, saveDeskLayout=__w95.saveDeskLayout, addTask=__w95.addTask, removeTask=__w95.removeTask;
var clearDropMarks=__w95.clearDropMarks, napEsVideo=__w95.napEsVideo, tituloLimpio=__w95.tituloLimpio, descargasDe=__w95.descargasDe, napBiblioteca=__w95.napBiblioteca, napLibNombre=__w95.napLibNombre;
/* ---- código de la app (idéntico al que vivía en windows95/index.html) ---- */
// Índice de canciones por recopilatorio (24-12-2026): acceso para /win95-musicologo-indice-winamp.mjs (CONFIG/PL viven en el IIFE del escritorio).
try { if (typeof window !== 'undefined') window.Win95WinampIndiceHost = { CONFIG: CONFIG, get PL(){ return PL; }, get A(){ return A; }, play: function(i){ return play(i); }, pause: function(){ return pause(); }, elapsed: function(){ return elapsed(); }, trackDur: function(i){ return trackDur(i); }, renderPlaylist: function(){ return renderPlaylist(); }, openAmp: function(){ return openAmp(false); } }; } catch (e) {}


/* =========================================================
   REPRODUCTOR
   ========================================================= */
var PL={cur:0,sel:0,state:'stop',shuffle:false,repeat:true,open:false,eqOn:true};
var EQV=[0,0,0,0,0,0,0,0,0,0], PRE=0;
var VOL,BAL,SEEK,PRES,EQS=[];
var PRESETS=[['PLANO',[0,0,0,0,0,0,0,0,0,0]],['ROCK',[8,5,-5,-8,-3,4,9,11,11,11]],['POP',[-2,5,7,8,5,0,-2,-2,-2,-2]],['CLÁSICA',[0,0,0,0,0,0,-3,-4,-4,-5]],['CLUB',[0,0,4,6,6,6,4,0,0,0]],['GRAVES',[10,10,10,5,1,-4,-8,-10,-11,-11]],['AGUDOS',[-10,-10,-8,-4,0,5,9,11,12,12]],['TECHNO',[8,6,0,-6,-5,0,8,10,10,9]],['SUAVE',[-2,0,2,3,4,5,4,2,1,0]]];
var PRESET_I=0;

function applyVol(){ if(!A.ctx||!VOL) return; tryResume(); A.vol.gain.value=VOL.v*VOL.v; if(A.pan) A.pan.pan.value=(BAL.v-0.5)*2; }
// Rampa corta (≈15 ms) para que mover bandas o cambiar de preset suene sin chasquidos (#7846).
function eqSetGain(param,v){ var t=A.ctx.currentTime; try{ param.cancelScheduledValues(t); param.setTargetAtTime(v,t,0.015); }catch(e){ param.value=v; } }
function applyEq(){ if(!A.ctx) return; tryResume(); for(var i=0;i<10;i++) eqSetGain(A.bands[i].gain,PL.eqOn?EQV[i]:0); eqSetGain(A.pre.gain,PL.eqOn?Math.pow(10,PRE/20):1); }
function audioUrlPermitida(u){
  if(typeof u!=='string'||!u) return '';
  try{
    var x=new URL(u, location.href);
    if(x.protocol!=='https:') return '';
    var h=x.hostname.toLowerCase();
    if(!(h==='stock.admira.store'||h==='api.admira.store'||h==='admira.store'||h==='admira.tv'||h==='www.admira.tv'||h==='admira.studio'||h==='www.admira.studio'||h==='admira.live'||h==='www.admira.live'||/\.admira\.(store|tv|studio|live)$/.test(h))) return '';
    return x.toString();
  }catch(e){ return ''; }
}
function proxyAudioUrl(u){ var p=audioUrlPermitida(u); return p?'/api/win95/audio?u='+encodeURIComponent(p):''; }
function shouldProxyAudio(url){ if(typeof url!=='string'||!url) return false; if(/^(blob:|file:|data:)/i.test(url)) return false; if(url.indexOf('/api/win95/audio?')===0) return false; if(url.charAt(0)==='/') return false; return !!audioUrlPermitida(url); }
function hookMediaSource(){
  audioInit();
  if(!A.ctx||!A.el||A.elNode) return;
  try{ A.elNode=A.ctx.createMediaElementSource(A.el); A.elNode.connect(A.input); }catch(e){}
}
/* Pista que no se puede reproducir: tras 2 reintentos se marca (gris tachada) y Winamp pasa a la siguiente, como el original (#7937). */
function ampErrorPlan(o){ o=o||{}; var n=o.errN||1, mr=o.maxRetries==null?2:o.maxRetries; if(n<=mr) return 'retry'; if((o.playable==null?1:o.playable)<=0) return 'stop'; if(o.isLast&&!o.repeat&&!o.shuffle) return 'stop'; return 'skip'; }
function ampTrackFailed(){
  var t=CONFIG.tracks[PL.cur]; if(!t) return;
  t.broken=true; renderPlaylist();
  var n=CONFIG.tracks.length, ok=CONFIG.tracks.filter(function(x){ return !x.broken; }).length;
  var plan=ampErrorPlan({errN:99,isLast:PL.cur===n-1,repeat:PL.repeat,shuffle:PL.shuffle,playable:ok});
  overrideMarq('NO SE PUEDE REPRODUCIR: '+(PL.cur+1)+'. '+(t.title||''));
  if(PL.state!=='play') return;
  if(plan==='stop'){ stop(); return; }
  var from=PL.cur; setTimeout(function(){ if(PL.state==='play'&&PL.cur===from) step(1); },900);
}
function onAmpAudioError(){
  var libO=ampOfflineLib();
  if(libO&&libO.sinConexion()&&PL.state==='play'){ var tO=CONFIG.tracks[PL.cur]; if(tO&&tO.src){ ampSaltarSinConexion(tO,PL.cur); return; } }
  if(A.errFor!==A.trackSrc){ A.errFor=A.trackSrc; A.errN=0; }
  A.errN++;
  if(ampErrorPlan({errN:A.errN})!=='retry'||/^(blob:|file:|data:)/i.test(A.directSrc||'')){ ampTrackFailed(); return; }
  if(A._retrying||!A.directSrc) return;
  if(A.usingProxy){
    var direct=audioUrlPermitida(A.directSrc);
    if(!direct) return;
    A._retrying=true; setAmpSrc(direct,false);
    if(PL.state==='play'&&A.el){ var pr=A.el.play(); if(pr&&pr.catch) pr.catch(function(){}); }
    A._retrying=false;
    return;
  }
  if(shouldProxyAudio(A.directSrc)){
    A._retrying=true; setAmpSrc(A.directSrc,true);
    if(PL.state==='play'&&A.el){ var p2=A.el.play(); if(p2&&p2.catch) p2.catch(function(){}); }
    A._retrying=false;
  }
}
function setAmpSrc(url, viaProxy){
  ensureEl(); tryResume();
  var isBlob=/^(blob:|file:|data:)/i.test(url||'');
  var direct=isBlob?url:(audioUrlPermitida(url)||url);
  var useProxy=!isBlob&&(viaProxy||viaProxy===undefined?shouldProxyAudio(direct):viaProxy);
  if(viaProxy===false) useProxy=false;
  if(viaProxy===true) useProxy=!!proxyAudioUrl(direct);
  A.directSrc=direct; A.usingProxy=!!useProxy;
  hookMediaSource();
  if(useProxy){ var p=proxyAudioUrl(direct); if(!p) return false; A.el.removeAttribute('crossorigin'); A.el.src=p; }
  else if(isBlob||(direct&&direct.charAt(0)==='/')){ A.el.removeAttribute('crossorigin'); A.el.src=direct; }
  else { A.el.crossOrigin='anonymous'; A.el.src=direct; }
  return true;
}
function ensureEl(){
  if(!A.el){
    A.el=new Audio(); A.el.preload='auto';
    A.el.addEventListener('ended',function(){ if(PL.state==='play') onTrackEnd(); });
    A.el.addEventListener('error',onAmpAudioError);
    ['loadedmetadata','durationchange'].forEach(function(event){ A.el.addEventListener(event,function(){
      var t=CONFIG.tracks[PL.cur];
      if(t&&t.src===A.trackSrc&&isFinite(A.el.duration)&&A.el.duration>0) ampRememberDuration(t,A.el.duration);
    }); });
  }
  hookMediaSource();
}
var AMP_DURATIONS=Object.create(null), AMP_DURATION_QUEUE=[], AMP_DURATION_ACTIVE=0;
/* Duraciones recordadas en este dispositivo (2-ene-2027, Carlos: «evitemos consultas innecesarias»). */
var AMP_DUR_KEY='admiramp.duraciones.v1', AMP_DUR_SAVED=null;
function ampDurSaved(){
  if(AMP_DUR_SAVED) return AMP_DUR_SAVED;
  AMP_DUR_SAVED=Object.create(null);
  try{
    var o=typeof localStorage!=='undefined'?JSON.parse(localStorage.getItem(AMP_DUR_KEY)||'null'):null;
    if(o&&typeof o==='object') Object.keys(o).forEach(function(k){ var v=o[k], d=Number(v&&v.d); if(isFinite(d)&&d>0) AMP_DUR_SAVED[k]={d:d,m:!!v.m}; });
  }catch(e){}
  return AMP_DUR_SAVED;
}
function ampSaveDuration(src,d,measured){
  d=Number(d);
  if(!src||/^(blob:|file:|data:)/i.test(src)||!isFinite(d)||d<=0) return;
  var all=ampDurSaved(), old=all[src];
  if(old&&old.m&&!measured) return;
  if(old&&old.d===d&&old.m===!!measured) return;
  delete all[src]; all[src]={d:d,m:!!measured};
  var keys=Object.keys(all); if(keys.length>1000) keys.slice(0,keys.length-1000).forEach(function(k){ delete all[k]; });
  try{ if(typeof localStorage!=='undefined') localStorage.setItem(AMP_DUR_KEY,JSON.stringify(all)); }catch(e){}
}
function ampSavedDuration(src){ var v=src&&ampDurSaved()[src]; return v?v.d:0; }
function ampRememberDuration(track,duration){
  if(!track||!track.src||!isFinite(duration)||duration<=0) return;
  AMP_DURATIONS[track.src]={duration:duration};
  ampSaveDuration(track.src,duration,true);
  CONFIG.tracks.forEach(function(t){ if(t.src===track.src) t.duration=duration; });
  track.duration=duration;
  MARQ.dirty=true;
  if(typeof AMP_SORT!=='undefined'&&AMP_SORT==='dur') ampApplySort(); else renderPlaylist();
}
function ampDurationIsPlaceholder(track,duration){
  duration=Number(duration);
  if(duration!==18) return false;
  if(track&&(track.local||track.from==='m3u')) return false;
  return true;
}
function ampTrustedDuration(track,duration){
  duration=Number(duration);
  if(!isFinite(duration)||duration<=0) return 0;
  if(ampDurationIsPlaceholder(track,duration)) return 0;
  return duration;
}
function ampTieneDescargas(){
  return typeof window!=='undefined'&&!!window&&!!((window.Win95WinampOffline&&window.Win95MediaCache)||window.Win95DescargasListo);
}
/* Devuelve la canción guardada como dirección local. Si está guardada, nunca se consulta internet. */
function ampAudioLocal(src){
  var w=typeof window!=='undefined'?window:null;
  if(!w) return Promise.resolve({guardada:false,local:''});
  var listo=(w.Win95WinampOffline&&w.Win95MediaCache)?Promise.resolve():(w.Win95DescargasListo||Promise.resolve());
  return Promise.resolve(listo).catch(function(){}).then(function(){
    var lib=w.Win95WinampOffline, cache=w.Win95MediaCache;
    if(!lib||!cache||/^(blob:|file:|data:)/i.test(src)) return {guardada:false,local:''};
    var u=lib.urlDescargaPista(src); if(!u) return {guardada:false,local:''};
    var est=lib.estadosDescarga, t={src:src};
    // Si la canción ya se está descargando, se espera a que termine y se lee del disco.
    var espera=est&&est.estadoDe(t)==='descargando'?new Promise(function(resolve){
      var fin=false, quitar=null;
      var timer=setTimeout(function(){ acabar(); },60000);
      function acabar(){ if(fin) return; fin=true; clearTimeout(timer); if(quitar) quitar(); resolve(); }
      quitar=est.alCambiar(function(url){ if(url===u&&est.estadoDe(t)!=='descargando') acabar(); });
      if(fin&&quitar) quitar();
    }):Promise.resolve();
    return espera.then(function(){ return cache.estaEnDisco(u); }).then(function(si){
      if(!si) return {guardada:false,local:''};
      return cache.leerDeDisco(u).then(function(local){ return {guardada:true,local:local||''}; });
    });
  });
}
function ampLiberarAudioLocal(url){
  if(url&&/^blob:/.test(url)&&typeof URL!=='undefined'){ try{ URL.revokeObjectURL(url); }catch(e){} }
}
function ampProbeDurations(){
  // La emisión de admira.tv manda duracion:18 como placeholder (duracionTotal.aproximada).
  // No se toma como medida real ni se salta el sondeo: si no hay metadata, se muestra --:--.
  CONFIG.tracks.forEach(function(t){
    if(!t.src) return;
    var actual=AMP_DURATIONS[t.src];
    if(actual&&!(actual.aplazada)) return;
    var guardada=ampSavedDuration(t.src);
    if(guardada>0){ AMP_DURATIONS[t.src]={duration:guardada}; t.duration=guardada; return; }
    var servidor=ampTrustedDuration(t,t.duration);
    if(servidor>0){ AMP_DURATIONS[t.src]={duration:servidor}; ampSaveDuration(t.src,servidor,false); return; }
    AMP_DURATIONS[t.src]={pending:true}; AMP_DURATION_QUEUE.push(t);
  });
  function next(){
    while(AMP_DURATION_ACTIVE<2&&AMP_DURATION_QUEUE.length){
      (function(track){
        AMP_DURATION_ACTIVE++;
        function saber(){
          var d=ampSavedDuration(track.src);
          if(d>0){ AMP_DURATION_ACTIVE--; AMP_DURATIONS[track.src]={duration:d}; track.duration=d; next(); return true; }
          return false;
        }
        if(!ampTieneDescargas()){ medir(''); return; }
        ampAudioLocal(track.src).then(function(r){
          if(saber()) return;
          if(r.guardada){ if(r.local) medir(r.local); else omitir(false); return; }
          if(typeof navigator!=='undefined'&&navigator.onLine===false){ omitir(true); return; }
          medir('',true);
        },function(){ if(saber()) return; if(typeof navigator!=='undefined'&&navigator.onLine===false) omitir(true); else medir('',true); });
        function omitir(reintentar){
          AMP_DURATION_ACTIVE--;
          if(!(AMP_DURATIONS[track.src]&&AMP_DURATIONS[track.src].duration>0)) AMP_DURATIONS[track.src]=reintentar?{aplazada:true}:{duration:0};
          if(reintentar&&typeof window!=='undefined'&&window.addEventListener&&!ampProbeDurations.oyendo){
            ampProbeDurations.oyendo=true;
            window.addEventListener('online',function(){ ampProbeDurations.oyendo=false; ampProbeDurations(); },{once:true});
          }
          next();
        }
        function medir(local){
          var audio=new Audio(), finished=false, timer=setTimeout(function(){ finish(); },20000);
          function finish(){
            if(finished) return; finished=true; clearTimeout(timer);
            var duration=audio.duration;
            audio.removeEventListener('loadedmetadata',finish); audio.removeEventListener('error',finish);
            audio.removeAttribute('src'); audio.load(); AMP_DURATION_ACTIVE--;
            ampLiberarAudioLocal(local);
            var ya=AMP_DURATIONS[track.src];
            if(isFinite(duration)&&duration>0){ AMP_DURATIONS[track.src]={duration:duration}; ampRememberDuration(track,duration); }
            else if(!(ya&&ya.duration>0)) AMP_DURATIONS[track.src]={duration:0};
            next();
          }
          audio.preload='metadata';
          audio.addEventListener('loadedmetadata',finish); audio.addEventListener('error',finish);
          audio.src=local||(shouldProxyAudio(track.src)?proxyAudioUrl(track.src):track.src);
        }
      })(AMP_DURATION_QUEUE.shift());
    }
  }
  next();
}
/* Tras descargar, obtiene del disco las duraciones que aún falten. */
function ampDuracionesTrasDescarga(){
  CONFIG.tracks.forEach(function(t){
    if(!t||!t.src||ampSavedDuration(t.src)>0) return;
    var d=AMP_DURATIONS[t.src];
    if(!d||d.pending) return;
    delete AMP_DURATIONS[t.src];
  });
  ampProbeDurations();
}
function trackDur(i){
  var t=CONFIG.tracks[i]; if(!t) return 0;
  if(t.src&&A.el&&PL.cur===i&&A.trackSrc===t.src&&isFinite(A.el.duration)&&A.el.duration>0) return A.el.duration;
  var cached=t.src&&AMP_DURATIONS[t.src], measured=(cached&&cached.duration)||(typeof ampSavedDuration==='function'?ampSavedDuration(t.src):0);
  if(isFinite(measured)&&measured>0) return measured;
  var duration=ampTrustedDuration(t,t.duration);
  if(t.stockId||t.src) return duration;
  return t.bars?t.bars*16*(60/t.bpm/4):0;
}
function trackTime(i){ var d=trackDur(i); return d>0?fmt(d):'--:--'; }
function ampUpdateSeek(){
  if(!SEEK||SEEK.drag) return;
  var duration=trackDur(PL.cur), on=PL.state!=='stop'&&CONFIG.tracks.length>0&&duration>0;
  qs('#seek').classList.toggle('on',on);
  if(on) SEEK.set(elapsed()/duration,true);
}
function elapsed(){ var t=CONFIG.tracks[PL.cur]; if(!t) return 0; if(t.src&&A.el) return A.el.currentTime||0; return SEQ.step*SEQ.spb; }
function stopSound(){ SEQ.playing=false; if(A.el) A.el.pause(); }
function play(i){
  if(!CONFIG.tracks.length) return;
  audioInit(); tryResume();
  if(i===undefined||i===null){ if(PL.state==='pause'){ resume(); return; } i=PL.cur; }
  if(i<0||i>=CONFIG.tracks.length) i=0;
  stopSound();
  PL.cur=i; PL.sel=i; PL.state='play';
  var t=CONFIG.tracks[i];
  if(t.src){ A.trackSrc=t.src; ampPlayDesdeDisco(t,i); }
  else { AMP_RESUME=null; SEQ.track=i; SEQ.spb=60/t.bpm/4; SEQ.step=0; SEQ.next=A.ctx?A.ctx.currentTime+0.06:0; SEQ.vlast=null; SEQ.virtual=!audioRunning(); SEQ.playing=true; }
  MARQ.dirty=true; MARQ.off=0; renderPlaylist(); saveAmpState();
}
/* Sin conexión (2-ene-2027, Carlos: «pseudostreaming, una vez descargado no hay que descargarlo más»):
   la canción se descarga una vez, queda guardada en el disco del navegador y después suena siempre desde ahí.
   Sin conexión, una canción no guardada se marca y se salta a la siguiente guardada, sin errores. */
var AMP_PLAY_TOK=0, AMP_OFFLINE_SALTOS=0;
function ampOfflineLib(){ return (typeof window!=='undefined'&&window.Win95WinampOffline)||null; }
function ampOfflineCache(){ return (typeof window!=='undefined'&&window.Win95MediaCache)||null; }
function ampArrancarAudio(t,i){
  setAmpSrc(t.src); ampFmtProbe(t.src); try{ A.el.currentTime=0; }catch(e){} ampResumeSeek(i); var p=A.el.play(); if(p&&p.catch) p.catch(function(){});
}
function ampPlayDesdeDisco(t,i){
  var lib=ampOfflineLib(), cache=ampOfflineCache();
  // Contenido largo troceado: se descarga unidad a unidad en segundo plano y suena mientras tanto sin esperar.
  try{
    var U=window.Win95WinampUnidades;
    if(U&&lib&&cache&&typeof U.alReproducir==='function'&&U.alReproducir(t,i)) return;
  }catch(e){}
  if(!lib||!cache||/^(blob:|file:|data:)/i.test(t.src)||!lib.urlDescargaPista(t.src)){ ampArrancarAudio(t,i); return; }
  var tok=++AMP_PLAY_TOK;
  lib.resolverPista(cache,t,{tracks:CONFIG.tracks,onProgress:function(p){
    if(tok!==AMP_PLAY_TOK||!p||!p.pct) return;
    if(p.pct===100||p.pct%10===0) overrideMarq('DESCARGANDO '+(t.title||'')+' · '+p.pct+'%');
  }}).then(function(r){
    if(tok!==AMP_PLAY_TOK||PL.cur!==i||CONFIG.tracks[i]!==t) return;
    if(r.accion==='saltar'){ ampSaltarSinConexion(t,i); return; }
    AMP_OFFLINE_SALTOS=0;
    if(t.offlineMissing){ t.offlineMissing=false; }
    if((r.accion==='disco'||r.accion==='descargado')&&r.url){
      setAmpSrc(r.url); ampFmtProbe(t.src); try{ A.el.currentTime=0; }catch(e){} ampResumeSeek(i); var p=A.el.play(); if(p&&p.catch) p.catch(function(){});
      if(r.accion==='disco') overrideMarq('DESDE EL DISCO · '+(t.title||''));
      else if(r.accion==='descargado') overrideMarq('GUARDADA EN EL DISCO · '+(t.title||''));
    } else ampArrancarAudio(t,i);
    renderPlaylist();
  }).catch(function(){ if(tok===AMP_PLAY_TOK&&PL.cur===i) ampArrancarAudio(t,i); });
}
function ampSaltarSinConexion(t,i){
  t.offlineMissing=true; renderPlaylist();
  overrideMarq('SIN CONEXIÓN · NO DESCARGADA: '+(i+1)+'. '+(t.title||''));
  if(PL.state!=='play') return;
  AMP_OFFLINE_SALTOS++;
  var lib=ampOfflineLib();
  if(!lib||AMP_OFFLINE_SALTOS>CONFIG.tracks.length){ AMP_OFFLINE_SALTOS=0; stop(); overrideMarq('SIN CONEXIÓN · NINGUNA CANCIÓN GUARDADA'); return; }
  lib.siguienteGuardada(ampOfflineCache(),CONFIG.tracks,i,1).then(function(j){
    if(PL.state!=='play'||PL.cur!==i) return;
    if(j<0){ AMP_OFFLINE_SALTOS=0; stop(); overrideMarq('SIN CONEXIÓN · NINGUNA CANCIÓN GUARDADA'); return; }
    setTimeout(function(){ if(PL.state==='play'&&PL.cur===i) play(j); },700);
  });
}
async function ampDescargarListaOffline(){
  var lib=ampOfflineLib(), cache=ampOfflineCache();
  if(!lib||!cache){ overrideMarq('DESCARGA NO DISPONIBLE'); return null; }
  if(!CONFIG.tracks.length){ overrideMarq('NO HAY CANCIONES PARA DESCARGAR'); return null; }
  try{ lib.guardarListaLocal(CONFIG.tracks); }catch(e){}
  overrideMarq('DESCARGANDO LISTA…');
  var r=await lib.descargarLista(cache,CONFIG.tracks,{onEstado:function(e){ overrideMarq(lib.textoEstadoDescarga(e)); ampPaintPlaylistRows(); }});
  overrideMarq(lib.textoEstadoDescarga(r)); ampDuracionesTrasDescarga(); renderPlaylist();
  return r;
}
function resume(){ var t=CONFIG.tracks[PL.cur]; if(!t) return; PL.state='play'; if(t.src&&A.el){ var p=A.el.play(); if(p&&p.catch) p.catch(function(){}); } else { SEQ.playing=true; SEQ.next=A.ctx?A.ctx.currentTime+0.05:0; SEQ.vlast=null; } }
function pause(){ if(PL.state==='play'){ PL.state='pause'; stopSound(); } else if(PL.state==='pause') resume(); }
function stop(){ AMP_STOP_AFTER=false; stopSound(); PL.state='stop'; SEQ.step=0; if(A.el){ try{ A.el.currentTime=0; }catch(e){} } AMP_RESUME=null; renderPlaylist(); saveAmpState(); }

// #8035: cola de reproducción (Q), como en Winamp: lo encolado suena antes que la siguiente de la lista o la mezcla; ⏭ también la respeta.
function ampQueueToggle(q,key){ q=(q||[]).slice(); if(!key) return q; var i=q.indexOf(key); if(i>=0) q.splice(i,1); else q.push(key); return q; }
function ampQueueMark(q,key){ var i=key?(q||[]).indexOf(key):-1; return i+1; }
function ampQueueNext(q,keys){ q=(q||[]).slice(); while(q.length){ var k=q.shift(), i=(keys||[]).indexOf(k); if(i>=0) return {index:i,queue:q}; } return {index:-1,queue:q}; }
var AMP_QUEUE=[];
function ampQueueKeys(){ return CONFIG.tracks.map(ampTrackKey); }
function ampToggleQueue(i){
  var t=CONFIG.tracks[i==null?PL.sel:i], k=ampTrackKey(t); if(!k) return;
  AMP_QUEUE=ampQueueToggle(AMP_QUEUE,k); var n=ampQueueMark(AMP_QUEUE,k);
  overrideMarq(n?'EN COLA: '+n+' · '+(t.title||t.artist||'PISTA'):'FUERA DE LA COLA'); renderPlaylist();
}
function ampClearQueue(){ var n=AMP_QUEUE.length; AMP_QUEUE=[]; overrideMarq(n?'COLA VACIADA':'LA COLA YA ESTABA VACIA'); renderPlaylist(); }
function step(dir){
  var n=CONFIG.tracks.length, i;
  var qn=dir>0&&AMP_QUEUE.length?ampQueueNext(AMP_QUEUE,ampQueueKeys()):null; if(qn) AMP_QUEUE=qn.queue;
  if(qn&&qn.index>=0) i=qn.index;
  else if(PL.shuffle&&dir>0) i=(PL.cur+1+Math.floor(Math.random()*(n-1)))%n; else i=(PL.cur+dir+n)%n;
  if(PL.state==='stop'){ PL.cur=i; PL.sel=i; MARQ.dirty=true; renderPlaylist(); } else play(i);
}
function onTrackEnd(){ SEQ.playing=false; var endA=ampEndAction({stopAfter:AMP_STOP_AFTER,repeatOne:PL.repeat&&PL.repeatOne}); if(endA==='stop'){ stop(); overrideMarq('PARADO AL ACABAR LA CANCION'); return; } if(endA==='again'){ play(PL.cur); return; } if(PL.cur===CONFIG.tracks.length-1&&!PL.repeat&&!PL.shuffle&&!AMP_QUEUE.length){ stop(); return; } step(1); }
function seekTo(frac){
  if(PL.state==='stop') return; var t=CONFIG.tracks[PL.cur];
  if(t.src&&A.el){ if(isFinite(A.el.duration)) A.el.currentTime=frac*A.el.duration; }
  else { SEQ.step=Math.floor(clamp(frac,0,0.999)*t.bars*16); SEQ.next=A.ctx?A.ctx.currentTime+0.05:0; SEQ.vlast=null; }
}

/* ---------- deslizadores ---------- */
function hSlider(el,W,kw,init,onChange,onRelease){
  var knob=qs('.knob',el), fill=qs('.fill',el), S={el:el,knob:knob,v:init,drag:false};
  S.set=function(v,silent){ v=clamp(v,0,1); S.v=v; var x=Math.round(v*(W-kw)); knob.style.left=x+'px'; if(fill) fill.style.width=(x+kw/2)+'px'; if(!silent&&onChange) onChange(v); };
  function fromE(e){ var r=el.getBoundingClientRect(), kr=knob.getBoundingClientRect(), k=kr.width||kw, span=r.width-k; return span<=0?0:(e.clientX-r.left-k/2)/span; }
  el.addEventListener('pointerdown',function(e){ S.drag=true; try{ el.setPointerCapture(e.pointerId); }catch(_){} S.set(fromE(e)); });
  el.addEventListener('pointermove',function(e){ if(S.drag) S.set(fromE(e)); });
  function end(){ if(S.drag){ S.drag=false; if(onRelease) onRelease(S.v); } }
  el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end);
  S.set(init,true); return S;
}
function vSlider(el,H,kh,init,onChange){
  var knob=qs('.knob',el), lvl=qs('.lvl',el), S={el:el,knob:knob,v:init,drag:false};
  S.set=function(v,silent){ v=clamp(v,0,1); S.v=v; var y=Math.round(v*(H-kh)); knob.style.top=y+'px'; lvl.style.top=(y+Math.round(kh/2))+'px'; if(!silent&&onChange) onChange(v); };
  function fromE(e){ var r=el.getBoundingClientRect(), kr=knob.getBoundingClientRect(), k=kr.height||kh, span=r.height-k; return span<=0?0:(e.clientY-r.top-k/2)/span; }
  el.addEventListener('pointerdown',function(e){ S.drag=true; try{ el.setPointerCapture(e.pointerId); }catch(_){} S.set(fromE(e)); });
  el.addEventListener('pointermove',function(e){ if(S.drag) S.set(fromE(e)); });
  function end(){ S.drag=false; }
  el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end);
  S.set(init,true); return S;
}
function animateEq(target){
  var from=EQS.map(function(s){ return s.v; }), to=target.map(function(db){ return (12-db)/24; }), t0=performance.now();
  function f(t){ var k=Math.min(1,(t-t0)/450), e=k*k*(3-2*k); EQS.forEach(function(s,i){ s.set(from[i]+(to[i]-from[i])*e,true); EQV[i]=12-24*s.v; }); applyEq(); drawEqGraph(); if(k<1) requestAnimationFrame(f); }
  requestAnimationFrame(f);
}
function nextPreset(){ PRESET_I=(PRESET_I+1)%PRESETS.length; overrideMarq('PRESET: '+PRESETS[PRESET_I][0]); animateEq(PRESETS[PRESET_I][1]); }

/* ---------- pantallas LCD ---------- */
var lcdCtx,marqCtx,infoCtx,eqgCtx,plCtx,lcdBg;
var MARQ={dirty:true,off:0,img:null,w:0,ovr:null,ovrUntil:0};
var VZ_MODE_BARS=0,VZ_MODE_WAVE=1; var VZ={mode:VZ_MODE_BARS,bars:[],peaks:[]}; for(var vi=0;vi<19;vi++){ VZ.bars.push(0); VZ.peaks.push(0); }
// #7858: un clic en la pantalla alterna ESPECTRO ↔ OSCILOSCOPIO, lo anuncia en el marquee y se recuerda entre visitas.
var VZ_KEY='admiramp.vis.v1';
try{ if(localStorage.getItem(VZ_KEY)==='wave') VZ.mode=VZ_MODE_WAVE; }catch(e){}
function vizModeName(m){ return m===VZ_MODE_WAVE?'OSCILOSCOPIO':'ESPECTRO'; }
function toggleVizMode(){
  VZ.mode=VZ.mode===VZ_MODE_BARS?VZ_MODE_WAVE:VZ_MODE_BARS;
  try{ localStorage.setItem(VZ_KEY,VZ.mode===VZ_MODE_WAVE?'wave':'bars'); }catch(e){}
  var lcd=qs('#lcd'); if(lcd) lcd.title='Visualizador: '+vizModeName(VZ.mode).toLowerCase()+' (clic para cambiar)';
  overrideMarq('VIS: '+vizModeName(VZ.mode));
}
// Disparo del osciloscopio: empieza en el primer cruce por cero ascendente para que la onda quede quieta.
function vizTrigger(w,need){ var lim=Math.max(0,w.length-need); for(var i=1;i<lim;i++) if(w[i-1]<128&&w[i]>=128) return i; return 0; }
// Ganancia automática: la música llega a ±8 % de escala y en 7 px de alto se veía plana; se amplía hasta llenar la pantalla (máx. ×12), suavizada.
function vizScopeGain(w,from,need,prev){ var pk=0; for(var i=from;i<from+need&&i<w.length;i++){ var d=Math.abs(w[i]-128); if(d>pk) pk=d; } var target=Math.min(12,0.9/Math.max(pk/128,0.075)); return (prev||1)*0.8+target*0.2; }
function ampIsPlaying(){
  if(SEQ&&SEQ.playing) return true;
  var el=A.el;
  if(el&&el.paused===false&&el.ended!==true){
    var src=el.currentSrc||el.getAttribute('src')||'';
    if(src) return true;
  }
  return PL.state==='play';
}
function ampVisorState(){ return ampIsPlaying()?'play':(PL.state||'stop'); }
function playlistCount(){
  var n=CONFIG.tracks.length;
  if(n>0) return n;
  var box=qs('#plist');
  return box?box.querySelectorAll('.prow').length:0;
}
function playlistCounterText(cur,n,elapsedSec,totalSec){
  var total=Math.max(0,n|0);
  var idx=total===0?0:Math.min(Math.max((cur|0)+1,1),total);
  var totTxt=(isFinite(totalSec)&&totalSec>0)?fmt(totalSec):'--:--';
  return idx+'/'+total+' '+fmt(elapsedSec||0)+'/'+totTxt;
}
// Parar al acabar la canción actual: Ctrl+V o Ctrl+clic en ⏹, como en Winamp (#7960). Cualquier stop lo anula.
var AMP_STOP_AFTER=false;
function ampStopAfterKey(key,m){ m=m||{}; return !!(m.ctrlKey&&!m.altKey&&!m.metaKey&&String(key||'').toLowerCase()==='v'); }
function ampEndAction(o){ return o&&o.stopAfter?'stop':o&&o.repeatOne?'again':'next'; }
// #8025: REP cicla NO → TODAS → UNA (repetir la canción que suena), como en Winamp. ⏮/⏭ siguen moviendo de pista.
function ampRepeatNext(repeat,one){ return !repeat?{repeat:true,one:false}:!one?{repeat:true,one:true}:{repeat:false,one:false}; }
function ampRepeatInfo(repeat,one){ return repeat&&one?{label:'REP 1',marq:'REPETIR: UNA'}:repeat?{label:'REP',marq:'REPETIR: TODAS'}:{label:'REP',marq:'REPETIR: NO'}; }
function ampRepeatPaint(){ var b=qs('#tRep'); if(!b) return; var r=ampRepeatInfo(PL.repeat,PL.repeatOne); b.classList.toggle('on',!!PL.repeat); b.textContent=r.label; b.title='Repetir: '+(PL.repeat?(PL.repeatOne?'una':'todas'):'no')+' (R)'; }
function ampToggleStopAfter(){
  if(PL.state!=='play'&&PL.state!=='pause'){ overrideMarq('NADA SONANDO'); return; }
  AMP_STOP_AFTER=!AMP_STOP_AFTER; overrideMarq('PARAR AL ACABAR: '+(AMP_STOP_AFTER?'SI':'NO'));
}
var AMP_KEYS={z:'prev',x:'play',c:'pause',v:'stop',b:'next',s:'shuffle',r:'repeat',arrowleft:'back',arrowright:'fwd',arrowup:'volup',arrowdown:'voldown',j:'jump',q:'queue'};
function ampKeyAction(key,m){ m=m||{}; if(!key||m.ctrlKey||m.altKey||m.metaKey) return null; return AMP_KEYS[String(key).toLowerCase()]||null; }
function wheelVolume(v,dy,st){ st=st||0.05; v=clamp(+v||0,0,1); dy=+dy||0; if(!dy) return v; return Math.round(clamp(v+(dy<0?st:-st),0,1)*100)/100; }
/* «Saltar a canción» (J), como en Winamp: escribe para filtrar la lista, Enter o doble clic la reproduce (#7913). */
function ampJumpMatches(tracks,q){ function f(x){ x=String(x||''); if(x.normalize) x=x.normalize('NFD').replace(/[\u0300-\u036f]/g,''); return x.toLowerCase(); } var w=f(q).split(/\s+/).filter(Boolean), out=[]; (tracks||[]).forEach(function(t,i){ var h=f((i+1)+'. '+(t&&t.artist||'')+' - '+(t&&t.title||'')); if(w.every(function(x){ return h.indexOf(x)>=0; })) out.push(i); }); return out; }
function ampJumpDialog(){
  var old=qs('#ampjump'); if(old){ focusWin(old); var oi=qs('input',old); if(oi) oi.focus(); return; }
  var w=document.createElement('div'); w.id='ampjump'; w.className='win dlg'; w.style.width='330px';
  w.innerHTML='<div class="tb"><span class="t">Saltar a canción</span><span class="x gap">×</span></div><div class="body"><div class="amp-search"><input type="text" spellcheck="false" placeholder="Escribe parte del título o del artista"></div><div class="list"></div></div><div class="acts"><button class="btn" data-ok>Reproducir</button> <button class="btn" data-cancel>Cerrar</button></div>';
  __w95.desk.appendChild(w); w.style.left='150px'; w.style.top='70px';
  var inp=qs('input',w), list=qs('.list',w), hits=[], sel=0;
  function paint(){ list.replaceChildren(); hits.forEach(function(i,k){ var t=CONFIG.tracks[i], d=document.createElement('div'); d.textContent=(i+1)+'. '+(t.artist||'Admira Studio')+' - '+(t.title||''); if(k===sel) d.className='sel'; d.addEventListener('click',function(){ sel=k; paint(); }); d.addEventListener('dblclick',function(){ sel=k; go(); }); list.appendChild(d); }); var c=list.children[sel]; if(c&&c.scrollIntoView) c.scrollIntoView({block:'nearest'}); }
  function filter(){ hits=ampJumpMatches(CONFIG.tracks,inp.value); sel=0; paint(); }
  function close(){ removeTask('ampjump'); if(w.parentNode) w.parentNode.removeChild(w); }
  function go(){ if(!hits.length) return; var i=hits[sel]; close(); play(i); }
  inp.addEventListener('input',filter);
  inp.addEventListener('keydown',function(e){ e.stopPropagation(); if(e.key==='Enter'){ e.preventDefault(); go(); } else if(e.key==='Escape'){ e.preventDefault(); close(); } else if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); if(hits.length){ sel=(sel+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length; paint(); } } });
  qs('[data-ok]',w).addEventListener('click',go); qs('[data-cancel]',w).addEventListener('click',close); qs('.x.gap',w).addEventListener('click',close);
  addTask('ampjump','Saltar a canción','amp',[w]);
  makeDraggable(qs('.tb',w),w); w.addEventListener('pointerdown',function(){ focusWin(w); }); focusWin(w);
  filter(); setTimeout(function(){ try{ inp.focus(); }catch(e){} },0);
}
/* «Información de la pista» (Alt+3 o clic derecho en la lista), como en Winamp (#8002): de dónde viene y qué es.
   El enlace se muestra sin «?…» ni «#…», para no enseñar firmas ni tokens de las URL. */
function ampTrackOrigin(t){
  if(!t) return '';
  if(t.local) return 'Archivo de este ordenador (solo esta sesión)';
  if(t.imported) return 'Stock de admira.studio (añadida a mano)';
  if(t.from==='napster') return 'Descarga de Napster (#winamp)';
  if(t.from==='emision') return 'Emisión #winamp del player virtual-win95';
  if(t.src) return 'Stock de admira.studio (#winamp)';
  return 'Sintetizador de AdmirAmp';
}
function ampSafeLink(src){ var u=String(src||''); if(!/^https?:\/\//i.test(u)) return ''; return u.replace(/[?#].*$/,''); }
function ampTrackInfoRows(t,i,n,dur){
  if(!t) return [];
  var rows=[['Título',String(t.title||'').trim()||('Pista '+(i+1))],['Artista',String(t.artist||'Admira Studio').trim()],
    ['Duración',dur>0?fmt(dur):'desconocida'],['Posición',(i+1)+' de '+n],['Origen',ampTrackOrigin(t)]];
  if(t.local&&t.fileName) rows.push(['Fichero',String(t.fileName)]);
  var link=ampSafeLink(t.src); if(link) rows.push(['Enlace',link]);
  if(t.broken) rows.push(['Estado','No se puede reproducir']);
  return rows;
}
function ampInfoDialog(i){
  if(i==null) i=PL.sel; var t=CONFIG.tracks[i]; if(!t){ overrideMarq('LISTA VACIA'); return; }
  var old=qs('#ampinfo'); if(old){ removeTask('ampinfo'); old.parentNode.removeChild(old); }
  var w=document.createElement('div'); w.id='ampinfo'; w.className='win dlg'; w.style.width='360px';
  w.innerHTML='<div class="tb"><span class="t">Información de la pista</span><span class="x gap">×</span></div><div class="body"><table></table></div><div class="acts"><button class="btn" data-play>Reproducir</button> <button class="btn" data-copy>Copiar enlace</button> <button class="btn" data-cancel>Cerrar</button></div>';
  __w95.desk.appendChild(w); w.style.left='160px'; w.style.top='80px';
  var tb=qs('table',w), rows=ampTrackInfoRows(t,i,CONFIG.tracks.length,trackDur(i)), link=ampSafeLink(t.src);
  rows.forEach(function(r){ var tr=document.createElement('tr'), a=document.createElement('td'), b=document.createElement('td'); a.textContent=r[0]+':'; b.textContent=r[1]; b.className='v'; tr.appendChild(a); tr.appendChild(b); tb.appendChild(tr); });
  var cp=qs('[data-copy]',w); if(!link) cp.disabled=true;
  function close(){ removeTask('ampinfo'); if(w.parentNode) w.parentNode.removeChild(w); }
  cp.addEventListener('click',function(){ if(!link) return; var ok=function(){ cp.textContent='Copiado'; }; try{ navigator.clipboard.writeText(link).then(ok,function(){ cp.textContent='No se pudo'; }); }catch(e){ cp.textContent='No se pudo'; } });
  qs('[data-play]',w).addEventListener('click',function(){ close(); play(i); });
  qs('[data-cancel]',w).addEventListener('click',close); qs('.x.gap',w).addEventListener('click',close);
  w.addEventListener('keydown',function(e){ if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); close(); } });
  addTask('ampinfo','Información de la pista','amp',[w]);
  makeDraggable(qs('.tb',w),w); w.addEventListener('pointerdown',function(){ focusWin(w); }); focusWin(w);
  setTimeout(function(){ try{ qs('[data-cancel]',w).focus(); }catch(e){} },0);
}
/* Teclas multimedia y «Ahora suena» del sistema (Media Session API) mientras Winamp suena o está en pausa (#7918).
   Parado o cerrado suelta las teclas, para no quitárselas al Media Player ni a otras pestañas. */
function ampMediaMeta(st,i,t){ if(st==='stop'||!t) return null; return {title:String(t.title||'').trim()||('Pista '+(i+1)), artist:String(t.artist||'Admira Studio').trim(), album:'Winamp · admira.live', state:st==='pause'?'paused':'playing'}; }
var AMP_MS={key:'',on:false};
function ampMsSeek(d){ if(PL.state==='stop') return; var du=trackDur(PL.cur); if(!(du>0)) return; var t=clamp(elapsed()+d,0,du); seekTo(t/du); SEEK.set(t/du,true); }
function ampMediaSessionSync(force){
  var ms=navigator.mediaSession; if(!ms||typeof MediaMetadata==='undefined') return;
  var m=PL.open?ampMediaMeta(PL.state,PL.cur,CONFIG.tracks[PL.cur]):null, key=m?[PL.cur,m.title,m.artist,m.state].join('|'):'';
  if(key===AMP_MS.key&&!force) return; AMP_MS.key=key;
  var acts={play:function(){ if(PL.state!=='play') qs('#bPlay').click(); }, pause:function(){ if(PL.state==='play') qs('#bPause').click(); }, stop:function(){ qs('#bStop').click(); },
    previoustrack:function(){ qs('#bPrev').click(); }, nexttrack:function(){ qs('#bNext').click(); },
    seekbackward:function(){ ampMsSeek(-5); }, seekforward:function(){ ampMsSeek(5); }};
  try{
    if(!m){ if(AMP_MS.on){ Object.keys(acts).forEach(function(a){ try{ ms.setActionHandler(a,null); }catch(e){} }); ms.metadata=null; ms.playbackState='none'; AMP_MS.on=false; } return; }
    if(!AMP_MS.on){ Object.keys(acts).forEach(function(a){ try{ ms.setActionHandler(a,acts[a]); }catch(e){} }); AMP_MS.on=true; }
    ms.metadata=new MediaMetadata({title:m.title,artist:m.artist,album:m.album,artwork:[{src:'icons/amp-logo.png',sizes:'302x384',type:'image/png'}]});
    ms.playbackState=m.state;
  }catch(e){}
}
/* Lista de reproducción desplazable: rueda, barra lateral arrastrable y seguimiento de la canción actual (#7923). */
var PL_SCROLL={cur:-1};
function plScrollToRow(st,vh,row,rh){ rh=rh||12; var top=Math.max(0,row)*rh; if(top<st) return top; if(top+rh>st+vh) return Math.max(0,top+rh-vh); return st; }
function plThumbTop(st,sh,vh,th,kh){ kh=kh||18; var max=Math.max(0,sh-vh), room=Math.max(0,th-kh-2); if(!max) return 1; return 1+Math.round(clamp(st/max,0,1)*room); }
function plSyncThumb(){ var box=qs('#plist'), sb=qs('#plw .plsb'), k=sb&&sb.firstElementChild; if(!box||!k) return; k.style.top=plThumbTop(box.scrollTop,box.scrollHeight,box.clientHeight,sb.clientHeight,18)+'px'; }
/* Ventana de Winamp pulsada por última vez (amp, eqw o plw): decide si las flechas son del player o de la lista (#7928). */
var AMP_FOCUS='amp';
// Reordenar la lista de Winamp: arrastrar una fila o Alt+↑/↓ con la lista activa (#7986; portado al módulo #8052).
function ampMoveRemap(idx,from,to){ if(idx===from) return to; if(from<idx&&idx<=to) return idx-1; if(to<=idx&&idx<from) return idx+1; return idx; }
function ampMoveTrack(from,to){
  var n=CONFIG.tracks.length; from=from|0; to=clamp(to|0,0,n-1);
  if(!n||from<0||from>=n||from===to) return false;
  var t=CONFIG.tracks.splice(from,1)[0]; CONFIG.tracks.splice(to,0,t);
  PL.cur=ampMoveRemap(PL.cur,from,to); PL.sel=ampMoveRemap(PL.sel,from,to);
  if(typeof AMP_SORT!=='undefined'&&AMP_SORT){ AMP_SORT=null; if(typeof saveAmpListState==='function') saveAmpListState(); }
  MARQ.dirty=true; return true;
}
var PL_MOVE=null;
function ampRowAt(y,scrollTop,rowH,n){ if(!n) return 0; return clamp(Math.floor(((+y||0)+(+scrollTop||0))/(rowH||12)),0,n-1); }
// Arrastrar una fila de la lista la mueve en vivo, como en Winamp (#7986). El escritorio lo engancha una vez en init().
function ampWirePlaylistMove(){
  document.addEventListener('pointermove',function(e){
    if(!PL_MOVE) return;
    if(!(e.buttons&1)){ PL_MOVE=null; return; }
    if(!PL_MOVE.moved&&Math.abs(e.clientY-PL_MOVE.y)<4) return;
    var box=qs('#plist'), first=box&&box.querySelector('.prow'); if(!first) return;
    var r=box.getBoundingClientRect(), sc=(r.height/(box.clientHeight||1))||1, rh=first.offsetHeight||12;
    var to=ampRowAt((e.clientY-r.top)/sc,box.scrollTop,rh,CONFIG.tracks.length);
    if(!PL_MOVE.moved){ PL_MOVE.moved=true; PL.sel=PL_MOVE.i; }
    if(to!==PL_MOVE.i&&ampMoveTrack(PL_MOVE.i,to)){ PL_MOVE.i=to; renderPlaylist(); }
    var row=box.querySelectorAll('.prow')[PL_MOVE.i]; if(row) row.classList.add('mov');
    e.preventDefault();
  });
  document.addEventListener('pointerup',function(){ if(PL_MOVE&&PL_MOVE.moved){ var mv=PL_MOVE; renderPlaylist(); overrideMarq('MOVIDA A LA POSICION '+(mv.i+1)); setTimeout(function(){ if(PL_MOVE===mv) PL_MOVE=null; },0); } else PL_MOVE=null; });
}
function plKeyNav(k,sel,n,pg){ if(!n) return null; var s=clamp(sel|0,0,n-1), p=Math.max(1,pg|0); switch(k){ case 'ArrowDown': return {sel:Math.min(n-1,s+1),play:false}; case 'ArrowUp': return {sel:Math.max(0,s-1),play:false}; case 'PageDown': return {sel:Math.min(n-1,s+p),play:false}; case 'PageUp': return {sel:Math.max(0,s-p),play:false}; case 'Home': return {sel:0,play:false}; case 'End': return {sel:n-1,play:false}; case 'Enter': return {sel:s,play:true}; } return null; }
function plRowTitle(i,t,time){ t=t||{}; var n=(i+1)+'. '+(t.artist||'Admira Studio')+' - '+(t.title||''); return (time&&/\d/.test(time))?n+' ('+time+')':n; }
/* Barra de tareas: el botón de Winamp muestra la canción que suena, como el original (#7905). */
function ampTaskLabel(st,i,t,base){ base=base||'Winamp'; if(st==='stop'||!t) return base; var a=String(t.artist||'Admira Studio').trim(), ti=String(t.title||'').trim(); return (i+1)+'. '+a+(ti?' - '+ti:'')+' - '+base+(st==='pause'?' [Pausa]':''); }
function ampTaskSync(){ var tk=__w95.TASKS.amp; if(!tk) return; var l=ampTaskLabel(PL.state,PL.cur,CONFIG.tracks[PL.cur],CONFIG.names.player), sp=tk.btn.lastChild; if(sp.textContent===l) return; sp.textContent=l; tk.btn.title=l; }

function overrideMarq(s){ MARQ.ovr=s; MARQ.ovrUntil=now()+1300; }
function buildMarq(){ var t=CONFIG.tracks[PL.cur]; if(!t){ MARQ.img=null; MARQ.w=0; MARQ.dirty=false; return; } var s=(PL.cur+1)+'. '+t.artist+' - '+t.title+' ('+trackTime(PL.cur)+')  ***  '; var c=document.createElement('canvas'); c.width=Math.max(1,textW(s,1)); c.height=7; drawText(c.getContext('2d'),s,0,0,1,'#00e000'); MARQ.img=c; MARQ.w=c.width; MARQ.dirty=false; }
function drawMarq(dt){
  var c=marqCtx; if(!c) return;
  c.fillStyle='#000'; c.fillRect(0,0,155,11);
  if(MARQ.ovr&&now()<MARQ.ovrUntil){ drawText(c,MARQ.ovr,2,2,1,'#00e000'); return; }
  MARQ.ovr=null; if(MARQ.dirty) buildMarq();
  if(!MARQ.img) return;
  if(MARQ.w<=151){ c.drawImage(MARQ.img,2,2); return; }
  MARQ.off=(MARQ.off+Math.min(dt,100)*0.028)%MARQ.w; var x=-Math.floor(MARQ.off);
  c.drawImage(MARQ.img,x,2); c.drawImage(MARQ.img,x+MARQ.w,2);
}
function getBands(t){
  var out=[], i, real=false, tr=CONFIG.tracks[PL.cur], fakeOk=!(tr&&tr.src);
  if(ampIsPlaying()&&audioRunning()&&A.analyser){
    A.analyser.getByteFrequencyData(A.freq); var sum=0;
    for(i=0;i<19;i++){ var m=0; for(var b=A.edges[i];b<A.edges[i+1];b++) if(A.freq[b]>m) m=A.freq[b]; sum+=m; out.push(Math.pow(m/255,0.85)); }
    real=sum>0;
  }
  if(!real){
    out=[];
    if(fakeOk&&ampIsPlaying()&&tr){
      var beat=(elapsed()*(tr.bpm||120)/60)%1, pulse=Math.exp(-beat*6);
      for(i=0;i<19;i++) out.push(clamp(0.28+0.22*Math.sin(t/180+i*0.9)*Math.sin(t/410+i*0.3)+(i<7?pulse*0.6*(1-i/7):0)+Math.random()*0.15,0,1)*(1-i/38));
    } else for(i=0;i<19;i++) out.push(0);
  }
  return out;
}
function drawViz(c,t){
  var x0=8,y0=22,H=16,i,y;
  if(VZ.mode===VZ_MODE_BARS){
    var v=getBands(t);
    for(i=0;i<19;i++){
      VZ.bars[i]=Math.max(v[i],VZ.bars[i]*0.82);
      var h=Math.round(VZ.bars[i]*H); VZ.peaks[i]=Math.max(VZ.peaks[i]-0.3,h);
      for(y=0;y<h;y++){ c.fillStyle=VCOL[y]; c.fillRect(x0+i*4,y0+H-1-y,3,1); }
      var p=Math.round(VZ.peaks[i]); if(p>0){ c.fillStyle='#c8c8c8'; c.fillRect(x0+i*4,y0+H-1-p,3,1); }
    }
  } else {
    c.fillStyle='#00e000'; var prev=null, useReal=ampIsPlaying()&&audioRunning();
    var trig=0; if(useReal){ A.analyser.getByteTimeDomainData(A.wave); trig=vizTrigger(A.wave,76*6); VZ.gain=vizScopeGain(A.wave,trig,76*6,VZ.gain); }
    for(var x=0;x<76;x++){
      var s;
      if(useReal) s=(A.wave[trig+x*6]-128)/128*VZ.gain; else s=ampIsPlaying()?Math.sin(t/90+x*0.35)*Math.sin(t/700+x*0.05)*0.8:0;
      y=Math.round(y0+7-clamp(s,-1,1)*7);
      var top=prev===null?y:Math.min(y,prev), hh=prev===null?1:Math.abs(y-prev)+1;
      c.fillRect(x0+x,top,1,hh); prev=y;
    }
  }
}
/* Tiempo del LCD: clic sobre los dígitos alterna transcurrido / restante, como en Winamp (#7886). */
var LCD_TIME={remaining:false}; try{ LCD_TIME.remaining=localStorage.getItem('admiramp.timeRemaining')==='1'; }catch(e){}
function lcdTimeText(el,d,rem){ el=Math.max(0,+el||0); d=+d||0; if(rem&&d>0){ var r=Math.max(0,d-el); return {neg:true,text:pad2(r/60)+':'+pad2(r%60)}; } return {neg:false,text:pad2(el/60)+':'+pad2(el%60)}; }
function lcdHitsTime(y,h){ h=h||42; return y>=0&&y<h*0.45; }
/* Windowshade (#7821): solo cambia la vista; no toca el audio, la lista ni el estado del reproductor. */
function ampIsShaded(){ var a=qs('#amp'); return !!(a&&a.classList.contains('shade')); }
function setAmpShade(on){
  var a=qs('#amp'); if(!a) return;
  if(on&&a.classList.contains('max')) winRestore(a);
  a.classList.toggle('shade',!!on);
  var b=qs('#ampShade'); if(b) b.title=on?'Salir del modo Windowshade':'Modo Windowshade (reducir a una franja)';
  if(!on) layoutSkin(a);
  reflowAmpDocks();
  if(on) drawShade();
  if(__w95.MODE==='interactive'&&typeof saveDeskLayout==='function') saveDeskLayout();
}
function toggleAmpShade(){ setAmpShade(!ampIsShaded()); }
function drawShade(){
  var cv=qs('#ampShadeLcd'); if(!cv) return; var c=cv.getContext('2d'); if(!c) return;
  c.fillStyle='#000'; c.fillRect(0,0,cv.width,cv.height);
  var st=ampVisorState(), e=st==='stop'?0:elapsed();
  drawText(c,pad2(e/60)+':'+pad2(e%60),1,1,1,st==='play'?'#00e000':st==='pause'?'#e0a000':'#3c6e3c');
  if(MARQ.dirty) buildMarq();
  if(MARQ.img){ var x0=40, w=cv.width-x0-1; c.save(); c.beginPath(); c.rect(x0,0,w,cv.height); c.clip(); var x=x0-Math.floor(MARQ.off||0); c.drawImage(MARQ.img,x,1); if(MARQ.w>w) c.drawImage(MARQ.img,x+MARQ.w,1); c.restore(); }
}

function drawLCD(t){
  var c=lcdCtx; if(!c||!lcdBg) return; c.drawImage(lcdBg,0,0);
  var st=ampVisorState();
  if(st==='play'){ c.fillStyle='#00e000'; for(var r=0;r<7;r++) c.fillRect(3,4+r,r<4?r+1:7-r,1); }
  else if(st==='pause'){ c.fillStyle='#e0a000'; c.fillRect(3,4,2,7); c.fillRect(6,4,2,7); }
  else { c.fillStyle='#a03030'; c.fillRect(3,4,7,7); }
  if(st!=='stop'&&!(st==='pause'&&Math.floor(t/500)%2===0)){ var lt=lcdTimeText(elapsed(),trackDur(PL.cur),LCD_TIME.remaining); if(lt.neg) drawText(c,'-',13,7,1,'#00e000'); drawText(c,lt.text,20,3,2,'#00e000'); }
  drawViz(c,t);
}
var AMP_MP3_BR={
  '3-3':[0,32,64,96,128,160,192,224,256,288,320,352,384,416,448],
  '3-2':[0,32,48,56,64,80,96,112,128,160,192,224,256,320,384],
  '3-1':[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],
  '2-3':[0,32,48,56,64,80,96,112,128,144,160,176,192,224,256],
  '2-2':[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160],
  '2-1':[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]
};
function ampFmtNeed(b){
  if(b&&b.length>=10&&b[0]===0x49&&b[1]===0x44&&b[2]===0x33){
    var sz=((b[6]&127)<<21)|((b[7]&127)<<14)|((b[8]&127)<<7)|(b[9]&127);
    return Math.min(10+sz+(b[5]&16?10:0)+4096,1048576);
  }
  return 16384;
}
function ampMp3Frame(b,i){
  if(i+4>b.length||b[i]!==0xFF||(b[i+1]&0xE0)!==0xE0) return null;
  var ver=(b[i+1]>>3)&3, lay=(b[i+1]>>1)&3, bri=(b[i+2]>>4)&15, sri=(b[i+2]>>2)&3, pad=(b[i+2]>>1)&1, mode=(b[i+3]>>6)&3;
  if(ver===1||lay===0||bri===0||bri===15||sri===3) return null;
  var kbps=AMP_MP3_BR[(ver===3?3:2)+'-'+lay][bri], hz=[44100,48000,32000][sri]/(ver===3?1:ver===2?2:4);
  var len=lay===3?Math.floor(12*kbps*1000/hz+pad)*4:Math.floor((ver!==3&&lay===1?72:144)*kbps*1000/hz)+pad;
  return {kbps:kbps,hz:hz,channels:mode===3?1:2,len:len,ver:ver,lay:lay};
}
function ampAudioFormat(b){
  if(!b||b.length<12) return null;
  var s=function(o,n){ var r=''; for(var k=0;k<n;k++) r+=String.fromCharCode(b[o+k]); return r; };
  var u32=function(o){ return (b[o]|(b[o+1]<<8)|(b[o+2]<<16))+b[o+3]*16777216; };
  if(s(0,4)==='RIFF'&&s(8,4)==='WAVE'){
    for(var o=12;o+8<=b.length;){
      var id=s(o,4), n=u32(o+4);
      if(id==='fmt '&&o+24<=b.length){ var ch=b[o+10]|(b[o+11]<<8), hz=u32(o+12), bps=u32(o+16); if(!ch||!hz) return null; return {kind:'wav',kbps:Math.round(bps*8/1000),hz:hz,channels:ch,vbr:false}; }
      o+=8+n+(n&1);
    }
    return null;
  }
  var i=0;
  if(s(0,3)==='ID3'){ i=10+(((b[6]&127)<<21)|((b[7]&127)<<14)|((b[8]&127)<<7)|(b[9]&127))+(b[5]&16?10:0); }
  for(var lim=Math.min(b.length-4,i+65536);i<lim;i++){
    var f=ampMp3Frame(b,i); if(!f) continue;
    var nx=ampMp3Frame(b,i+f.len);
    if(!nx&&i+f.len+4<=b.length) continue;
    var side=f.ver===3?(f.channels===1?17:32):(f.channels===1?9:17), tag=s(i+4+side,4);
    return {kind:'mp3',kbps:f.kbps,hz:f.hz,channels:f.channels,vbr:tag==='Xing'||s(i+36,4)==='VBRI'};
  }
  return null;
}
function ampInfoKbps(fmt,bytes,dur){
  if(!fmt) return 0;
  if(fmt.vbr&&bytes>0&&dur>0) return Math.round(bytes*8/dur/1000);
  return fmt.kbps||0;
}
function ampInfoLayout(kbps){
  var t=kbps>0?String(Math.min(9999,Math.round(kbps))):'';
  return {text:t,x:t.length>3?0:20-6*t.length,labelX:t.length>3?25:22};
}
var AMP_FMT=Object.create(null);
var AMP_FMT_KEY='admiramp.formatos.v1', AMP_FMT_SAVED=null;
function ampFmtSaved(){
  if(AMP_FMT_SAVED) return AMP_FMT_SAVED;
  AMP_FMT_SAVED=Object.create(null);
  try{ var o=typeof localStorage!=='undefined'?JSON.parse(localStorage.getItem(AMP_FMT_KEY)||'null'):null; if(o&&typeof o==='object') Object.keys(o).forEach(function(k){ if(o[k]&&o[k].fmt) AMP_FMT_SAVED[k]=o[k]; }); }catch(e){}
  return AMP_FMT_SAVED;
}
function ampFmtStore(src,v){
  if(!src||/^(blob:|file:|data:)/i.test(src)||!v||!v.fmt) return;
  var all=ampFmtSaved(); delete all[src]; all[src]=v;
  var keys=Object.keys(all); if(keys.length>1000) keys.slice(0,keys.length-1000).forEach(function(k){ delete all[k]; });
  try{ if(typeof localStorage!=='undefined') localStorage.setItem(AMP_FMT_KEY,JSON.stringify(all)); }catch(e){}
}
function ampFmtProbe(src,propioLocal){
  if(!src||AMP_FMT[src]||!A.el||typeof fetch!=='function') return;
  var guardado=ampFmtSaved()[src]; if(guardado){ AMP_FMT[src]=guardado; return; }
  var url=A.el.src||A.el.currentSrc; if(!url) return; // src: currentSrc aún apunta a la pista anterior justo tras cambiarla
  AMP_FMT[src]={pending:true};
  var ctl=typeof AbortController==='function'?new AbortController():null, total=0;
  var localPropio='';
  var fuente=/^blob:/.test(url)?Promise.resolve(url):ampTieneDescargas()?ampAudioLocal(src).then(function(r){
    if(r.guardada){ if(!r.local) throw 0; localPropio=r.local; return r.local; }
    if(typeof navigator!=='undefined'&&navigator.onLine===false) throw 0;
    return url;
  }):Promise.resolve(url);
  fuente.then(function(u){ return fetch(u,{headers:{Range:'bytes=0-1048575'},signal:ctl&&ctl.signal}); }).then(function(r){
    if(!r.ok||!r.body) throw 0;
    var cr=r.headers.get('content-range'), cl=r.headers.get('content-length');
    total=cr&&/\/(\d+)$/.test(cr)?+RegExp.$1:(r.status===200&&cl?+cl:0);
    var rd=r.body.getReader(), parts=[], got=0, need=10;
    function joined(){ var out=new Uint8Array(got), o=0; parts.forEach(function(p){ out.set(p,o); o+=p.length; }); return out; }
    function step(){ return rd.read().then(function(x){
      if(!x.done&&x.value){ parts.push(x.value); got+=x.value.length; if(got>=10&&need===10) need=ampFmtNeed(joined()); }
      if(x.done||got>=need){ try{ ctl?ctl.abort():rd.cancel(); }catch(e){} return joined(); }
      return step();
    }); }
    return step();
  }).then(function(b){
    var f=ampAudioFormat(b); AMP_FMT[src]=f?{fmt:f,bytes:total}:{none:true}; ampFmtStore(src,AMP_FMT[src]);
  }).catch(function(){ AMP_FMT[src]={none:true}; }).finally(function(){ ampLiberarAudioLocal(localPropio); });
}
function ampFmtNow(){
  var t=CONFIG.tracks[PL.cur], e=t&&AMP_FMT[t.src];
  if(!e||!e.fmt) return null;
  return {kbps:ampInfoKbps(e.fmt,e.bytes,trackDur(PL.cur)),khz:Math.round(e.fmt.hz/1000),channels:e.fmt.channels};
}
// #8007: KBPS/KHZ/MONO-STEREO salen de la cabecera real del archivo (WAV/MP3); si no se puede leer, el visor queda vacío en vez de inventar 128/44.
function drawInfo(){
  var c=infoCtx, on=ampVisorState()!=='stop'; if(!c) return; c.fillStyle='#000'; c.fillRect(0,0,155,9);
  var f=on?ampFmtNow():null, lay=ampInfoLayout(f?f.kbps:0);
  if(f){ drawText(c,lay.text,lay.x,1,1,'#00e000'); if(f.khz) drawText(c,String(f.khz),f.khz>99?46:52,1,1,'#00e000'); }
  drawText(c,'KBPS',lay.labelX,1,1,'#3c6e3c'); drawText(c,'KHZ',66,1,1,'#3c6e3c');
  drawText(c,'MONO',92,1,1,f&&f.channels===1?'#00e000':'#2a4a2a'); drawText(c,'STEREO',119,1,1,f&&f.channels>1?'#00e000':'#2a4a2a');
}
function drawPlInfo(){
  var c=plCtx; if(!c) return;
  var n=playlistCount(), tot=trackDur(PL.cur), W=(c.canvas&&c.canvas.width)||84;
  var elap=ampVisorState()==='stop'?0:elapsed();
  c.fillStyle='#000'; c.fillRect(0,0,W,9);
  drawText(c,playlistCounterText(PL.cur,n,elap,tot),2,1,1,'#00e000');
}
function eqLiveWaveNow(width){
  var W=width||113, out=[], i;
  for(i=0;i<W;i++) out.push(0);
  if(!(ampIsPlaying()&&audioRunning()&&A.analyser&&A.wave)) return out;
  A.analyser.getByteTimeDomainData(A.wave);
  var len=A.wave.length; if(!len) return out;
  for(i=0;i<W;i++){
    var idx=W===1?0:Math.round(i*(len-1)/(W-1));
    out[i]=(A.wave[idx]-128)/128;
  }
  return out;
}
function drawEqGraph(){
  var c=eqgCtx; if(!c) return;
  var W=113,H=19,EV=PL.eqOn?EQV:[0,0,0,0,0,0,0,0,0,0], wave=eqLiveWaveNow(W), i, x, prev=null;
  c.fillStyle='#000'; c.fillRect(0,0,W,H);
  c.fillStyle='#2e2e3a'; for(var gx=0;gx<W;gx+=2) c.fillRect(gx,9,1,1);
  c.fillStyle='#00e000';
  for(x=0;x<W;x++){
    var y=clamp(Math.round(9-clamp(wave[x]||0,-1,1)*8),1,H-2);
    var top=prev===null?y:Math.min(y,prev), hh=prev===null?1:Math.abs(y-prev)+1;
    c.fillRect(x,top,1,hh); prev=y;
  }
  var sp=(W-8)/9; prev=null;
  for(x=0;x<W;x++){
    var fx=(x-4)/sp, ii=clamp(Math.floor(fx),0,8), fr=clamp(fx-ii,0,1), e=(1-Math.cos(fr*Math.PI))/2;
    var ya=9-EV[ii]/12*8, yb=9-EV[ii+1]/12*8, y=clamp(Math.round(ya+(yb-ya)*e),1,H-2);
    var top=prev===null?y:Math.min(y,prev), hh=prev===null?1:Math.abs(y-prev)+1;
    c.fillStyle='#ffe44a'; c.fillRect(x,top,1,hh); prev=y;
  }
}
function ampPaintPlaylistRows(){
  var box=qs('#plist'); if(!box) return;
  var lib=typeof ampOfflineLib==='function'?ampOfflineLib():null, est=lib&&lib.estadosDescarga;
  qsa('.prow',box).forEach(function(r,i){
    r.classList.toggle('cur',i===PL.cur);
    r.classList.toggle('sel',i===PL.sel);
    r.classList.toggle('bad',!!(CONFIG.tracks[i]&&CONFIG.tracks[i].broken));
    r.classList.toggle('nodl',!!(CONFIG.tracks[i]&&CONFIG.tracks[i].offlineMissing));
    var e=est?est.estadoDe(CONFIG.tracks[i]):'pendiente';
    if(r.getAttribute('data-dl')!==e){
      r.setAttribute('data-dl',e);
      r.setAttribute('data-dl-texto',e==='descargada'?'Descargada':e==='descargando'?'Descargando':'Sin descargar');
    }
    ampPintarBarrido(r,CONFIG.tracks[i],e,est);
  });
  try{ if(window.Win95WinampUnidades&&typeof window.Win95WinampUnidades.pintar==='function') window.Win95WinampUnidades.pintar(); }catch(e){}
}
/* Barrido del título (Carlos, 2-ene-2027): blanco pendiente → el rojo avanza por el texto → verde al terminar. */
function ampPintarBarrido(r,t,e,est){
  var n=r.querySelector?r.querySelector('.n'):(r.firstChild&&r.firstChild.className==='n'?r.firstChild:null); if(!n) return;
  var uni=null;
  try{ if(window.Win95WinampUnidades&&typeof window.Win95WinampUnidades.estadoFila==='function') uni=window.Win95WinampUnidades.estadoFila(t); }catch(x){}
  var pct=0;
  if(uni){ e=uni.estado; pct=uni.pct; if(r.getAttribute('data-dl')!==e) r.setAttribute('data-dl',e); }
  else if(e==='descargando'&&est&&typeof est.progresoDe==='function') pct=est.progresoDe(t);
  var barrido=e==='descargando';
  if(n.classList) n.classList.toggle('dl-barrido',barrido);
  if(barrido&&n.style&&n.style.setProperty){ var v=String(Math.max(0,Math.min(100,Math.round(pct||0)))); if(n.style&&n.style.getPropertyValue&&n.style.getPropertyValue('--dl-pct')!==v) n.style.setProperty('--dl-pct',v); }
  else if(n.style&&n.style.removeProperty) n.style.removeProperty('--dl-pct');
}
/* Solo consulta el disco (nunca la red) y cambia únicamente el color de las filas existentes. */
var AMP_DL_TIMER=0, AMP_DL_SUB=null;
function ampComprobarDescargas(){
  var lib=ampOfflineLib(), cache=ampOfflineCache();
  if(!lib||!cache||!lib.estadosDescarga||!PL.open) return;
  if(AMP_DL_SUB!==lib.estadosDescarga){
    AMP_DL_SUB=lib.estadosDescarga;
    lib.estadosDescarga.alCambiar(function(){ ampPaintPlaylistRows(); });
  }
  if(AMP_DL_TIMER) return;
  AMP_DL_TIMER=setTimeout(function(){
    AMP_DL_TIMER=0;
    lib.estadosDescarga.comprobar(cache,CONFIG.tracks).catch(function(){});
  },0);
}
// El clic solo marca la fila: un renderPlaylist() aquí destruiría el nodo y el doble clic no llegaría a disparar play().
function ampSelectPlaylistRow(i){
  if(i==null||i<0||i>=CONFIG.tracks.length) return;
  PL.sel=i;
  ampPaintPlaylistRows();
}
function renderPlaylist(){
  var box=qs('#plist'); if(!box) return;
  var keepTop=box.scrollTop;
  box.replaceChildren();
  CONFIG.tracks.forEach(function(t,i){
    var r=document.createElement('div'); r.className='prow'; r.innerHTML='<span class="n"></span><span class="d"></span>';
    r.firstChild.textContent=(i+1)+'. '+(t.artist||'Admira Studio')+' - '+(t.title||'')+(t.offlineMissing?' · sin descargar':''); var qm=ampQueueMark(AMP_QUEUE,ampTrackKey(t)); r.lastChild.textContent=(qm?'['+qm+'] ':'')+trackTime(i);
    // Nombre completo y duración al pasar el ratón: la fila recorta los títulos largos (#7932).
    r.title=plRowTitle(i,t,trackTime(i));
    r.addEventListener('pointerdown',function(e){ if(e.button===0&&e.pointerType!=='touch') PL_MOVE={i:i,y:e.clientY,moved:false}; });
    // Tras arrastrar (#7986) el clic no selecciona ni reproduce: este oyente va antes y lo corta.
    r.addEventListener('click',function(e){ if(PL_MOVE&&PL_MOVE.moved){ PL_MOVE=null; e.stopImmediatePropagation(); return; } PL_MOVE=null; });
    r.addEventListener('click',function(e){ ampSelectPlaylistRow(i); if(e.isTrusted&&__w95.lastPointerType==='touch') play(i); });
    r.addEventListener('dblclick',function(e){ e.preventDefault(); play(i); });
    r.addEventListener('contextmenu',function(e){ e.preventDefault(); e.stopPropagation(); ampSelectPlaylistRow(i); ampInfoDialog(i); });
    box.appendChild(r);
  });
  ampPaintPlaylistRows();
  ampComprobarDescargas();
  box.scrollTop=keepTop;
  // Sigue a la canción que suena cuando cambia (como Winamp): la fila actual entra en vista moviendo lo mínimo (#7923).
  if(PL_SCROLL.cur!==PL.cur){ PL_SCROLL.cur=PL.cur; box.scrollTop=plScrollToRow(box.scrollTop,box.clientHeight,PL.cur,12); }
  plSyncThumb();
  if(typeof drawPlInfo==='function') drawPlInfo();
  ampProbeDurations();
}

/* ---------- AdmirAmp: imán, acoplamiento y escalado ---------- */
var AMP_DOCKS={};
var AMP_IDS=['amp','eqw','plw'];
var AMP_MAGNET=16;
function isAmpWin(el){ return !!(el&&(el.id==='amp'||el.id==='eqw'||el.id==='plw')); }
function ampVisible(el){ return !!(el&&el.style.display!=='none'&&el.getAttribute('data-hidden')!=='1'); }
function ampLayoutBox(id,raw){
  raw=raw||{};
  var sizes={amp:{w:275,h:116},eqw:{w:275,h:116},plw:{w:275,h:150}};
  var fb=sizes[id]||{w:275,h:116}, hidden=!!raw.hidden;
  var ow=isFinite(raw.offsetW)?+raw.offsetW:0, oh=isFinite(raw.offsetH)?+raw.offsetH:0;
  var useStyle=hidden||ow<1||oh<1;
  var l=useStyle?(isFinite(raw.styleL)?+raw.styleL:(isFinite(raw.offsetL)?+raw.offsetL:0)):(isFinite(raw.offsetL)?+raw.offsetL:0);
  var t=useStyle?(isFinite(raw.styleT)?+raw.styleT:(isFinite(raw.offsetT)?+raw.offsetT:0)):(isFinite(raw.offsetT)?+raw.offsetT:0);
  var w=useStyle?((isFinite(raw.styleW)&&raw.styleW)?+raw.styleW:ow||fb.w):ow;
  var h=useStyle?((isFinite(raw.styleH)&&raw.styleH)?+raw.styleH:oh||fb.h):oh;
  return {id:id,l:l,t:t,w:w,h:h,r:l+w,b:t+h};
}
function ampBox(el){
  return ampLayoutBox(el.id,{
    hidden:!ampVisible(el),
    offsetL:el.offsetLeft,offsetT:el.offsetTop,offsetW:el.offsetWidth,offsetH:el.offsetHeight,
    styleL:parseInt(el.style.left,10),styleT:parseInt(el.style.top,10),
    styleW:parseInt(el.style.width,10),styleH:parseInt(el.style.height,10)
  });
}
function ampPositions(){ var o={}; AMP_IDS.forEach(function(id){ var el=qs('#'+id); if(el) o[id]=ampBox(el); }); return o; }
function placeAmpEl(el,l,t){
  var w=el.offsetWidth||parseInt(el.style.width,10)||275;
  l=Math.round(clampWinLeft(l,w));
  t=Math.round(clamp(t,0,__w95.DESK_TOP_MAX));
  el.style.left=l+'px'; el.style.top=t+'px';
}
function ampVisMap(){ return {amp:ampVisible(qs('#amp')),eqw:ampVisible(qs('#eqw')),plw:ampVisible(qs('#plw'))}; }
function visibleDockParent(docks,id,visible){
  var d=docks&&docks[id]; if(!d) return null;
  var cur=d.parentId, seen={};
  while(cur){
    if(seen[cur]) return 'amp';
    seen[cur]=1;
    if(visible[cur]!==false) return cur;
    cur=(docks[cur]&&docks[cur].parentId)||(cur==='amp'?null:'amp');
  }
  return 'amp';
}
function restackAmpWindows(positions,visible){
  var amp=positions&&positions.amp; if(!amp) return {positions:positions||{},docks:{}};
  var visEq=!!visible.eqw, visPl=!!visible.plw;
  var eqSize=positions.eqw||{w:275,h:116}, plSize=positions.plw||{w:275,h:150};
  var next={}, docks={}, x=amp.l, y=amp.b;
  next.amp={id:'amp',l:amp.l,t:amp.t,w:amp.w,h:amp.h,r:amp.l+amp.w,b:amp.t+amp.h};
  docks.eqw={parentId:'amp',side:'bottom',align:0};
  next.eqw={id:'eqw',l:x,t:y,w:eqSize.w,h:eqSize.h,r:x+eqSize.w,b:y+eqSize.h};
  if(visEq) y=next.eqw.b;
  docks.plw={parentId:visEq?'eqw':'amp',side:'bottom',align:0};
  next.plw={id:'plw',l:x,t:y,w:plSize.w,h:plSize.h,r:x+plSize.w,b:y+plSize.h};
  return {positions:next,docks:docks};
}
function restackAmpDefault(){
  var pos=ampPositions(), r=restackAmpWindows(pos,ampVisMap()), id, el, p;
  AMP_DOCKS={};
  Object.keys(r.docks).forEach(function(k){ AMP_DOCKS[k]=r.docks[k]; });
  AMP_IDS.forEach(function(id){
    el=qs('#'+id); p=r.positions[id];
    if(el&&p&&id!=='amp') placeAmpEl(el,p.l,p.t);
  });
}
function shouldUndockOnPointer(dx,dy,threshold){
  if(threshold==null) threshold=4;
  return Math.abs(dx)>=threshold||Math.abs(dy)>=threshold;
}
function ampCluster(id){
  var graph={}, add=function(a,b){ if(!a||!b) return; (graph[a]||(graph[a]=[])).push(b); (graph[b]||(graph[b]=[])).push(a); };
  Object.keys(AMP_DOCKS).forEach(function(c){ if(AMP_DOCKS[c]&&AMP_DOCKS[c].parentId) add(c,AMP_DOCKS[c].parentId); });
  var out=[], seen={}, stack=[id];
  while(stack.length){ var n=stack.pop(); if(!n||seen[n]) continue; seen[n]=1; out.push(n); (graph[n]||[]).forEach(function(m){ stack.push(m); }); }
  return out;
}
function ampDescendants(id){
  var out=[], seen={}; seen[id]=1;
  function walk(p){ Object.keys(AMP_DOCKS).forEach(function(c){ if(AMP_DOCKS[c]&&AMP_DOCKS[c].parentId===p&&!seen[c]){ seen[c]=1; out.push(c); walk(c); } }); }
  walk(id); return out;
}
function undockAmp(id){ var n={}; Object.keys(AMP_DOCKS).forEach(function(k){ if(k!==id) n[k]=AMP_DOCKS[k]; }); AMP_DOCKS=n; }
function setAmpDock(id,dock){
  if(!id) return;
  if(!dock||!dock.parentId||dock.parentId===id){ undockAmp(id); return; }
  AMP_DOCKS[id]={parentId:dock.parentId,side:dock.side,align:dock.align||0};
  var seen={}, cur=id;
  while(AMP_DOCKS[cur]&&AMP_DOCKS[cur].parentId){
    if(seen[cur]){ undockAmp(id); return; }
    seen[cur]=1; cur=AMP_DOCKS[cur].parentId;
    if(cur===id){ undockAmp(id); return; }
  }
}
function snapAmpWindow(moving,others,threshold){
  threshold=threshold==null?AMP_MAGNET:threshold;
  var orig=moving, best=null, bestDist=threshold+0.0001, sl=orig.l, st=orig.t;
  (others||[]).forEach(function(o){
    if(!o||o.id===orig.id) return;
    var overlapX=Math.min(orig.r,o.r)-Math.max(orig.l,o.l);
    var overlapY=Math.min(orig.b,o.b)-Math.max(orig.t,o.t);
    var cands=[];
    if(overlapX>-threshold){ cands.push({side:'bottom',dist:orig.t-o.b,l:orig.l,t:o.b,o:o}); cands.push({side:'top',dist:orig.b-o.t,l:orig.l,t:o.t-orig.h,o:o}); }
    if(overlapY>-threshold){ cands.push({side:'right',dist:orig.l-o.r,l:o.r,t:orig.t,o:o}); cands.push({side:'left',dist:orig.r-o.l,l:o.l-orig.w,t:orig.t,o:o}); }
    cands.forEach(function(c){ var d=Math.abs(c.dist); if(d<=threshold&&d<bestDist){ bestDist=d; best={parentId:c.o.id,side:c.side,align:0,o:c.o}; sl=c.l; st=c.t; } });
  });
  if(best){
    var o=best.o;
    if(best.side==='bottom'||best.side==='top'){
      if(Math.abs(sl-o.l)<=threshold) sl=o.l;
      else if(Math.abs(sl+orig.w-o.r)<=threshold) sl=o.r-orig.w;
      best.align=sl-o.l;
    } else {
      if(Math.abs(st-o.t)<=threshold) st=o.t;
      else if(Math.abs(st+orig.h-o.b)<=threshold) st=o.b-orig.h;
      best.align=st-o.t;
    }
    delete best.o;
  }
  return {l:sl,t:st,dock:best};
}
function placeAgainstAmp(p,c,side,align){
  align=align||0;
  if(side==='bottom') return {l:p.l+align,t:p.b};
  if(side==='top') return {l:p.l+align,t:p.t-c.h};
  if(side==='right') return {l:p.r,t:p.t+align};
  if(side==='left') return {l:p.l-c.w,t:p.t+align};
  return {l:c.l,t:c.t};
}
function reflowAmpDocks(){
  var pos=ampPositions(), vis=ampVisMap(), placed={}, id, guard=0, progress, d, loc, el, parentId, same;
  AMP_IDS.forEach(function(i){ if(!AMP_DOCKS[i]||vis[i]===false) placed[i]=1; });
  placed.amp=1;
  while(guard++<20){
    progress=false;
    for(id in AMP_DOCKS){
      d=AMP_DOCKS[id]; if(!d||placed[id]||!pos[id]) continue;
      if(vis[id]===false){ placed[id]=1; continue; }
      parentId=visibleDockParent(AMP_DOCKS,id,vis)||d.parentId;
      if(!pos[parentId]) continue;
      if(!placed[parentId]&&AMP_DOCKS[parentId]&&vis[parentId]!==false) continue;
      same=parentId===d.parentId;
      loc=placeAgainstAmp(pos[parentId],pos[id],same?d.side:'bottom',same?(d.align||0):0);
      el=qs('#'+id); if(el){ placeAmpEl(el,loc.l,loc.t); pos[id]=ampBox(el); }
      placed[id]=1; progress=true;
    }
    if(!progress) break;
  }
}
function layoutPlaylistWin(el){
  var w=el.clientWidth, h=el.clientHeight, list=qs('#plist',el), sb=qs('.plsb',el), tools=qs('.pl-tools',el), info=qs('#plinfo',el);
  var pad=10, footer=23, sbw=7, gap=9, btnH=13, bottom=7;
  w=Math.max(w,275); h=Math.max(h,140);
  var listH=Math.max(24,h-footer-18), listW=Math.max(40,w-pad-gap-sbw), listRight=gap+sbw;
  if(list){ list.style.left=pad+'px'; list.style.top='18px'; list.style.right=listRight+'px'; list.style.bottom='23px'; list.style.width=listW+'px'; list.style.setProperty('height',listH+'px','important'); list.style.overflow='hidden'; list.style.overflowY='auto'; list.style.fontSize=Math.min(14,Math.max(9,Math.round(9*(w/275))))+'px'; }
  if(sb){ sb.style.left=(w-gap-sbw)+'px'; sb.style.top='18px'; sb.style.right='auto'; sb.style.bottom='auto'; sb.style.width=sbw+'px'; sb.style.setProperty('height',listH+'px','important'); }
  if(typeof plSyncThumb==='function') plSyncThumb();
  if(tools){ tools.style.left=pad+'px'; tools.style.right=pad+'px'; tools.style.bottom=bottom+'px'; tools.style.height=btnH+'px'; }
  if(info){ var tw=Math.max(84, Math.round((tools&&tools.clientWidth?tools.clientWidth:listW)-170)); if(info.width!==tw){ info.width=tw; info.height=9; } if(typeof drawPlInfo==='function') drawPlInfo(); }
}
function layoutSkin(el){
  if(!el||!isAmpWin(el)) return;
  if(el.id==='plw'){ layoutPlaylistWin(el); if(!el.classList.contains('max')) reflowAmpDocks(); return; }
  var body=qs('.skin-body',el); if(!body) return;
  var desW=275, desH=116, title=14, w=Math.max(el.clientWidth,desW), h=Math.max(el.clientHeight,desH);
  var sx=w/desW, sy=(h-title)/(desH-title);
  body.style.transform='scale('+sx+','+sy+')';
  if(!el.classList.contains('max')) reflowAmpDocks();
}
function layoutAllAmp(){ AMP_IDS.forEach(function(id){ var el=qs('#'+id); if(el) layoutSkin(el); }); }
function dockAmpOnOpen(){
  restackAmpDefault();
  layoutAllAmp();
}
function makeAmpDraggable(handle,win){
  if(!handle||handle._wmDrag) return; handle._wmDrag=true;
  var sx,sy,ox,oy,pid=null,start=null,movingKids=null;
  var undockArmed=false;
  handle.addEventListener('pointerdown',function(e){
    if(e.target.closest('.x,.sbx')) return;
    if(win.classList.contains('max')){ focusWin(win); return; }
    pid=e.pointerId; try{ handle.setPointerCapture(pid); }catch(_){}
    sx=e.clientX; sy=e.clientY;
    var startBox=ampBox(win); ox=startBox.l; oy=startBox.t; focusWin(win);
    start=ampPositions(); undockArmed=false; win._pendingDock=null;
    if(win.id==='amp') movingKids=ampCluster('amp');
    else movingKids=[win.id].concat(ampDescendants(win.id));
  });
  handle.addEventListener('pointermove',function(e){
    if(pid!==e.pointerId) return;
    var nx=Math.round(ox+(e.clientX-sx)/__w95.SCALE), ny=Math.round(oy+(e.clientY-sy)/__w95.SCALE);
    if(win.id!=='amp'){
      if(!undockArmed){
        if(!shouldUndockOnPointer(nx-ox,ny-oy)) return;
        undockAmp(win.id); undockArmed=true;
        movingKids=[win.id].concat(ampDescendants(win.id));
        start=ampPositions();
      }
      var others=[];
      AMP_IDS.forEach(function(k){ if(k!==win.id&&movingKids.indexOf(k)<0){ var el=qs('#'+k); if(ampVisible(el)) others.push(ampBox(el)); } });
      var moving={id:win.id,l:nx,t:ny,w:start[win.id]?start[win.id].w:win.offsetWidth,h:start[win.id]?start[win.id].h:win.offsetHeight,r:0,b:0};
      moving.r=moving.l+moving.w; moving.b=moving.t+moving.h;
      var sn=snapAmpWindow(moving,others);
      nx=sn.l; ny=sn.t; win._pendingDock=sn.dock;
    } else win._pendingDock=null;
    var dx=nx-ox, dy=ny-oy;
    (movingKids||[win.id]).forEach(function(k){
      var p=start[k], el=qs('#'+k); if(!p||!el) return;
      placeAmpEl(el, k===win.id?nx:p.l+dx, k===win.id?ny:p.t+dy);
    });
  });
  function end(e){
    if(pid!==e.pointerId) return; pid=null;
    if(win.id!=='amp'&&undockArmed&&win._pendingDock) setAmpDock(win.id, win._pendingDock);
    win._pendingDock=null; undockArmed=false;
    reflowAmpDocks();
    if(__w95.MODE==='interactive'&&typeof saveDeskLayout==='function') saveDeskLayout();
  }
  handle.addEventListener('pointerup',end); handle.addEventListener('pointercancel',end);
}

/* ---------- AdmirAmp: abrir / cerrar ---------- */
var syncingWinamp = false;
function trackFromDescarga(d){
  if(!d||!d.url) return null;
  var n=tituloLimpio(d);
  return {stockId:d.id||d.stockId||'', artist:n.artist, title:n.title, duration:Number(d.duracion||d.duration)||0, bpm:120, src:d.url, tag:'winamp', from:'napster'};
}
/* Pieza de la emisión virtual-win95 (#winamp) → pista de AdmirAmp. Solo audio; la URL ya viene saneada por /api/win95/emision. */
function trackFromEmision(p){
  if(!p||typeof p.url!=='string'||!/^https:\/\//.test(p.url)) return null;
  var typ=String(p.tipo||p.medio||'').toLowerCase();
  if(typ&&typ!=='audio'&&typ!=='music') return null;
  var title=String(p.titulo||p.title||p.id||'').trim(), artist=String(p.artista||p.artist||'').trim();
  if(!artist && title.indexOf(' - ')>=0){ var k=title.indexOf(' - '); artist=title.slice(0,k).trim(); title=title.slice(k+3).trim(); }
  else if(artist && title.indexOf(artist+' - ')===0) title=title.slice(artist.length+3).trim();
  return {stockId:String(p.id||p.stockId||''), artist:artist||'Admira Studio', title:title||String(p.id||''), duration:Number(p.duracion||p.duration)||0, bpm:120, src:p.url, tag:'winamp', from:'emision'};
}
/* Camino directo (encargo #7751): la playlist #winamp del player virtual-win95, por el mismo endpoint que el Media Player.
   Sin servidor (file:) o sin sesión no hay emisión: se lanza y entra el respaldo. */
async function readWinampEmision() {
  if (location.protocol==='file:' || typeof fetch!=='function') throw Error('sin-servidor');
  var response = await fetch('/api/win95/emision?lista=winamp', {cache:'no-store', credentials:'same-origin', signal:AbortSignal.timeout(20000)});
  if (!response.ok) throw Error('emision');
  var data = await response.json();
  if (!data || !data.ok || !Array.isArray(data.playlist)) throw Error('emision');
  return data.playlist;
}
/* RESPALDO, SOLO si la emisión falla (sin servidor, 401, admira.tv caído): el raspado antiguo del índice público del Stock
   filtrando #winamp (encargo #7751, punto 2). Nunca se mezcla con el camino directo ni lo sustituye cuando este contesta. */
function stockHasTag(item, name){
  var n=String(name||'').replace(/^#/,'').toLowerCase();
  var tags=Array.isArray(item&&item.tags)?item.tags:[];
  var i, text;
  for(i=0;i<tags.length;i++){ if(String(tags[i]||'').trim().replace(/^#/,'').toLowerCase()===n) return true; }
  text=String((item&&(item.title||''))+' '+(item&&(item.comment||'')));
  return new RegExp('(?:^|\\s)#'+n+'\\b','i').test(text);
}
function stockSrc(item){
  var u=item&&item.url;
  if(typeof u==='string'&&/^https:\/\//.test(u)&&/admira\.(store|tv|studio)/.test(u)) return u;
  if(!item||!item.id) return '';
  return 'https://api.admira.store/stock/asset/'+encodeURIComponent(item.id);
}
async function readWinampStock(url) {
  var response = await fetch(url, {cache:'no-store', credentials:'omit', signal:AbortSignal.timeout(20000)});
  if (!response.ok) throw Error('Stock');
  var data = await response.json();
  if (!Array.isArray(data.items)) throw Error('Stock');
  return data.items;
}

var AMP_HIDDEN=new Set();
var AMP_EXTRAS=[];
var AMP_LOCAL_SEQ=1;
function ampTrackKey(t){ if(!t) return ''; if(t.localId) return 'local:'+t.localId; if(t.stockId) return 'stock:'+t.stockId; if(t.src) return 'src:'+t.src; return ''; }
function loadAmpListState(){
  try{
    // #7839: la lista se recuerda al recargar (localStorage); se lee la copia antigua de sessionStorage si no hay otra.
    var raw=null; try{ raw=JSON.parse(localStorage.getItem('admiramp.list.v1')||'null'); }catch(e1){}
    if(!raw) raw=JSON.parse(sessionStorage.getItem('admiramp.list.v1')||'null');
    if(raw&&Array.isArray(raw.hidden)) raw.hidden.forEach(function(k){ if(k) AMP_HIDDEN.add(k); });
    if(raw&&(raw.sort==='title'||raw.sort==='dur')) AMP_SORT=raw.sort;
    if(raw&&Array.isArray(raw.imported)) AMP_EXTRAS=raw.imported.filter(function(t){ return t&&t.src&&!/^blob:/i.test(t.src); });
  }catch(e){}
}
function saveAmpListState(){
  try{
    var imported=AMP_EXTRAS.filter(function(t){ return t&&t.src&&!/^blob:/i.test(t.src); });
    var js=JSON.stringify({hidden:Array.from(AMP_HIDDEN),imported:imported,sort:AMP_SORT});
    try{ localStorage.setItem('admiramp.list.v1', js); }catch(e1){ sessionStorage.setItem('admiramp.list.v1', js); }
  }catch(e){}
}
/* #7839: el WinAmp recuerda volumen, balance, mezcla, repetición, pista y posición al recargar.
   Solo en modo interactivo (la demo no guarda ni pisa nada). No toca players, kiosco ni estado.json. */
var AMP_STATE_KEY='admiramp.estado.v1', AMP_RESUME=null, AMP_STATE_T=0;
function ampStateNow(){
  var t=CONFIG.tracks[PL.cur], key=ampTrackKey(t), pos=PL.state==='stop'?0:elapsed();
  if(AMP_RESUME&&PL.state==='stop'){ key=AMP_RESUME.key; pos=AMP_RESUME.pos; }
  if(t&&t.local) { key=''; pos=0; }
  return {v:1,at:Date.now(),vol:VOL?Math.round(VOL.v*1000)/1000:0.8,bal:BAL?Math.round(BAL.v*1000)/1000:0.5,shuffle:!!PL.shuffle,repeat:!!PL.repeat,repeatOne:!!(PL.repeat&&PL.repeatOne),key:key||'',pos:Math.max(0,Math.round(pos||0))};
}
function saveAmpState(){
  if(__w95.MODE!=='interactive') return;
  try{ localStorage.setItem(AMP_STATE_KEY, JSON.stringify(ampStateNow())); }catch(e){}
}
function loadAmpState(){ try{ var o=JSON.parse(localStorage.getItem(AMP_STATE_KEY)||'null'); return o&&o.v===1?o:null; }catch(e){ return null; } }
function ampApplyResume(){
  if(!AMP_RESUME||PL.state!=='stop'||!AMP_RESUME.key) return;
  var i=CONFIG.tracks.findIndex(function(t){ return ampTrackKey(t)===AMP_RESUME.key; });
  if(i<0) return;
  PL.cur=i; PL.sel=i; MARQ.dirty=true; renderPlaylist();
  if(AMP_RESUME.pos>0&&!AMP_RESUME.shown){ AMP_RESUME.shown=true; overrideMarq('CONTINUA EN '+fmt(AMP_RESUME.pos)); }
}
function restoreAmpState(){
  var o=loadAmpState(); if(!o) return;
  if(VOL&&isFinite(o.vol)) VOL.set(clamp(+o.vol,0,1),true);
  if(BAL&&isFinite(o.bal)) BAL.set(clamp(+o.bal,0,1),true);
  applyVol();
  PL.shuffle=!!o.shuffle; PL.repeat=!!o.repeat; PL.repeatOne=!!(o.repeat&&o.repeatOne);
  var sh=qs('#tShuf'); if(sh) sh.classList.toggle('on',PL.shuffle); ampRepeatPaint();
  AMP_RESUME=o.key?{key:String(o.key),pos:Math.max(0,+o.pos||0)}:null;
  ampApplyResume();
}
function ampResumeSeek(i){
  // Si se reproduce la pista recordada, empieza donde se quedó.
  var r=AMP_RESUME; AMP_RESUME=null;
  if(!r||!(r.pos>1)||!A.el) return;
  if(ampTrackKey(CONFIG.tracks[i])!==r.key) return;
  var go=function(){ try{ if(isFinite(A.el.duration)&&r.pos<A.el.duration-1) A.el.currentTime=r.pos; }catch(e){} };
  if(A.el.readyState>=1) go(); else A.el.addEventListener('loadedmetadata',go,{once:true});
}
// #7867: orden de la lista (título o duración). Se guarda con el resto del estado de la sesión y sobrevive al refresco de 60 s.
var AMP_SORT=null;
function ampTrackSecs(t){ var c=t&&t.src&&AMP_DURATIONS[t.src], d=c&&c.duration; if(isFinite(d)&&d>0) return d; return ampTrustedDuration(t,t&&t.duration); }
function ampSortTracks(list,key){
  if(key!=='title'&&key!=='dur') return list;
  function txt(v){ return String(v||'').trim(); }
  return list.slice().sort(function(x,y){
    if(key==='dur'){ var dx=ampTrackSecs(x), dy=ampTrackSecs(y); if(!dx!==!dy) return dx?-1:1; if(dx!==dy) return dx-dy; }   // sin duración conocida, al final
    return txt(x.title).localeCompare(txt(y.title),'es',{sensitivity:'base',numeric:true})||txt(x.artist).localeCompare(txt(y.artist),'es',{sensitivity:'base',numeric:true});
  });
}
function ampApplySort(){
  var cur=CONFIG.tracks[PL.cur], sel=CONFIG.tracks[PL.sel];
  CONFIG.tracks=ampSortTracks(CONFIG.tracks,AMP_SORT);
  var ci=CONFIG.tracks.indexOf(cur), si=CONFIG.tracks.indexOf(sel);
  PL.cur=ci<0?0:ci; PL.sel=si<0?PL.cur:si; MARQ.dirty=true; renderPlaylist();
}
function ampSetSort(key){
  AMP_SORT=key==='title'||key==='dur'?key:null; saveAmpListState();
  if(AMP_SORT){ ampApplySort(); overrideMarq(AMP_SORT==='title'?'ORDEN: TITULO':'ORDEN: DURACION'); }
  else { overrideMarq('ORDEN: ORIGINAL'); if(typeof refreshWinamp==='function') void refreshWinamp(); }

}
function ampMergeList(stock){
  var seen={}, out=[], list=(stock||[]).concat(AMP_EXTRAS);
  list.forEach(function(t){
    if(!t) return;
    var k=ampTrackKey(t);
    if(k&&AMP_HIDDEN.has(k)) return;
    if(k&&seen[k]) return;
    if(k) seen[k]=1;
    out.push(t);
  });
  return ampSortTracks(out,AMP_SORT);
}
function cleanLocalName(filename){
  var name=String(filename||'Audio').replace(/\\/g,'/');
  name=name.slice(name.lastIndexOf('/')+1).replace(/\.[A-Za-z0-9]{1,5}$/,'').trim()||'Audio';
  var k=name.indexOf(' - ');
  if(k>0) return {artist:name.slice(0,k).trim(),title:name.slice(k+3).trim()};
  return {artist:'Local',title:name};
}
function probeLocalDuration(track){
  if(!track||!track.src) return;
  var a=new Audio(); a.preload='metadata';
  a.addEventListener('loadedmetadata',function(){ if(isFinite(a.duration)&&a.duration>0) ampRememberDuration(track,a.duration); try{ a.src=''; }catch(e){} });
  a.src=track.src;
}
var AMP_LIST_FOCUS=false;
function ampToggleSortMenu(){
  var m=qs('#ampSortMenu'); if(!m) return;
  if(!m.hidden){ m.classList.remove('on'); m.hidden=true; return; }
  m.innerHTML='';
  [['title','ORDENAR POR TÍTULO'],['dur','ORDENAR POR DURACIÓN'],[null,'ORDEN ORIGINAL'],['del','QUITAR CANCIÓN (SUPR)'],['undo','DESHACER QUITAR (CTRL+Z)'],['restore','RESTAURAR QUITADAS ('+AMP_HIDDEN.size+')'],['queue','ENCOLAR / DESENCOLAR (Q)'],['unqueue','VACIAR COLA ('+AMP_QUEUE.length+')'],['m3u','GUARDAR LISTA .M3U (CTRL+S)'],['offline','DESCARGAR PARA SIN CONEXIÓN']].forEach(function(o){
    var d=document.createElement('div'); d.textContent=o[1]; if(o[0]!=='del'&&o[0]!=='undo'&&o[0]!=='restore'&&o[0]!=='queue'&&o[0]!=='unqueue'&&o[0]!=='m3u'&&o[0]===AMP_SORT) d.className='on';
    d.addEventListener('click',function(ev){ ev.stopPropagation(); m.classList.remove('on'); m.hidden=true; if(o[0]==='del') ampRemoveSelected(); else if(o[0]==='undo') ampUndoRemove(); else if(o[0]==='restore') ampRestoreHidden(); else if(o[0]==='queue') ampToggleQueue(); else if(o[0]==='unqueue') ampClearQueue(); else if(o[0]==='m3u') ampSaveM3u(); else if(o[0]==='offline') void ampDescargarListaOffline(); else ampSetSort(o[0]); });
    m.appendChild(d);
  });
  m.hidden=false; m.classList.add('on');
}
function ampListHasFocus(){ var w=qs('#plw'); return !!(AMP_LIST_FOCUS&&w&&ampVisible(w)&&CONFIG.tracks.length); }
function ampUndoPush(stack,entry,max){
  var s=(stack||[]).concat([entry]), lim=max>0?max:20, dropped=s.length>lim?s.slice(0,s.length-lim):[];
  return {stack:s.slice(-lim),dropped:dropped};
}
function ampUndoPlace(len,index,cur){
  var at=Math.max(0,Math.min(index|0,len|0));
  return {at:at,cur:len>0&&at<=cur?cur+1:(len>0?cur:at)};
}
// #8030: Quitar canción se puede deshacer (Ctrl+Z en la lista o VARIOS). Las quitadas de otras sesiones se recuperan con «Restaurar quitadas».
var AMP_UNDO=[];
function ampUndoRemove(){
  var e=AMP_UNDO.pop(); if(!e){ overrideMarq('NADA QUE DESHACER'); return; }
  var t=e.track, k=ampTrackKey(t), len=CONFIG.tracks.length;
  if(k) AMP_HIDDEN.delete(k);
  if(e.extra&&!AMP_EXTRAS.some(function(x){ return ampTrackKey(x)===k; })) AMP_EXTRAS.push(t);
  var pos=ampUndoPlace(len,e.index,PL.cur);
  CONFIG.tracks.splice(pos.at,0,t); PL.cur=pos.cur; PL.sel=pos.at;
  saveAmpListState(); renderPlaylist(); MARQ.dirty=true;
  overrideMarq('RECUPERADA: '+(t.title||t.artist||'PISTA'));
}
function ampRestoreHidden(){
  var n=AMP_HIDDEN.size; if(!n){ overrideMarq('NO HAY CANCIONES QUITADAS'); return; }
  AMP_HIDDEN.clear(); saveAmpListState(); void refreshWinamp();
  overrideMarq('RESTAURADAS: '+n);
}
function ampM3uLine(t,base){
  var s=String((t&&t.src)||'');
  if(t&&(t.local||/^(blob:|file:|data:)/i.test(s))) return String(t.fileName||'').replace(/[\r\n]+/g,' ').trim();
  if(s.charAt(0)==='/'&&s.charAt(1)!=='/'&&base) s=String(base).replace(/\/+$/,'')+s;
  if(!/^https?:\/\//i.test(s)) return '';
  return s.split('#')[0].split('?')[0];
}
function ampM3u(tracks,base){
  var out=['#EXTM3U'];
  (tracks||[]).forEach(function(t){
    var line=ampM3uLine(t,base); if(!line) return;
    var d=Number(t.duration), name=[t.artist,t.title].filter(function(x){ return x&&String(x).trim(); }).join(' - ').replace(/[\r\n]+/g,' ');
    out.push('#EXTINF:'+(isFinite(d)&&d>0?Math.round(d):-1)+','+(name||line));
    out.push(line);
  });
  return out.join('\r\n')+'\r\n';
}
// #8012: Guardar lista como .m3u (VARIOS o Ctrl+S en la lista). Enlaces sin ?/# (no se filtran firmas); los locales van por nombre de fichero.
function ampSaveM3u(){
  var txt=ampM3u(CONFIG.tracks,location.origin), n=txt.split('#EXTINF').length-1;
  if(!n){ overrideMarq('LISTA VACIA'); return; }
  var url=URL.createObjectURL(new Blob([txt],{type:'audio/x-mpegurl'})), a=document.createElement('a');
  a.href=url; a.download='admiramp.m3u'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); },4000);
  overrideMarq('LISTA GUARDADA: '+n+' PISTAS');
}
function ampRemoveSelected(){
  if(!CONFIG.tracks.length) return;
  var i=clamp(PL.sel,0,CONFIG.tracks.length-1);
  var removed=CONFIG.tracks[i];
  var wasPlay=PL.state==='play'&&PL.cur===i;
  var k=ampTrackKey(removed);
  var u=ampUndoPush(AMP_UNDO,{track:removed,index:i,extra:AMP_EXTRAS.some(function(t){ return ampTrackKey(t)===k; })},20);
  AMP_UNDO=u.stack;
  if(k) AMP_HIDDEN.add(k);
  AMP_EXTRAS=AMP_EXTRAS.filter(function(t){ return ampTrackKey(t)!==k; });
  u.dropped.forEach(function(d){ if(d.track&&d.track.objectUrl){ try{ URL.revokeObjectURL(d.track.objectUrl); }catch(e){} } });
  CONFIG.tracks=CONFIG.tracks.filter(function(_,idx){ return idx!==i; });
  saveAmpListState();
  if(!CONFIG.tracks.length){ stop(); PL.sel=0; PL.cur=0; renderPlaylist(); MARQ.dirty=true; return; }
  var next=Math.min(i,CONFIG.tracks.length-1);
  if(PL.cur===i){ PL.cur=next; PL.sel=next; if(wasPlay) play(next); else { stop(); renderPlaylist(); } }
  else { if(PL.cur>i) PL.cur--; PL.sel=next; renderPlaylist(); }
  MARQ.dirty=true;
}
function ampIsM3u(f){ return !!f&&/\.m3u8?$/i.test(String(f.name||'')); }
function ampParseM3u(text,permit){
  var out={remote:[],local:[],skipped:0}, info=null;
  String(text||'').replace(/^﻿/,'').split(/\r?\n/).forEach(function(raw){
    var line=raw.trim(); if(!line) return;
    if(/^#EXTINF:/i.test(line)){
      var m=/^#EXTINF:\s*(-?\d+(?:\.\d+)?)[^,]*,(.*)$/i.exec(line);
      info=m?{duration:Math.max(0,+m[1]||0),name:m[2].trim()}:null; return;
    }
    if(line.charAt(0)==='#') return;
    var name=(info&&info.name)||'', k=name.indexOf(' - '), meta=k>0?{artist:name.slice(0,k).trim(),title:name.slice(k+3).trim()}:{artist:'',title:name}, dur=info?info.duration:0;
    info=null;
    if(/^[a-z][a-z0-9+.-]*:/i.test(line)&&!/^[a-z]:[\\\/]/i.test(line)){
      var ok=permit?permit(line):(/^https:\/\//i.test(line)?line:'');
      if(!ok){ out.skipped++; return; }
      var base=decodeURIComponent(ok.split(/[?#]/)[0].replace(/\/+$/,'').split('/').pop()||'').replace(/\.[A-Za-z0-9]{1,5}$/,'');
      out.remote.push({artist:meta.artist||'Lista',title:meta.title||base||'Pista',duration:dur,src:ok});
      return;
    }
    out.local.push(line.replace(/\\/g,'/').split('/').pop());
  });
  return out;
}
// #8016: abrir listas .m3u/.m3u8 (⏏ o arrastrar). Entran los enlaces https de Admira; los nombres locales se casan con los audios soltados a la vez.
function ampLoadM3uFiles(lists,localNames,playNow){
  var before=CONFIG.tracks.length, added=0, skipped=0, missing=0;
  Promise.all(lists.map(function(f){ return f.text().catch(function(){ return ''; }); })).then(function(texts){
    var bare=function(u){ return String(u||'').split(/[?#]/)[0]; }, have={}; CONFIG.tracks.forEach(function(t){ if(t&&t.src) have[bare(t.src)]=1; });
    texts.forEach(function(txt){
      var r=ampParseM3u(txt,audioUrlPermitida); skipped+=r.skipped;
      r.local.forEach(function(n){ if(!localNames[String(n).toLowerCase()]) missing++; });
      r.remote.forEach(function(t){
        if(have[bare(t.src)]) return; have[bare(t.src)]=1;
        var tr={artist:t.artist,title:t.title,duration:t.duration,bpm:120,src:t.src,tag:'winamp',from:'m3u'};
        var k=ampTrackKey(tr); if(k) AMP_HIDDEN.delete(k);
        AMP_EXTRAS.push(tr); CONFIG.tracks.push(tr); added++;
      });
    });
    saveAmpListState(); renderPlaylist();
    overrideMarq('LISTA .M3U: '+added+' PISTAS'+(skipped+missing?' · OMITIDAS: '+(skipped+missing):''));
    if(playNow&&added&&before<CONFIG.tracks.length) play(before);
  });
}
function ampAddLocalFiles(files,playNow){
  if(!files||!files.length) return;
  var lists=[], audio=[], names={};
  Array.prototype.forEach.call(files,function(f){ if(!f) return; if(ampIsM3u(f)) lists.push(f); else { audio.push(f); names[String(f.name||'').toLowerCase()]=1; } });
  if(lists.length) ampLoadM3uFiles(lists,names,playNow&&!audio.length);
  if(!audio.length) return;
  files=audio;
  var i, f, url, meta, track, start=CONFIG.tracks.length;
  for(i=0;i<files.length;i++){
    f=files[i]; if(!f) continue;
    url=URL.createObjectURL(f);
    meta=cleanLocalName(f.name||'Audio');
    track={localId:'f'+AMP_LOCAL_SEQ++, artist:meta.artist, title:meta.title, duration:0, bpm:120, src:url, objectUrl:url, tag:'winamp', local:true, fileName:f.name};
    AMP_EXTRAS.push(track);
    CONFIG.tracks.push(track);
    probeLocalDuration(track);
  }
  saveAmpListState();
  if(CONFIG.tracks.length){ PL.sel=start; renderPlaylist(); }
  overrideMarq('ANADIDAS: '+files.length);
  return start;
}
var AMP_DROP_EXT=/\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|weba|webm|mp4|m3u8?)$/i;
function ampDropAccepts(f){ if(!f) return false; var t=String(f.type||'').toLowerCase(); if(t.indexOf('audio/')===0) return true; return AMP_DROP_EXT.test(String(f.name||'')); }
function ampDropPlan(files,target){ var all=Array.prototype.slice.call(files||[]), list=all.filter(ampDropAccepts); return {files:list, play:target==='amp'&&list.length>0, skipped:all.length-list.length}; }
function ampWireFileDrop(){
  var targets=[qs('#amp'),qs('#eqw'),qs('#plw')];
  function hasFiles(e){ return !!(e.dataTransfer&&Array.prototype.indexOf.call(e.dataTransfer.types||[],'Files')>=0); }
  function clear(){ targets.forEach(function(el){ if(el) el.classList.remove('amp-file-drop'); }); }
  targets.forEach(function(el){
    if(!el) return;
    el.addEventListener('dragover',function(e){
      if(!hasFiles(e)) return;
      e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect='copy';
      el.classList.add('amp-file-drop');
    });
    el.addEventListener('dragleave',function(e){ if(!el.contains(e.relatedTarget)) clear(); });
    el.addEventListener('drop',function(e){
      if(!hasFiles(e)) return;
      e.preventDefault(); e.stopPropagation(); clear();
      var plan=ampDropPlan(e.dataTransfer.files,el.id);
      if(!plan.files.length){ overrideMarq('ARCHIVO NO COMPATIBLE: ARRASTRA AUDIO'); return; }
      var first=ampAddLocalFiles(plan.files,plan.play);
      if(plan.play&&typeof first==='number'&&first<CONFIG.tracks.length) play(first);
      else if(plan.skipped) overrideMarq('ANADIDAS: '+plan.files.length+' · IGNORADAS: '+plan.skipped);
    });
  });
}
/* #7829: arrastrar canciones de Descargas o Napster a la lista del WinAmp.
   Solo añade a la lista de esta sesión (ampImportTrack); no toca players, kiosco ni estado.json. */
function ampDropWinAt(clientX, clientY){
  if(!PL.open) return null;
  var ids=['plw','eqw','amp'], best=null, bz=-1;
  ids.forEach(function(id){
    var w=qs('#'+id); if(!w||!ampVisible(w)) return;
    var r=w.getBoundingClientRect();
    if(clientX>=r.left&&clientX<=r.right&&clientY>=r.top&&clientY<=r.bottom){ var z=+w.style.zIndex||0; if(z>=bz){ bz=z; best=w; } }
  });
  if(!best) return null;
  var top=document.elementFromPoint(clientX, clientY);
  if(top&&!best.contains(top)&&!top.closest('.ampdrag,.dragging')){ var other=top.closest('.win,.skin'); if(other&&!isAmpWin(other)&&(+other.style.zIndex||0)>bz) return null; }
  return best;
}
function ampAddDropped(rec){
  if(!rec||!rec.url){ sfxDing(); overrideMarq('SIN ARCHIVO'); return false; }
  if(napEsVideo(rec)||String(rec.tag||'').replace(/^#/,'').toLowerCase()==='admiramediaplayer'){ sfxDing(); overrideMarq('VIDEO: ADMIRA MEDIA PLAYER'); return false; }
  var n=tituloLimpio(rec);
  var item={id:rec.id||rec.stockId||'', url:rec.url, titulo:n.title, artista:n.artist, duracion:Number(rec.duracion||rec.duration)||0, tipo:'audio'};
  var key=ampTrackKey({stockId:item.id, src:item.url});
  var at=-1; CONFIG.tracks.forEach(function(t,i){ if(at<0&&(ampTrackKey(t)===key||(t.src&&t.src===item.url))) at=i; });
  if(at>=0){ PL.sel=at; renderPlaylist(); overrideMarq('YA EN LA LISTA'); return true; }
  var r=ampImportTrack(item);
  if(!r.ok){ sfxDing(); overrideMarq(String(r.msg||'NO SE PUDO').toUpperCase().slice(0,30)); return false; }
  overrideMarq('ANADIDA: '+(item.artista?item.artista+' - ':'')+item.titulo);
  return true;
}
function wireAmpDragSources(){
  // Filas de Napster (Biblioteca y Resultados) arrastrables hasta el WinAmp.
  [['#napLib',function(i){ var l=__w95.NAP.library&&__w95.NAP.library.length?__w95.NAP.library:napBiblioteca(); return l[i]; }],
   ['#napRes',function(i){ return __w95.NAP.results[i]; }]].forEach(function(src){
    var box=qs(src[0]); if(!box||box._ampDrag) return; box._ampDrag=true;
    var st=null;
    box.addEventListener('pointerdown',function(e){
      if(e.button&&e.button!==0) return;
      if(e.target.closest('button,.btn,.lvh,.lvhead')) return;
      var row=e.target.closest('.lvr'); if(!row) return;
      st={id:e.pointerId,x:e.clientX,y:e.clientY,i:+row.getAttribute('data-i'),ghost:null,over:null};
    },true);
    function move(e){
      if(!st||e.pointerId!==st.id) return;
      if(!st.ghost){
        if(Math.abs(e.clientX-st.x)<5&&Math.abs(e.clientY-st.y)<5) return;
        var rec=src[1](st.i); if(!rec||!rec.url||!PL.open){ st=null; return; }
        st.rec=rec; st.ghost=document.createElement('div'); st.ghost.className='ampdrag';
        st.ghost.textContent='♪ '+(napLibNombre?napLibNombre(rec):(rec.titulo||'canción'));
        __w95.desk.appendChild(st.ghost);
      }
      var dr=__w95.desk.getBoundingClientRect();
      st.ghost.style.left=Math.round((e.clientX-dr.left)/__w95.SCALE+10)+'px'; st.ghost.style.top=Math.round((e.clientY-dr.top)/__w95.SCALE+8)+'px';
      var w=ampDropWinAt(e.clientX,e.clientY);
      if(w!==st.over){ clearDropMarks(); st.over=w; if(w) w.classList.add('drop'); }
      e.preventDefault();
    }
    function end(e){
      if(!st||e.pointerId!==st.id) return;
      var s0=st; st=null;
      if(!s0.ghost) return;
      if(s0.ghost.parentNode) s0.ghost.parentNode.removeChild(s0.ghost);
      clearDropMarks();
      var w=ampDropWinAt(e.clientX,e.clientY);
      if(w&&s0.rec){ ampAddDropped(s0.rec); focusWin(qs('#amp')); }
    }
    document.addEventListener('pointermove',move,true);
    document.addEventListener('pointerup',end,true);
    document.addEventListener('pointercancel',function(e){ if(st&&e.pointerId===st.id){ if(st.ghost&&st.ghost.parentNode) st.ghost.parentNode.removeChild(st.ghost); clearDropMarks(); st=null; } },true);
  });
}
function ampImportTrack(item){
  if(!item||!item.url) return {ok:false,msg:'Sin URL pública'};
  var typ=String(item.tipo||item.type||'').toLowerCase();
  var url=item.url;
  if(typ&&/video|imagen|image|html/.test(typ)) return {ok:false,msg:'Esa pieza es vídeo o imagen: ábrela en Admira Media Player'};
  if(/\.(mp4|webm|mov|mkv|avi)(\?|$)/i.test(url)) return {ok:false,msg:'Esa pieza es vídeo: ábrela en Admira Media Player'};
  var title=String(item.titulo||item.title||item.id||'').trim();
  var artist=String(item.artista||item.artist||'').trim();
  if(!artist&&title.indexOf(' - ')>=0){ var k=title.indexOf(' - '); artist=title.slice(0,k).trim(); title=title.slice(k+3).trim(); }
  var track={stockId:item.id||'', artist:artist||'Admira Studio', title:title||item.id||'Pista', duration:Number(item.duracion||item.duration)||0, bpm:120, src:url, tag:'winamp', imported:true};
  var key=ampTrackKey(track);
  if(key) AMP_HIDDEN.delete(key);
  if(!CONFIG.tracks.some(function(t){ return ampTrackKey(t)===key; })){ AMP_EXTRAS.push(track); CONFIG.tracks.push(track); }
  saveAmpListState();
  PL.sel=CONFIG.tracks.length-1; renderPlaylist(); MARQ.dirty=true;
  return {ok:true,msg:'Importada a la lista de Winamp de esta sesión. En este sitio no hay un API para escribir la etiqueta #winamp en el catálogo de Stock.'};
}
function closeAmpSel(){ var w=qs('#ampsel'); if(!w) return; w.style.display='none'; removeTask('ampsel'); }
function openAmpSel(){
  var w=qs('#ampsel');
  if(!w){
    w=document.createElement('div'); w.id='ampsel'; w.className='win dlg'; w.style.width='360px'; w.style.left='140px'; w.style.top='80px';
    w.innerHTML='<div class="tb"><span class="t">Seleccionar · admira.studio</span><span class="x gap" data-close="ampsel">×</span></div>'
      +'<div class="body"><div class="amp-search"><input id="ampSelQ" type="text" spellcheck="false" placeholder="título, artista o #etiqueta"><button class="btn" id="ampSelGo">Buscar</button></div>'
      +'<div class="list" id="ampSelList"></div><div class="st" id="ampSelSt">Busca música en el catálogo de admira.studio (Stock) e impórtala a la lista #winamp de esta sesión.</div></div>'
      +'<div class="acts"><button class="btn" id="ampSelImp">Importar a #winamp</button> <button class="btn" id="ampSelClose">Cerrar</button></div>';
    __w95.desk.appendChild(w);
    makeDraggable(qs('.tb',w),w); attachResize(w);
    w.addEventListener('pointerdown',function(){ focusWin(w); });
    qs('[data-close="ampsel"]',w).addEventListener('click',closeAmpSel);
    qs('#ampSelClose',w).addEventListener('click',closeAmpSel);
    qs('#ampSelGo',w).addEventListener('click',ampSelSearch);
    qs('#ampSelQ',w).addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); ampSelSearch(); } });
    qs('#ampSelImp',w).addEventListener('click',ampSelImport);
  }
  w.style.display='block'; addTask('ampsel','Seleccionar · admira.studio','media',[w]); focusWin(w);
  setTimeout(function(){ try{ qs('#ampSelQ',w).focus(); }catch(e){} },30);
}
var AMP_SEL={hits:[],sel:0};
function ampSelPaint(){
  var box=qs('#ampSelList'); if(!box) return;
  box.replaceChildren();
  AMP_SEL.hits.forEach(function(p,i){
    var d=document.createElement('div'); if(i===AMP_SEL.sel) d.className='sel';
    d.textContent=(p.artista?p.artista+' - ':'')+(p.titulo||p.id||'');
    d.title=(p.hashtags&&p.hashtags.length)?'#'+p.hashtags.join(' #'):'';
    d.addEventListener('click',function(){ AMP_SEL.sel=i; ampSelPaint(); });
    d.addEventListener('dblclick',ampSelImport);
    box.appendChild(d);
  });
}
async function ampSelSearch(){
  var q=String((qs('#ampSelQ')&&qs('#ampSelQ').value)||'').trim(), st=qs('#ampSelSt');
  if(!q){ if(st) st.textContent='Escribe un título, artista o #etiqueta.'; return; }
  if(st) st.textContent='Buscando en admira.studio…';
  AMP_SEL.hits=[]; AMP_SEL.sel=0; ampSelPaint();
  try{
    var r=await fetch('/api/win95/napster?q='+encodeURIComponent(q),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000)});
    if(r.status===401){ if(st) st.textContent='Hay que entrar en admira.live para buscar en el catálogo.'; return; }
    if(!r.ok){ if(st) st.textContent='No se pudo buscar ahora (admira.studio no contesta).'; return; }
    var d=await r.json();
    var raw=Array.isArray(d&&d.results)?d.results:[];
    AMP_SEL.hits=raw.filter(function(p){
      var typ=String(p.tipo||p.type||'').toLowerCase();
      if(typ&&/video|imagen|image|html/.test(typ)) return false;
      if(/\.(mp4|webm|mov|mkv|avi)(\?|$)/i.test(p.url||'')) return false;
      return !!p.url;
    }).slice(0,40);
    AMP_SEL.sel=0; ampSelPaint();
    if(st) st.textContent=AMP_SEL.hits.length?('Catálogo de '+((d&&d.fuente)||'admira.studio')+' · '+AMP_SEL.hits.length+' pistas de audio.'):'No hay pistas de audio para esa búsqueda.';
  }catch(e){ if(st) st.textContent='No se pudo buscar ahora.'; }
}
function ampSelImport(){
  var st=qs('#ampSelSt'), p=AMP_SEL.hits[AMP_SEL.sel];
  if(!p){ if(st) st.textContent='Selecciona una pista de la lista.'; return; }
  var r=ampImportTrack(p);
  if(st) st.textContent=r.msg;
  if(r.ok) overrideMarq('IMPORTADA');
}

async function readWinampStockRespaldo() {
  var results = await Promise.allSettled([
    readWinampStock('https://stock.admira.store/stock/index.json'),
    readWinampStock('https://api.admira.store/stock/list?limit=200')
  ]), out=[], seen={};
  // Sin conexión las dos fuentes fallan: eso es un fallo del respaldo, no una lista vacía (así se recupera la lista guardada).
  if (!results.some(function(x){ return x.status === 'fulfilled'; })) throw Error('Stock');
  for (var r=0;r<results.length;r++) {
    if (results[r].status !== 'fulfilled') continue;
    var items=results[r].value;
    for (var i=0;i<items.length;i++) {
      var item=items[i]; if (!item || !item.id || seen[item.id]) continue;
      var typ=String(item.type||'').toLowerCase();
      if (typ && typ!=='audio' && typ!=='music') continue;
      if (!stockHasTag(item, 'winamp')) continue;
      var src=stockSrc(item); if(!src) continue;
      seen[item.id]=1;
      out.push({id:item.id, titulo:String(item.title||item.comment||item.id||''), artista:String(item.artist||''), tipo:'audio', duracion:Number(item.duration)||0, url:src});
    }
  }
  return out;
}

async function refreshWinamp() {
  if (!PL.open || syncingWinamp) return;
  syncingWinamp = true;
  try {
    var tracks = new Map();
    descargasDe('winamp').forEach(function(d){ var t=trackFromDescarga(d); if(t) tracks.set(t.stockId||t.src, t); });
    var piezas = [], redOk = false;
    try { piezas = await readWinampEmision(); redOk = true; }
    catch (e) { try { piezas = await readWinampStockRespaldo(); redOk = true; } catch (e2) { piezas = []; } }
    for (var i=0;i<piezas.length;i++) { var t=trackFromEmision(piezas[i]); if(t) tracks.set(t.stockId||t.src, t); }
    var previous = CONFIG.tracks[PL.cur], selected = CONFIG.tracks[PL.sel];
    if (previous && previous.src && PL.state !== 'stop' && previous.stockId && !tracks.has(previous.stockId) && !AMP_HIDDEN.has(ampTrackKey(previous))) tracks.set(previous.stockId, previous);
    var libL=ampOfflineLib();
    if(libL){
      var red = redOk;
      if(!red || (typeof navigator!=='undefined' && navigator.onLine===false && !tracks.size)){ var g=libL.leerListaLocal(); var rr=libL.listaConRespaldo([],g); if(rr.desdeGuardada) rr.lista.forEach(function(t){ tracks.set(t.stockId||t.src,t); }); if(rr.desdeGuardada) red = true; }
      if(typeof navigator!=='undefined' && navigator.onLine===false && !red) red = true;
    }
    var next = ampMergeList(Array.from(tracks.values()));
    next.forEach(function(t){
      if(!t||!t.src) return;
      var d=ampSavedDuration(t.src);
      if(d>0) t.duration=d;
      else { d=ampTrustedDuration(t,t.duration); if(d>0) ampSaveDuration(t.src,d,false); }
    });
    if(libL&&next.length) libL.guardarListaLocal(next);
    if (JSON.stringify(CONFIG.tracks) === JSON.stringify(next)) return;
    CONFIG.tracks = next;
    function index(track) {
      if(!CONFIG.tracks.length) return 0;
      var i=CONFIG.tracks.findIndex(t => t === track || (track && track.stockId && t.stockId === track.stockId));
      return i>=0?i:0;
    }
    PL.cur = index(previous); PL.sel = index(selected);
    qs('#plist').replaceChildren(); renderPlaylist(); MARQ.dirty = true;
    ampApplyResume();
  } finally { syncingWinamp = false; }
}

function openAmp(autoplay){
  var wins=[qs('#amp'),qs('#eqw'),qs('#plw')];
  wins.forEach(function(w){ if(w.getAttribute('data-hidden')!=='1') w.style.display='block'; });
  PL.open=true; renderPlaylist(); dockAmpOnOpen(); void refreshWinamp(); addTask('amp',CONFIG.names.player,'amp',wins); focusWin(qs('#amp'));
  audioInit(); if(autoplay&&PL.state!=='play'&&CONFIG.tracks.length) play();
}
function closeAmp(){
  stop();
  if(A.el){ try{ A.el.pause(); }catch(e){} try{ A.el.removeAttribute('src'); A.el.src=''; A.el.load(); }catch(e){} }
  ['#amp','#eqw','#plw'].forEach(function(s){ qs(s).style.display='none'; });
  PL.open=false; removeTask('amp'); ampMediaSessionSync();
}
/* ---- lo que el escritorio usa del módulo ---- */
return {
ampToggleQueue:ampToggleQueue,
ampUndoRemove:ampUndoRemove,
get AMP_UNDO(){ return AMP_UNDO; }, set AMP_UNDO(v){ AMP_UNDO=v; },
ampRepeatInfo:ampRepeatInfo,
ampRepeatNext:ampRepeatNext,
ampRepeatPaint:ampRepeatPaint,
ampSaveM3u:ampSaveM3u, ampDescargarListaOffline:ampDescargarListaOffline,
ampInfoDialog:ampInfoDialog,
applyVol:applyVol, applyEq:applyEq, trackDur:trackDur, ampUpdateSeek:ampUpdateSeek, elapsed:elapsed, play:play,
pause:pause, stop:stop, step:step, onTrackEnd:onTrackEnd, seekTo:seekTo, hSlider:hSlider,
vSlider:vSlider, animateEq:animateEq, nextPreset:nextPreset, vizModeName:vizModeName, toggleVizMode:toggleVizMode, ampStopAfterKey:ampStopAfterKey,
ampToggleStopAfter:ampToggleStopAfter, ampKeyAction:ampKeyAction, wheelVolume:wheelVolume, ampJumpDialog:ampJumpDialog, ampMediaSessionSync:ampMediaSessionSync, plScrollToRow:plScrollToRow,
plSyncThumb:plSyncThumb, plKeyNav:plKeyNav, ampMoveTrack:ampMoveTrack, ampRowAt:ampRowAt, ampWirePlaylistMove:ampWirePlaylistMove, ampTaskSync:ampTaskSync, overrideMarq:overrideMarq, drawMarq:drawMarq, lcdHitsTime:lcdHitsTime,
ampIsShaded:ampIsShaded, toggleAmpShade:toggleAmpShade, drawShade:drawShade, drawLCD:drawLCD, drawInfo:drawInfo, drawPlInfo:drawPlInfo,
drawEqGraph:drawEqGraph, renderPlaylist:renderPlaylist, ampSelectPlaylistRow:ampSelectPlaylistRow, ampPaintPlaylistRows:ampPaintPlaylistRows, ampTrustedDuration:ampTrustedDuration, isAmpWin:isAmpWin, restackAmpDefault:restackAmpDefault, layoutSkin:layoutSkin, layoutAllAmp:layoutAllAmp,
makeAmpDraggable:makeAmpDraggable, loadAmpListState:loadAmpListState, saveAmpState:saveAmpState, restoreAmpState:restoreAmpState, ampToggleSortMenu:ampToggleSortMenu, ampListHasFocus:ampListHasFocus,
ampRemoveSelected:ampRemoveSelected, ampAddLocalFiles:ampAddLocalFiles, ampWireFileDrop:ampWireFileDrop, ampDropWinAt:ampDropWinAt, ampAddDropped:ampAddDropped, wireAmpDragSources:wireAmpDragSources,
openAmpSel:openAmpSel, refreshWinamp:refreshWinamp, openAmp:openAmp, closeAmp:closeAmp, PL:PL, EQS:EQS,
PRESETS:PRESETS, MARQ:MARQ, VZ_MODE_BARS:VZ_MODE_BARS, VZ:VZ, LCD_TIME:LCD_TIME, get EQV(){ return EQV; }, set EQV(v){ EQV=v; },
get PRE(){ return PRE; }, set PRE(v){ PRE=v; }, get VOL(){ return VOL; }, set VOL(v){ VOL=v; }, get BAL(){ return BAL; }, set BAL(v){ BAL=v; }, get SEEK(){ return SEEK; }, set SEEK(v){ SEEK=v; }, get PRESET_I(){ return PRESET_I; }, set PRESET_I(v){ PRESET_I=v; }, get lcdCtx(){ return lcdCtx; }, set lcdCtx(v){ lcdCtx=v; },
get marqCtx(){ return marqCtx; }, set marqCtx(v){ marqCtx=v; }, get infoCtx(){ return infoCtx; }, set infoCtx(v){ infoCtx=v; }, get eqgCtx(){ return eqgCtx; }, set eqgCtx(v){ eqgCtx=v; }, get plCtx(){ return plCtx; }, set plCtx(v){ plCtx=v; }, get lcdBg(){ return lcdBg; }, set lcdBg(v){ lcdBg=v; }, get AMP_FOCUS(){ return AMP_FOCUS; }, set AMP_FOCUS(v){ AMP_FOCUS=v; },
get AMP_LIST_FOCUS(){ return AMP_LIST_FOCUS; }, set AMP_LIST_FOCUS(v){ AMP_LIST_FOCUS=v; }
};
};
})();
