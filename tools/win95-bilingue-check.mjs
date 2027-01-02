#!/usr/bin/env node
// Comprobación bilingüe de Win95 antes de cada despliegue.
// Uso: node tools/win95-bilingue-check.mjs [--root DIR] [--report archivo.json]
// Servidor local aislado y Chrome headless mediante CDP nativo de Node 22+.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
function arg(name) { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; }
if (args.includes('--help')) {
  console.log('Uso: node tools/win95-bilingue-check.mjs [--root DIR] [--report archivo.json]\nCHROME=/ruta/a/chrome permite elegir el navegador.');
  process.exit(0);
}
const ROOT = path.resolve(arg('--root') || path.join(HERE, '..'));
const LIMIT = Number(process.env.ADMIRA_BILINGUE_TIMEOUT_MS || 110000);
const START = Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const allow = JSON.parse(fs.readFileSync(path.join(HERE, 'win95-bilingue-allowlist.json'), 'utf8'));

function chromePath() {
  const candidates = [process.env.CHROME, process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const base of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
    if (base) candidates.push(path.join(base, 'Google/Chrome/Application/chrome.exe'), path.join(base, 'Microsoft/Edge/Application/msedge.exe'));
  }
  return candidates.find(p => p && fs.existsSync(p));
}

const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.css':'text/css', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml', '.webp':'image/webp',
  '.jpg':'image/jpeg', '.ico':'image/x-icon', '.gif':'image/gif', '.woff2':'font/woff2' };

// El puente solo se inserta en la copia servida por esta prueba; no se publica.
const BRIDGE = 'window.__bilingueGate={get:function(n){return eval(\'typeof \'+n+\'!=="undefined"? \'+n+\' : undefined\');}};\nwindow.__win95WM={';
const HTML = fs.readFileSync(path.join(ROOT, 'windows95/index.html'), 'utf8');
if (HTML.split('window.__win95WM={').length !== 2) throw new Error('No se encuentra el gestor de ventanas de Win95 para abrir las aplicaciones.');
const FUNCIONES = [...new Set([...HTML.matchAll(/\bfunction\s+((?:open|abrir)[A-Z][A-Za-z0-9_]*)\s*\(/g)].map(m => m[1]))];

const PIEZA = { id:'gate-bilingue', stockId:'gate-bilingue', titulo:'Elephants Dream', tipo:'video', duracion:0, url:'/gate-bilingue.mp4', tag:'win95' };
let BASE = '';
const server = http.createServer((req, res) => {
  const json = (o, s=200) => { res.writeHead(s, {'content-type':'application/json'}); res.end(JSON.stringify(o)); };
  try {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname === '/__mando-gate/descargando.mp4') {
      res.writeHead(200, {'content-type':'video/mp4'});
      res.write(Buffer.from([0]));
      return;
    }
    if (u.pathname === '/puerta/estado') return json({ok:true, tipo:'persona'});
    if (u.pathname.startsWith('/puerta/')) return json({ok:true});
    if (u.pathname === '/api/win95/emision') return json({ok:true, tags:[{tag:'win95',piezas:[PIEZA],total:1}], playlist:[PIEZA]});
    if ((u.pathname.startsWith('/api/chat/') || u.pathname.startsWith('/api/win95/icqgram-live/')) && icqApi(u, req, json)) return;
    if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/stockproxy/')) return json({ok:false},404);
    let p = decodeURIComponent(u.pathname);
    if (/^\/(win95|windows95)\/?$/.test(p)) p='/windows95/index.html';
    else if (p.endsWith('/')) p+='index.html';
    if (p === '/windows95/index.html') {
      res.writeHead(200, {'content-type':MIME['.html'], 'cache-control':'no-store'});
      return res.end(HTML.replace('window.__win95WM={', () => BRIDGE));
    }
    if(p==='/admira-idioma.js'){
      const js=fs.readFileSync(path.join(ROOT,'admira-idioma.js'),'utf8');
      const marker='api.lang = function () { return current; };';
      if(!js.includes(marker)){res.writeHead(500);return res.end('No se encuentra el diccionario de idiomas.');}
      const hook="window.__gateDictionary=function(){return Object.keys(DICC).map(function(k){return [k,DICC[k]];});};\n";
      res.writeHead(200,{'content-type':MIME['.js'],'cache-control':'no-store'});
      return res.end(js.replace(marker,()=>hook+marker));
    }
    if (['/win95-idioma-ampliado.js','/win95-idioma-escritorio.js','/windows95/icqgram-idioma.js','/windows95/icqgram-telegram-v2.js'].includes(p)) {
      let js=fs.readFileSync(path.join(ROOT,p.slice(1)),'utf8');
      if(p==='/win95-idioma-escritorio.js'){
        const marker='  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar);';
        if(!js.includes(marker))throw new Error('No se encuentra el traductor del escritorio.');
        js=js.replace(marker,()=> '  window.__gateEscritorio=function(){pintarMenus();pintarEtiquetaRun();barrer();};'+marker);
      }
      res.writeHead(200,{'content-type':MIME['.js'],'cache-control':'no-store'});
      const nl=String.fromCharCode(10);
      const tracked=p==='/windows95/icqgram-telegram-v2.js'?'decorationTimer':'timer';
      return res.end(['(function(setTimeout){',js,'}).call(window,(window.__gateAsync&&window.__gateAsync.'+tracked+')||window.setTimeout);','//# sourceURL='+p].join(nl));
    }
    const f = path.resolve(ROOT, '.' + p);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, {'content-type':MIME[path.extname(f)] || 'application/octet-stream', 'cache-control':'no-store'});
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
  } catch (_) { if (!res.headersSent) res.writeHead(500); res.end(); }
});

let chrome, ws, profile, cleaned=false;
function cleanup() {
  if (cleaned) return; cleaned=true;
  try { ws?.close(); } catch (_) {}
  try { if (chrome && chrome.exitCode == null) { if (process.platform !== 'win32') process.kill(-chrome.pid,'SIGKILL'); else chrome.kill(); } } catch (_) { try { chrome?.kill('SIGKILL'); } catch (_) {} }
  try { server.closeAllConnections?.(); server.close(); } catch (_) {}
  if (profile) { try { fs.rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100}); } catch (_) {} }
}
const watchdog=setTimeout(() => { console.error('✗ La comprobación bilingüe superó '+Math.round(LIMIT/1000)+' s. Despliegue bloqueado.'); cleanup(); process.exit(1); },LIMIT);
for (const sig of ['SIGTERM','SIGINT']) process.on(sig,()=>{cleanup();process.exit(1);});

let seq=0;
const pending=new Map(), listeners=new Map();
function send(method, params={}, sessionId) {
  return new Promise((resolve,reject)=>{
    const id=++seq;
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Tiempo agotado en Chrome: '+method));},20000);
    pending.set(id,{resolve,reject,timer});
    ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));
  });
}
async function launch() {
  const exe=chromePath();
  if(!exe) throw new Error('No se encuentra Google Chrome, Chromium o Edge. Define CHROME con la ruta del navegador.');
  if(typeof WebSocket!=='function') throw new Error('La comprobación bilingüe necesita Node 22 o posterior.');
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  BASE='http://127.0.0.1:'+server.address().port;
  profile=fs.mkdtempSync(path.join(os.tmpdir(),'admira-bilingue-'));
  const flags=['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check',
    '--disable-background-networking','--disable-component-update','--disable-sync','--disable-extensions','--mute-audio',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
    '--disable-features=Translate','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--window-size=1440,1000','about:blank'];
  if(typeof process.getuid==='function' && process.getuid()===0) flags.unshift('--no-sandbox');
  chrome=spawn(exe,flags,{stdio:['ignore','ignore','pipe'],detached:process.platform!=='win32'});
  let chromeError=null; chrome.on('error',e=>chromeError=e);
  let log=''; chrome.stderr.on('data',d=>{log=(log+d).slice(-2000);});
  let port;
  for(let i=0;i<150;i++){
    if(chromeError) throw chromeError;
    const f=path.join(profile,'DevToolsActivePort');
    if(fs.existsSync(f)){const lines=fs.readFileSync(f,'utf8').trim().split('\n');if(lines.length>=2){port=lines;break;}}
    await sleep(100);
  }
  if(!port) throw new Error('Chrome headless no arrancó. '+log.slice(-500));
  ws=new WebSocket('ws://127.0.0.1:'+port[0]+port[1]);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  ws.addEventListener('message',ev=>{
    const m=JSON.parse(String(ev.data));
    if(m.id && pending.has(m.id)){
      const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);
      if(m.error)p.reject(new Error(m.error.message));else p.resolve(m.result);
    } else if(m.method) {
      const fn=listeners.get(m.sessionId);
      if(fn) fn(m);
    }
  });
}

// Solo en la prueba: seguir las lecturas del chat y las tareas de traducción y decoración.
function instalarSeguimientoIcq(){
  if(window!==window.top)return;
  const nativeTimeout=window.setTimeout.bind(window),nativeClear=window.clearTimeout.bind(window);
  const timers=new Set(),requests=new Set(),translationTimers=new Set();
  const channel=new MessageChannel(),queue=[];
  channel.port1.onmessage=()=>{const fn=queue.shift();if(fn)fn();};
  const turno=()=>new Promise(resolve=>{queue.push(resolve);channel.port2.postMessage(0);});
  const makeTimer=translation=>function(cb,delay,...args){
    if(typeof cb!=='function'||Number(delay)>1000)return nativeTimeout(cb,delay,...args);
    let id;
    id=nativeTimeout(function(...a){
      try{return cb.apply(this,a);}finally{timers.delete(id);translationTimers.delete(id);}
    },delay,...args);
    timers.add(id);if(translation)translationTimers.add(id);return id;
  };
  const timer=makeTimer(true),decorationTimer=makeTimer(false);
  window.clearTimeout=function(id){timers.delete(id);translationTimers.delete(id);return nativeClear(id);};
  const watchResponse=r=>{
    const token={};requests.add(token);
    const done=()=>turno().then(()=>requests.delete(token));
    for(const method of ['json','text']){
      const original=r[method].bind(r);
      r[method]=function(...args){return original(...args).finally(done);};
    }
    const clone=r.clone.bind(r);
    r.clone=function(){const c=clone();watchResponse(c);return c;};
  };
  const nativeFetch=window.fetch;
  window.fetch=function(input,init){
    const result=nativeFetch.apply(this,arguments);
    let tracked=false;
    try{
      const u=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,location.href);
      const method=String((init&&init.method)||(input&&input.method)||'GET').toUpperCase();
      tracked=method==='GET'&&u.origin===location.origin&&['/api/chat/hilo','/api/chat/sala-comun','/api/chat/icqgram-meta'].includes(u.pathname);
    }catch(_){}
    if(!tracked)return result;
    const token={};requests.add(token);
    result.then(r=>{
      if(r.ok)watchResponse(r);
      requests.delete(token);
    },()=>{requests.delete(token);});
    return result;
  };
  window.__gateAsync={timer,turno,pending:()=>timers.size+requests.size,pendingTimers:()=>timers.size,decorationTimer,pendingTranslations:()=>translationTimers.size};
}
function instalarHistorialBilingue(){
  if(window!==window.top)return;
  const norm=v=>String(v||'').trim().split(/\s+/).join(' ');
  const esperados=new Map();
  const anotar=e=>{
    const c=norm(e.read());
    if(!c||c===e.t)return;
    const lang=document.documentElement.lang.slice(0,2);
    const key=lang+'|'+e.t;
    if(!esperados.has(key)){
      let t=null;
      try{t=window.__win95IdiomaAmpliado?.traducir?.(e.t)||null;}catch(_){}
      esperados.set(key,t);
    }
    const t=esperados.get(key);
    if(t&&t!==e.t&&c===norm(t)){e.traduccionVista=c;e.idiomaVisto=lang;}
  };
  const procesar=(state,ms)=>{
    for(const m of ms){
      const list=state.porNodo.get(m.target);
      if(list)for(const e of list)anotar(e);
      // El traductor también puede sustituir el nodo de texto conservando su elemento.
      if(m.type==='childList'){
        const contenedores=state.porContenedor.get(m.target);
        if(contenedores){
          const c=norm([...m.target.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue||'').join(' '));
          for(const e of contenedores){
            if(!c||c===e.t)continue;
            const lang=document.documentElement.lang.slice(0,2),key=lang+'|'+e.t;
            if(!esperados.has(key)){
              let t=null;try{t=window.__win95IdiomaAmpliado?.traducir?.(e.t)||null;}catch(_){}
              esperados.set(key,t);
            }
            const t=esperados.get(key);
            if(t&&t!==e.t&&c===norm(t)){e.traduccionVista=c;e.idiomaVisto=lang;}
          }
        }
        for(const n of m.removedNodes){
          const check=x=>{const l=state.porNodo.get(x);if(l)for(const e of l)anotar(e);};
          check(n);
          const tw=document.createTreeWalker(n,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
          let x;while((x=tw.nextNode()))check(x);
        }
      }
    }
  };
  window.__gateHistorial={
    registrar(state,e,node){
      if(!state.historial){
        state.porNodo=new WeakMap();state.porContenedor=new WeakMap();
        state.historial=new MutationObserver(ms=>procesar(state,ms));
        state.historial.observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder','alt']});
      }
      let l=state.porNodo.get(node);
      if(!l){l=[];state.porNodo.set(node,l);}
      l.push(e);
      if(e.contenedor){
        let c=state.porContenedor.get(e.contenedor);
        if(!c){c=[];state.porContenedor.set(e.contenedor,c);}
        c.push(e);
      }
    },
    cerrar(state){
      if(!state.historial)return;
      procesar(state,state.historial.takeRecords());
      state.historial.disconnect();
    }
  };
}
const PRELOAD='window.__gatePairs=[];window.open=function(){return null;};('+instalarSeguimientoIcq.toString()+')();('+instalarHistorialBilingue.toString()+')();';

async function newPage() {
  const {browserContextId}=await send('Target.createBrowserContext');
  const {targetId}=await send('Target.createTarget',{url:'about:blank',browserContextId});
  const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
  const call=(m,p)=>send(m,p,sessionId);
  listeners.set(sessionId,m=>{
    if(m.method==='Page.javascriptDialogOpening') call('Page.handleJavaScriptDialog',{accept:false}).catch(()=>{});
  });
  await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:PRELOAD+';window.__gateIcqSnapshot='+icqSnapshot.toString()+';window.__gateSweepFn='+sweep.toString()+';window.__gateFinishFn='+finishSweep.toString()+';'});
  async function evaluate(fn,...a) {
    const expression=typeof fn==='function' ? '('+fn.toString()+')(...'+JSON.stringify(a)+')' : fn;
    const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,timeout:15000});
    if(r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async function key(key,code,keyCode) {
    await call('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:keyCode,nativeVirtualKeyCode:keyCode,...(key==='Enter'?{text:'\r'}:{})});
    await call('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:keyCode,nativeVirtualKeyCode:keyCode});
  }
  async function close(){listeners.delete(sessionId);try{await send('Target.disposeBrowserContext',{browserContextId});}catch(_){}}
  return {call,evaluate,key,close};
}
// Recorre también ventanas ocultas, shadow DOM e iframes locales.
// Solo omite la copia alternativa, permanentemente oculta, de textos duplicados ES/EN.
function sweep(origin) {
  const out=[], windows=[];
  const state=window.__gateSweep || (window.__gateSweep={seen:new Map(),entries:[]});
  const lang=document.documentElement.lang.toLowerCase().startsWith('en')?'en':'es';
  function burbuja(e){return !!e.closest?.('#asistGloboTxt');}
  function alternate(e) {
    try {
      const p=e.ownerDocument.location.pathname;
      const alt=lang==='en'?'es':'en';
      if(p==='/help/' || p==='/help/index.html'){
        // La ayuda contiene dos copias: se comprueba la del idioma activo.
        // Si el iframe no ha cambiado de idioma, no se omite nada incorrecto.
        const actual=e.ownerDocument.documentElement.lang;
        if(actual===lang&&e.closest('.'+alt))return true;
      }
    }catch(_){}
    return false;
  }
  function loc(e,docPrefix) {
    const win=e.closest?.('.win');
    const w=win?.id || '';
    let s=e.tagName.toLowerCase();
    if(e.id)s+='#'+e.id;
    else {
      const cls=e.getAttribute('class')||'';
      const c=cls.trim().split(/\s+/).filter(Boolean).slice(0,2);
      if(c.length)s+='.'+c.join('.');
    }
    let parent='';
    if(!w&&!e.id){
      const host=e.parentElement?.closest('[id]');
      if(host&&host!==e.ownerDocument.body&&host!==e.ownerDocument.documentElement)parent='#'+host.id+' ';
    }
    return docPrefix+(w&&w!==e.id?'#'+w+' ':parent)+s;
  }
  function add(value,e,field,node) {
    const t=String(value||'').replace(/\s+/g,' ').trim();
    if(!t||!/\p{L}/u.test(t)||alternate(e))return;
    let prefix='';
    try{if(e.ownerDocument!==document)prefix='iframe '+new URL(e.ownerDocument.location.href).pathname+' ';}catch(_){}
    const where=loc(e,prefix)+(field==='texto'?'':' @'+field);
    const read=()=>field==='texto'?(node?.nodeType===3?node.nodeValue:node?.textContent):field==='document.title'?e.ownerDocument.title:field==='value'?e.value:e.getAttribute(field);
    const screensaver=!!e.closest('[id*="saver" i],[id*="salvapantallas" i],[id*="screensaver" i],[class*="screensaver" i],[class*="salvapantallas" i]');
    const key=t+'\u0000'+where;
    const previous=state.seen.get(key);
    const entry={t,where,origin,read,node:node||e,contenedor:field==='texto'?e:null,...(screensaver?{screensaver:true}:{})};
    if(burbuja(e)){entry.bubble=true;}
    if(previous){
      (previous.refs||(previous.refs=[])).push(read);
      const old=String(previous.read()||'').replace(/\s+/g,' ').trim();
      if(old!==t||(!previous.node.isConnected&&(node||e).isConnected)){previous.read=read;previous.node=node||e;window.__gateHistorial?.registrar(state,previous,previous.node);}
      return;
    }
    state.seen.set(key,entry);state.entries.push(entry);
    window.__gateHistorial?.registrar(state,entry,entry.node);
  }
  function visit(root) {
    const doc=root.ownerDocument||root;
    const walker=doc.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    let n=root.nodeType===1?root:walker.nextNode();
    while(n){
      if(n.nodeType===3){
        const e=n.parentElement;
        if(e&&!/^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(e.tagName)){
          const menu=e.closest('.menubar > span,.run-open-lbl');
          if(menu){
            if(!menu.__gateSeen){menu.__gateSeen=true;add(menu.textContent,menu,'texto',menu);}
          } else add(n.nodeValue,e,'texto',n);
        }
      } else if(n.nodeType===1){
        if(n.classList.contains('win')) {
          const menu=/^(smenu|sub[2-5]?|dmenu2?|imenu|tbmenu|taskmenu|volpop)$/.test(n.id)||/-menu$/.test(n.id);
          if(!menu&&n.style.display&&n.style.display!=='none')windows.push(n.id||n.className);
        }
        for(const a of ['title','aria-label','placeholder','alt']) if(n.hasAttribute(a)) add(n.getAttribute(a),n,a,n);
        if(n.tagName==='INPUT'&&/^(button|submit|reset)$/i.test(n.type))add(n.value,n,'value',n);
        if(n.shadowRoot)visit(n.shadowRoot);
        if(n.tagName==='IFRAME'){
          try{
            const d=n.contentDocument;
            if(d&&d.body&&d.location.href!=='about:blank'){
              if(d.title)add(d.title,d.documentElement,'document.title',d.documentElement);
              visit(d.documentElement);
            }
          }catch(_){}
        }
      }
      n=walker.nextNode();
    }
  }
  if(document.title)add(document.title,document.documentElement,'document.title',document.documentElement);
  visit(document.documentElement);
  function clearMenus(root){
    for(const e of root.querySelectorAll('.menubar > span,.run-open-lbl'))delete e.__gateSeen;
    for(const f of root.querySelectorAll('iframe')){try{if(f.contentDocument)clearMenus(f.contentDocument);}catch(_){}}
    for(const e of root.querySelectorAll('*'))if(e.shadowRoot)clearMenus(e.shadowRoot);
  }
  clearMenus(document);
  const pairs=window.__gatePairs.splice(0);
  if(!state.extraDictionary&&window.__win95IdiomaAmpliado){
    state.extraDictionary=true;
    const a=window.__win95IdiomaAmpliado;
    for(const [k,v] of Object.entries(a.D||{}))pairs.push([k,v]);
  }
  if(window.__gateDictionary && !state.dictionary){state.dictionary=true;pairs.push(...window.__gateDictionary());}
  return {out,windows,pairs};
}

function finishSweep() {
  const state=window.__gateSweep;
  if(!state)return [];
  window.__gateHistorial?.cerrar(state);
  const lang=document.documentElement.lang.toLowerCase().startsWith('en')?'en':'es';
  const currentByLocation=new Map();
  for(const e of state.entries){
    if(!e.node.isConnected)continue;
    const c=String(e.read()||'').replace(/\s+/g,' ').trim();
    if(!currentByLocation.has(e.where))currentByLocation.set(e.where,new Set());
    currentByLocation.get(e.where).add(c);
  }
  const a=window.__win95IdiomaAmpliado;
  const out=state.entries.map(e=>{
    let current=String(e.read()||'').replace(/\s+/g,' ').trim();
    let transient=false;
    if(!e.node.isConnected&&current===e.t){
      let translated=null;
      try{translated=a?.traducir?.(e.t);}catch(_){}
      if(translated&&translated!==e.t&&currentByLocation.get(e.where)?.has(translated))current=translated;
    }
    if(current===e.t&&e.refs){
      let translated=null;
      try{translated=a?.traducir?.(e.t);}catch(_){}
      if(translated&&translated!==e.t){
        const values=e.refs.map(r=>String(r()||'').replace(/\s+/g,' ').trim());
        if(values.length&&values.every(v=>v===translated))current=translated;
      }
    }
    // La traducción se observó realmente en este mismo elemento antes de que desapareciera.
    if((!e.node.isConnected||current!==e.t)&&e.traduccionVista&&e.idiomaVisto===lang){
      if(current===e.t)current=e.traduccionVista;
    }
    if(e.bubble&&a?.globoMostrado&&e.t!==a.globoMostrado&&a.globoMostrado.startsWith(e.t)){
      transient=true;
    }
    // Los textos iniciales se sustituyen a menudo cambiando todo el nodo de texto.
    if(current===e.t&&!e.node.isConnected){
      const contenedor=e.contenedor;
      let ahora="";
      if(contenedor&&contenedor.isConnected){
        ahora=[...contenedor.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue||"").join(" ").replace(/\s+/g," ").trim();
      }else{
        const valores=[...(currentByLocation.get(e.where)||[])];
        if(valores.length===1)ahora=valores[0];
      }
      if(ahora&&ahora!==e.t)current=ahora;
      else if(!ahora&&contenedor&&contenedor.isConnected)current="";
    }
    return {t:e.t,where:e.where,origin:e.origin,...(e.screensaver?{screensaver:true}:{}),...(current!==e.t?{replacedBy:current}:{}),...(transient?{typingPrefix:a.globoMostrado}:{})};
  });
  // Los fragmentos de la animación se comparan con el mensaje completo en el idioma activo.
  const fullBubbles=((a&&a.globos)||[]).filter(x=>x.lang.startsWith(lang)).map(x=>String(x.texto).replace(/\s+/g,' ').trim());
  const bubbleTexts=fullBubbles.concat(state.entries.filter(e=>e.bubble).flatMap(e=>[e.t,String(e.read()||'').replace(/\s+/g,' ').trim()])).filter(Boolean);
  for(const e of out){
    if(!e.where.includes('#asistGloboTxt'))continue;
    let longest=e.t;
    for(const t of bubbleTexts)if(t.length>longest.length&&t.startsWith(e.t))longest=t;
    if(longest!==e.t)e.typingPrefix=longest;
  }
  window.__gateSweep={seen:new Map(),entries:[]};
  return out;
}

// Acciones que no abren una ventana normal o necesitan parámetros concretos.
const SKIP = new Set([
 'openApp','openUrl','openIcon','openShortcut','openMyPcSpecial','abrirDesdeBoton','abrirDesdeUrl','abrirFichaEnWin95',
 'openSub','openBrMenu','openImMoveSub','openMailMenu','openNapMenu','openNoteMenu','openMenuItemCtx','openIconMenu',
 'openTrashIconMenu','openDeskMenu','openNewMenu','openMatrix','openPills','openDeus','openHidef',
 'openMediaFile','openContenido','openStartDemo','abrirEntradaPresentacion','openRealChat','openConsejeroAprende',
 'openChat','openDoc','openFolder','openPresentacion','openExpertoView','openControlRemoto',
 'abrirAdjuntosIdea','openContenidosCarpeta','openModoPresentaciones','openHackeo'
]);

function inventory(funciones,skip) {
  const g=window.__bilingueGate;
  if(!g)throw new Error('No se cargó el gestor de ventanas.');
  const items=[], seen=new Set();
  function put(name,type,key,arg){if(!seen.has(name)){seen.add(name);items.push({name,type,key,arg});}}
  for(const el of document.querySelectorAll('.icon')) {
    if(el.id)put('icono:'+el.id,'icon',el.id);
  }
  const programs=g.get('startPrograms');
  if(programs) for(const p of programs())put('programa:'+p.id,'program',p.id);
  for(const f of funciones){
    if(!skip.includes(f)&&typeof g.get(f)==='function')put(f,'function',f);
  }
  put('openNote(full)','function','openNote',true);
  put('openPresentacion','function','openPresentacion','admiranext');
  put('openHackeo','function','openHackeo','control');
  const fs=g.get('FS');
  if(fs)for(const [id,v] of Object.entries(fs)){
    if(v&&v.kind==='folder')put('carpeta:'+id,'function','openFolder',id);
  }
  const settings=g.get('startSettingsItems');
  if(settings)settings().forEach((s,i)=>{if(typeof s.fn==='function')put('configuración:'+(s.id||i),'setting',s.id||String(i));});
  return items;
}

async function runItem(item) {
  const g=window.__bilingueGate;
  try{
    let p;
    if(item.type==='icon'){
      const e=document.getElementById(item.key);
      if(!e)return 'icono ausente';
      p=g.get('openIcon')(e);
    }else if(item.type==='program'){
      p=g.get('startPrograms')().find(x=>x.id===item.key)?.fn?.();
    }else if(item.type==='setting'){
      p=g.get('startSettingsItems')().find((x,i)=>String(x.id||i)===item.key)?.fn?.();
    }else{
      p=item.arg===undefined?g.get(item.key)():g.get(item.key)(item.arg);
    }
    if(p&&typeof p.then==='function')await Promise.race([p,new Promise(r=>setTimeout(r,500))]);
    return null;
  }catch(e){return String(e&&e.message||e).slice(0,220);}
}

async function switchRun(page,lang) {
  await page.evaluate(()=>{
    const g=window.__bilingueGate;
    try{g.get('closeHackeo')?.();}catch(_){}
    try{g.get('closeStart')?.();}catch(_){}
    document.querySelector('#start').click();
    document.querySelector('#mi-run').click();
  });
  await sleep(150);
  await page.evaluate(()=>{
    const i=document.querySelector('#rundlg .run-input');
    if(!i)throw new Error('No se abrió Ejecutar desde Inicio.');
    i.focus();i.select();
  });
  await page.call('Input.insertText',{text:lang==='es'?'win95':'windows95'});
  await page.key('Enter','Enter',13);
  await sleep(1000);
  const got=await page.evaluate(()=>({lang:document.documentElement.lang,path:location.pathname,start:document.querySelector('#start')?.textContent.trim()}));
  if(!got.lang.toLowerCase().startsWith(lang))throw new Error('Ejecutar no cambió el idioma a '+lang+': '+JSON.stringify(got));
}

async function checkMando(page,lang,collect,actual=false) {
  const result=await page.evaluate(async (lang,actual)=>{
    const M=window.Win95TvMando,C=window.Win95MediaCache,g=window.__bilingueGate;
    if(!M||!C)throw new Error('No se cargó el mando de admira.tv o su caché.');
    const wait=()=>new Promise(r=>setTimeout(r,30));
    const es=lang==='es';
    const E=es?
      {window:'admira.tv · Información y mando',close:'Cerrar información y mando',remote:'Mando remoto',playlist:'Lista de reproducción',
       prev:'Anterior',play:'Reproducir',pause:'Pausa',next:'Siguiente',mute:'Silenciar',unmute:'Activar sonido',volume:'Volumen',
       exit:'Salir de pantalla completa',empty:'La lista de reproducción está vacía',thumb:'Miniatura del contenido',seek:'Posición de reproducción',
       artist:'Artista',image:'Imagen fija',descargada:'Descargado',descargando:'Descargándose',pendiente:'Pendiente',download:'Descarga',
       channel:'Canal de admira.tv',noContent:'Sin contenido abierto',channelHint:'El canal integrado se controla desde admira.tv.',
       sync:'Cualquier selección desde aquí reproduce en este dispositivo.'}:
      {window:'admira.tv · Information and remote control',close:'Close information and remote control',remote:'Remote control',playlist:'Playlist',
       prev:'Previous',play:'Play',pause:'Pause',next:'Next',mute:'Mute',unmute:'Unmute',volume:'Volume',
       exit:'Exit fullscreen',empty:'The playlist is empty',thumb:'Content thumbnail',seek:'Playback position',
       artist:'Artist',image:'Still image',descargada:'Downloaded',descargando:'Downloading',pendiente:'Pending',download:'Download',
       channel:'admira.tv channel',noContent:'No content open',channelHint:'The embedded channel is controlled from admira.tv.',
       sync:'Selecting an item here plays it on this device.'};
    if(actual){
      g.get('openMedia')(true);
      if(!document.getElementById('mpStage').classList.contains('mp-fs-css'))document.getElementById('mpMax').click();
      await wait();
      const stage=document.getElementById('mpStage');
      stage.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));
      const o=document.getElementById('admiraTvMando');
      if(!o||!stage.classList.contains('mp-fs-css'))throw new Error('El doble clic no abrió el mando en el reproductor a pantalla completa.');
      if(o.querySelector('.atv-heading').textContent!==E.window)throw new Error('Idioma incorrecto en el mando del reproductor: '+lang);
    }else{
      const urls={descargada:location.origin+'/__mando-gate/descargado.mp4',descargando:location.origin+'/__mando-gate/descargando.mp4',pendiente:location.origin+'/__mando-gate/pendiente.mp4'};
      if(!await C.estaEnDisco(urls.descargada))await C.guardarEnDisco(urls.descargada,new Blob(['video'],{type:'video/mp4'}),'video/mp4');
      if(M.status(urls.descargando)!=='descargando')M.prefetch([{url:urls.pendiente.replace('pendiente','inicio')},{url:urls.descargando}],0);
      for(let i=0;i<100&&M.status(urls.descargando)!=='descargando';i++)await wait();
      await M.refresh(true);
      const host=document.createElement('div');host.id='__mandoGateHost';document.body.appendChild(host);
      const items=Object.keys(urls).map((k,i)=>({id:'gate-'+i,url:urls[k],titulo:'',duracion:10}));
      const st={current:{...items[0],titulo:'Elephants Dream',artista:'Blender',tags:['#AdmiraMediaPlayer']},items,index:0,playlist:'#AdmiraMediaPlayer',tags:['#AdmiraMediaPlayer'],duration:10,elapsed:2,playing:true,muted:false,volume:.5,audio:true};
      const adapter={active:()=>true,host:()=>host,state:()=>st,exit:()=>{}};
      window.__mandoGate={host,st,items,urls,adapter,E};
      if(!M.show(adapter))throw new Error('No se pudo abrir el mando de admira.tv.');
    }
    return true;
  },lang,actual);
  if(!result)throw new Error('No se abrió el mando de admira.tv.');
  await collect();
  if(actual){
    await page.evaluate(()=>{window.Win95TvMando.hide();window.__bilingueGate.get('closeMedia')();});
    return;
  }
  const variants=['muted','download1','download2','image','empty','channel','sync','final'];
  for(const variant of variants){
    await page.evaluate(async variant=>{
      const M=window.Win95TvMando,f=window.__mandoGate,E=f.E;
      let o=document.getElementById('admiraTvMando');
      /* La recopilación de textos puede durar más que el cierre automático del mando. */
      if(!o){M.show(f.adapter);o=document.getElementById('admiraTvMando');}
      if(o)o.dispatchEvent(new Event('pointermove'));
      const fail=msg=>{throw new Error('Mando admira.tv ('+document.documentElement.lang+'): '+msg);};
      const eq=(got,want,what)=>{if(got!==want)fail(what+' = '+JSON.stringify(got)+'; esperado '+JSON.stringify(want));};
      const q=sel=>{const e=o&&o.querySelector(sel);if(!e)fail('falta '+sel);return e;};
      const txt=sel=>q(sel).querySelector('.atv-btn-text')?.textContent;
      const colors={descargada:'rgb(0, 208, 0)',descargando:'rgb(255, 32, 32)',pendiente:'rgb(255, 255, 255)'};
      function checkCurrent(){
        M.render();o=document.getElementById('admiraTvMando');
        eq(q('.atv-heading').textContent,E.window,'título');
        eq(q('.atv-close').title,E.close,'cerrar');
        for(const [sel,k] of [['.atv-volume','volume'],['.atv-seek','seek'],['.atv-thumb','thumb']]){
          eq(q(sel).title,E[k],sel);eq(q(sel).getAttribute('aria-label'),E[k],sel+' aria-label');
        }
        for(const k of ['prev','play','next','mute','exit']){
          const key=k==='play'?(f.st.playing?'pause':'play'):k==='mute'?(f.st.muted?'unmute':'mute'):k;
          const sel='[data-action="'+k+'"]';
          eq(txt(sel),E[key],sel);eq(q(sel).title,E[key],sel+' title');eq(q(sel).getAttribute('aria-label'),E[key],sel+' aria-label');
        }
        const current=q('.atv-current-download');
        if(f.st.current.url){
          const k=M.status(f.st.current.url);
          eq(current.dataset.download,k,'descarga actual');
          eq(current.title,E[k],'tooltip descarga actual');
          eq(current.textContent,E[k],'descarga actual visible');
          eq(getComputedStyle(current.querySelector('.atv-dot')).backgroundColor,colors[k],'color descarga actual');
        }
        for(const d of o.querySelectorAll('.atv-download')){
          const k=d.dataset.download;
          if(!E[k])fail('estado desconocido '+k);
          eq(d.title,E[k],'tooltip '+k);
          eq(getComputedStyle(d.querySelector('.atv-dot')).backgroundColor,colors[k],'color '+k);
        }
      }
      checkCurrent();
      {
        const fItems=f.st.items||[];
        const n=fItems.filter(x=>M.status(x.url)==='descargada').length;
        const expected=n+'/'+fItems.length+(document.documentElement.lang.startsWith('en')?' saved locally':' en local');
        eq(q('.atv-info-saved').textContent,expected,'total guardado en información');
        if(!q('.atv-list-saved').textContent.startsWith(expected))fail('total guardado en la lista');
      }
      if(variant==='muted'){
        const states=[...o.querySelectorAll('.atv-item .atv-download')].map(d=>d.dataset.download);
        eq(states.join(','),'descargada,descargando,pendiente','estados de la lista');
        eq(q('.atv-tag').textContent,'#AdmiraMediaPlayer','hashtag');
        eq(q('.atv-artist').textContent,E.artist+': Blender','artista');
        if(!o.innerText.includes(E.playlist)||!o.innerText.includes(E.remote))fail('faltan la lista o el mando');
        f.st.playing=false;f.st.muted=true;
      }else if(variant==='download1'||variant==='download2'){
        const i=variant==='download1'?1:2;f.st.index=i;f.st.current={...f.items[i],titulo:'Elephants Dream'};
      }else if(variant==='image'){
        f.st.image=true;
      }else if(variant==='empty'){
        if(variant==='empty')eq(q('.atv-time').textContent,E.image,'imagen');
        f.st.image=false;f.st.items=[];f.st.index=-1;f.st.current={};
      }else if(variant==='channel'){
        eq(q('.atv-title').textContent,E.noContent,'sin contenido');
        eq(q('.atv-empty').textContent,E.empty,'lista vacía');
        f.st.channel=true;f.st.audio=false;
      }else if(variant==='sync'){
        eq(q('.atv-title').textContent,E.channel,'canal');
        if(!o.textContent.includes(E.channelHint))fail('falta aviso del canal');
        f.st.channel=false;f.st.audio=true;f.st.sync=true;
      }else{
        if(!o.textContent.includes(E.sync))fail('falta aviso de sincronización');
        f.st.sync=false;f.st.items=f.items;f.st.index=0;f.st.current={...f.items[0],titulo:'Elephants Dream'};
      }
      M.render();
      checkCurrent();
    },variant);
    await collect();
  }
  const T=await page.evaluate(()=>window.Win95TvMando.texts);
  const keys=Object.keys(T.es).sort().join(','),other=Object.keys(T.en).sort().join(',');
  if(keys!==other||Object.keys(T.es).some(k=>!T.es[k]||!T.en[k]))throw new Error('Faltan traducciones en el mando de admira.tv.');
}

async function runRoute(route,initial) {
  const page=await newPage();
  await page.call('Page.navigate',{url:BASE+route});
  let ready=false;
  for(let i=0;i<150;i++){
    try{ready=await page.evaluate(()=>!!(window.__bilingueGate&&document.querySelector('#start')&&document.readyState!=='loading'));}catch(_){}
    if(ready)break;
    await sleep(100);
  }
  if(!ready)throw new Error('No cargó '+route);
  await sleep(2200);
  const records=[], windows=new Set(), pairs=[], errors=[];
  let current=route+' ('+initial+')';
  async function collect(){
    const r=await page.evaluate(sweep,current);
    for(const w of r.windows)windows.add(w.replace(/[0-9]{10,}/g,''));
    for(const p of r.pairs)pairs.push(p);
  }
  async function finish(){
    // Ejecutar los traductores existentes y capturar sin ceder el control entre ambas
    // operaciones. Los textos que sigan sin traducción continúan fallando.
    const r=await page.evaluate(async(origin)=>{
      await window.__gateAsync.turno();
      const a=window.__win95IdiomaAmpliado,I=window.IcqgramIdioma;
      window.__gateEscritorio?.();
      a?.barrer?.();
      I?.actualizar?.();
      a?.barrer?.();
      const r=window.__gateSweepFn(origin);
      return {windows:r.windows,pairs:r.pairs,entries:window.__gateFinishFn()};
    },current);
    for(const w of r.windows)windows.add(w.replace(/[0-9]{10,}/g,''));
    for(const p of r.pairs)pairs.push(p);
    records.push(...r.entries);
  }
  async function verify(lang){
    const s=await page.evaluate(()=>document.documentElement.lang);
    if(!s.toLowerCase().startsWith(lang))throw new Error(current+': idioma esperado '+lang+', encontrado '+s);
  }
  async function closeMando(){
    await page.evaluate(()=>{
      window.Win95TvMando?.hide();
      window.__mandoGate?.host.remove();
      delete window.__mandoGate;
    });
  }
  await verify(initial);
  await collect();
  await page.evaluate(()=>{document.querySelector('#start').click();});
  await sleep(150);await collect();
  for(const [kind,anchor] of [['programs','mi-programs'],['docs','mi-docs'],['settings','mi-settings']]){
    await page.evaluate((kind,anchor)=>{const g=window.__bilingueGate;g.get('showStartSub')(kind,anchor);
      if(kind==='docs')for(const f of ['showPresSub','showDemosSub','showUniversidadSub','showContenidosSub']){
        try{g.get(f)?.(document.querySelector('#sub .mi'));}catch(_){}
      }
    },kind,anchor);
    await sleep(200);await collect();
  }
  await page.evaluate(()=>{window.__bilingueGate.get('closeStart')();});
  const items=await page.evaluate(inventory,FUNCIONES,[...SKIP]);
  for(const item of items){
    current=route+' ('+initial+') · '+item.name;
    const err=await page.evaluate(runItem,item);
    if(err)errors.push({item:item.name,error:err});
    await sleep(40);
    await collect();
  }
  await sleep(1200);
  current=route+' ('+initial+')';
  await collect();
  await verify(initial);
  const previous=current;
  current=route+' ('+initial+') · mando admira.tv';
  await checkMando(page,initial,collect,true);
  // La conexión del reproductor real no debe dejar abierto el mando.
  await checkMando(page,initial,collect,false);
  await finish();
  await closeMando();
  current=previous;
  const openWindows=[...windows];
  // Ejecuta ambos cambios conservando el estado de la página.
  const other=initial==='es'?'en':'es';
  for(const lang of [other,initial]){
    await switchRun(page,lang);
    current=route+' → Ejecutar '+(lang==='es'?'win95':'windows95')+' ('+lang+')';
    await collect();
    await page.evaluate(()=>{
      const g=window.__bilingueGate;
      g.get('closeStart')();document.querySelector('#start').click();
      document.querySelector('#mi-run').click();
    });
    await sleep(200);await collect();
    await page.evaluate(()=>{document.querySelector('#rundlg [data-cancel]')?.click();});
    await collect();
    const before=current;
    current+=' · mando admira.tv';
    await checkMando(page,lang,collect,false);
    await finish();
    await closeMando();
    current=before;
  }
  return {route,records,windows:[...windows],openWindows,items:items.map(x=>x.name),pairs,errors};
}
// ICQGram real con datos simulados. El servidor de esta prueba nunca reenvía peticiones.
const ICQ_FIX = { login: false, fail: false, liveLogin: false };
function icqApi(u, req, json) {
  if (!u.pathname.startsWith('/api/chat/') && !u.pathname.startsWith('/api/win95/icqgram-live/')) return false;
  const now = new Date().toISOString();
  const action = async () => {
    let body = {};
    const chunks = [];
    for await (const c of req) chunks.push(c);
    try { body = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch (_) {}
    const p = u.pathname;
    if (p === '/api/chat/sesion') return json({ok:true,exp:Date.now()+86400000,nombre:'Carlos'});
    if (p === '/api/chat/sala-comun') {
      if (req.method === 'POST') {
        if (ICQ_FIX.fail) return json({ok:false},500);
        return json({ok:true,id:'c:gate',entregados:2,total:2,tema:{para:'Leyendas y Actuales'}});
      }
      if (ICQ_FIX.fail) return json({ok:false},500);
      if (ICQ_FIX.empty) return json({ok:true,mensajes:[],bandeja:'ok'});
      return json({ok:true,bandeja:'ok',mensajes:[
        {id:'c:gate1',tipo:'carlos',de:'Carlos Silva',de_bando:'carlos',para:'Leyendas y Actuales',para_bando:'ambos',texto:'OK 1',ts:new Date(Date.now()-90000000).toISOString(),hora:'08:05',entrega:'entregado',entregas:[{persona:'huang',entrega:'entregado',encargo:101,encargo_estado:'done'}]},
        {id:'r:gate2',tipo:'respuesta',de:'Jensen Huang',persona:'huang',de_bando:'actuales',para:'Carlos Silva',texto:'OK 2',ts:now,hora:'09:00',responde_a:'c:gate1'},
        {id:'b:gate3',tipo:'consejeros',de:'Steve Jobs',de_bando:'leyendas',para:'Elon Musk',para_bando:'actuales',texto:'OK 3',ts:now,hora:'09:01'}
      ]});
    }
    if (p === '/api/chat/hilo') {
      const per=u.searchParams.get('persona')||'huang';
      if(ICQ_FIX.empty)return json({ok:true,persona:per,turnos:[]});
      if(per==='whiterabbit')return json({ok:true,persona:per,turnos:[
        {id:'wg1',rol:'carlos',texto:'OK 1',ts:now,hora:'09:00',entrega:'entregado',encargo:301,encargo_estado:'pending',en_cola:true},
        {id:'wg2',rol:'carlos',texto:'OK 2',ts:now,hora:'09:00',entrega:'entregado',encargo:302,encargo_estado:'ack',leido_en:'2027-01-02T08:21:00Z'},
        {id:'wg3',rol:'carlos',texto:'OK 3',ts:now,hora:'09:00',entrega:'entregado',encargo:303,encargo_estado:'blocked'},
        {id:'wg4',rol:'carlos',texto:'OK 4',ts:now,hora:'09:00',entrega:'error'},
        {id:'wg5',rol:'carlos',texto:'OK 5',ts:now,hora:'09:00',entrega:'sin_confirmar'},
        {id:'wg6',rol:'carlos',texto:'OK 6',ts:now,hora:'09:00',entrega:'entregado',encargo:306,encargo_estado:'cancelled'},
        {id:'wg7',rol:'carlos',texto:'OK 7',ts:now,hora:'09:00',entrega:'entregado',encargo:307,encargo_estado:'failed'},
        {id:'wg8',rol:'carlos',texto:'OK 8',ts:now,hora:'09:00',entrega:'entregado',encargo:308,encargo_estado:'done'},
        {id:'wg9',rol:'carlos',texto:'OK 9',ts:now,hora:'09:00',entrega:'entregado',encargo:309,encargo_estado:'pending'}
      ]});
      return json({ok:true,persona:per,turnos:[
        {id:'hgate1',rol:'carlos',texto:'OK 4',ts:now,hora:'09:00',entrega:'entregado',encargo:90,encargo_estado:'done',autor_nombre:'Carlos Silva'},
        {id:'hgate2',rol:'carlos',texto:'OK 5',ts:now,hora:'09:01',entrega:'entregado',encargo:91,encargo_estado:'ack',autor_nombre:'Carlos Silva'},
        {id:'hgate3',rol:per,texto:'OK 6',ts:now,hora:'09:02'}
      ]});
    }
    if (p === '/api/chat/enviar') {
      if(ICQ_FIX.fail)return json({ok:false},500);
      return json({ok:true,turno:{id:String(body.msg_id||'gate'),entrega:'entregado',encargo:200}},201);
    }
    if (p === '/api/chat/icqgram-archivo') {
      if(ICQ_FIX.fail)return json({ok:false},500);
      return json({ok:true,adjunto:{id:'a'.repeat(24),nombre:'test.png',tipo:'image/png',clase:'imagen',bytes:100}});
    }
    if (p === '/api/chat/icqgram-meta') {
      if(u.searchParams.get('resumen')==='1'){const chats={sala:{escribiendo:[{persona:'huang',nombre:'Jensen Huang'},{persona:'jobs',nombre:'Steve Jobs'}]},'sala-deep':{escribiendo:[{persona:'trinity',nombre:'Trinity'},{persona:'smith',nombre:'Smith'},{persona:'niobe',nombre:'Niobe'}]}};for(const per of ['wozniak','musk','ive','neo'])chats['hilo:'+per]={escribiendo:[{persona:per,nombre:per}]};return json({ok:true,chats});}
      const chatMeta=u.searchParams.get('chat')||'sala';
      const escribiendo=chatMeta==='sala-deep'?[{persona:'neo',nombre:'Neo'},{persona:'trinity',nombre:'Trinity'}]:chatMeta==='sala'?[{persona:'huang',nombre:'Jensen Huang'},{persona:'jobs',nombre:'Steve Jobs'},{persona:'wozniak',nombre:'Steve Wozniak'}]:[{persona:chatMeta.slice(5)||'huang',nombre:'Jensen Huang'}];
      const reacciones=chatMeta.startsWith('hilo:')?{hgate1:{'👍':['carlos','huang']},hgate3:{'🔥':['huang']}}:{'c:gate1':{'👍':['carlos','huang'],'❤️':['jobs']},'r:gate2':{'😂':['wozniak','musk']},'b:gate3':{'👏':['disney']}};
      return json({ok:true,meta:{respuestas:{},reacciones,editados:{},borrados:{},fijado:null,leido_ts:null,escribiendo}});
    }
    if(p==='/api/win95/icqgram-live/status')return json({ok:true,cloud:true,authorized:true,stage:'ready',configured:true});
    if(p==='/api/win95/icqgram-live/dialogs')return json({ok:true,search:false,dialogs:[{id:'1',title:'Alex',name:'Alex',type:'user',date:now}]});
    if(p==='/api/win95/icqgram-live/messages')return json({ok:true,messages:[
      {id:'1',text:'OK 7',date:now,out:false,sender:'Alex'},
      {id:'2',text:'OK 8',date:now,out:true,sender:'Carlos',replyTo:1}
    ]});
    return json({ok:true});
  };
  action().catch(()=>{try{json({ok:false},500);}catch(_){}});
  return true;
}

// Captura inmediata del estado actual, independiente de los nodos que desaparecen después.
function icqSnapshot(origin) {
  const out=[],I=window.IcqgramIdioma;
  const add=(v,where)=>{const t=String(v||'').replace(/\s+/g,' ').trim();if(t&&/\p{L}/u.test(t))out.push({t,where,origin});};
  const loc=e=>{
    const w=e.closest?.('#icq,#icqc,#icqLegacyW');
    let s=e.tagName.toLowerCase();
    if(e.id)s+='#'+e.id;else if(typeof e.className==='string'&&e.className.trim())s+='.'+e.className.trim().split(/\s+/).slice(0,2).join('.');
    return (w&&w!==e?'#'+w.id+' ':'')+s;
  };
  function visit(doc,prefix) {
    if(!doc||!doc.body)return;
    const tw=doc.createTreeWalker(doc.body,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    let n;
    while((n=tw.nextNode())){
      const e=n.nodeType===3?n.parentElement:n;
      if(!e)continue;
      if(n.nodeType===1&&n.tagName==='IFRAME'){
        try{if(n.contentDocument&&/^\/icqgram-live\//.test(n.contentDocument.location.pathname))visit(n.contentDocument,'iframe /icqgram-live/ ');}catch(_){}
      }
      const scoped=I?I.ambito(e):!!e.closest('#icq,#icqc,#icqLegacyW');
      if(!scoped)continue;
      if(n.nodeType===3){
        if(/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(e.tagName))continue;
        if(I&&I.contenido(e,n))continue;
        add(n.nodeValue,prefix+loc(e));
      }else if(n.nodeType===1){
        for(const a of ['title','aria-label','placeholder','alt']){
          if(!n.hasAttribute(a))continue;
          // Nombres de ficheros y títulos de personas son datos, no rótulos traducibles.
          if((a==='alt'||a==='title')&&e.matches('.icqtg-media,img.icqtg-media,#icqHist .im img.sala-cara,#icqHist .im a img,#items img,.icqtg-previa img,.sala-cara'))continue;
          if(e.closest('#items button.chat,#icqHist .iq2-cita-msg,.icqtg-previa-info,.icqtg-ficha-info'))continue;
          add(n.getAttribute(a),prefix+loc(e)+' @'+a);
        }
      }
    }
  }
  visit(document,'');
  const dialogs=(window.__icqDialogs||[]).splice(0);
  for(const d of dialogs)add(d,'ICQGram @dialog');
  return out;
}

async function runIcq(route,initial) {
  const page=await newPage();
  const records=[],pairs=[],covered=[];
  let current=route+' ('+initial+') · ICQGram';
  const snap=async()=>{await sleep(450);records.push(...await page.evaluate(icqSnapshot,current));};
  const wait=async(fn,label,...a)=>{
    for(let i=0;i<60;i++){try{if(await page.evaluate(fn,...a))return;}catch(_){}await sleep(100);}
    throw new Error(current+': no se pudo abrir o comprobar '+label+'.');
  };
  // Abre el contacto indicado y captura la conversación solo cuando han terminado la carga,
  // la decoración y los traductores. Un único reintento si no llega a estar lista.
  // Los errores de traducción se comprueban después y nunca provocan un reintento.
  const snapPrivado=async(opts)=>{
    let detalle='';
    for(let intento=1;intento<=2;intento++){
      let estado=null;
      let recuperado=false;
      const limite=Date.now()+8000;
      while(Date.now()<limite){
        try{
          const r=await page.evaluate(async(o,estado,intento,recuperado,origin)=>{
            const g=window.__bilingueGate,asyncIcq=window.__gateAsync;
            if(!g||!asyncIcq)return {detalle:'la página aún no está preparada'};
            if(!estado){
              if(intento>1&&!recuperado){
                g.get('openIcq')(true);
                g.get('renderContacts')();
              }
              if(!g.get('icqgLive')())return {recuperado:intento>1,detalle:'ICQGram Live aún no está conectado'};
              const icq=g.get('ICQ'),antes=icq.chatId;
              let persona=o.persona;
              if(o.cid){
                const c=g.get('contact')(o.cid);
                const list=document.querySelector('#clist');
                let row=list&&[...list.querySelectorAll('.crow[data-id]')].find(e=>e.getAttribute('data-id')===o.cid);
                if(!c||!row)return {recuperado:intento>1,detalle:'falta la fila del contacto '+o.cid};
                persona=c.deep?g.get('deepPersona1a1')(c):c.persona;
                if(o.cid.startsWith('d-')){
                  const grupo=list.querySelector('.cgrp[data-grp="deepagents"]');
                  if(grupo&&grupo.parentNode.classList.contains('col'))grupo.click();
                }
                row=[...list.querySelectorAll('.crow[data-id]')].find(e=>e.getAttribute('data-id')===o.cid);
                if(!row)return {recuperado:intento>1,detalle:'falta la fila del contacto '+o.cid};
                row.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
              }else if(o.modo==='sinCanal'){
                g.get('abrirPrivadoSinCanal')({deep:true,persona:'AgenteGate',name:'AgenteGate'});
              }else if(o.modo==='pestana'){
                g.get('openIcq')(true);
                g.get('openSalaChat')('consejo');
                g.get('salaPrivadaAbrir')('huang');
              }
              return {estado:{antes,persona,sesion:icq.chatId},recuperado:intento>1};
            }
            await asyncIcq.turno();
            const puente=window.IcqgramInternosPuente;
            const a=puente?.actual(),icq=g.get('ICQ'),sala=g.get('SALA');
            const w=document.querySelector('#icqc'),hist=document.querySelector('#icqHist');
            const fallo=detalle=>({estado,detalle});
            if(!w||w.style.display==='none'||!hist)return fallo('la ventana de conversación no está abierta');
            if(o.modo==='sinCanal'){
              if(!puente.privado()||icq.chatId===estado.antes||!document.querySelector('#privSinCanal'))return fallo('falta el aviso de conversación sin canal');
            }else{
              if(!a||a.tipo!=='hilo'||a.persona!==estado.persona)return fallo('conversación actual: '+JSON.stringify(a||null));
              if(o.modo==='pestana'){
                if(a.privado||!sala.hilos[estado.persona])return fallo('falta la pestaña privada de '+estado.persona);
                const st=document.querySelector('#icqSt');
                if(!st||!String(st.__icqOriginal||'').startsWith('Privado con '))return fallo('falta el estado de la conversación privada');
              }else{
                if(!a.privado||a.sesion===estado.antes)return fallo('no se ha abierto una conversación privada nueva');
                if(typeof sala.privFirma!=='string'||!sala.privFirma.startsWith(icq.chatId+'|'))return fallo('el historial de la conversación aún no se ha cargado');
                const aviso=document.querySelector('#salaPrivAviso'),titulo=document.querySelector('#icqcT');
                if(!aviso||!aviso.textContent.trim()||!titulo||!titulo.textContent.trim())return fallo('falta el aviso o el título privado');
              }
              if(!hist.children.length)return fallo('el historial aún está vacío');
            }
            if(o.entrega){
              const entregas=[...document.querySelectorAll('#icqHist .priv-entrega,#privEntregaResumen')].map(e=>e.textContent).join('').trim();
              if(!entregas)return fallo('faltan los estados de entrega y lectura');
            }
            if(o.lang&&document.documentElement.lang.slice(0,2)!==o.lang)return fallo('el idioma todavía no es '+o.lang);
            if(asyncIcq.pending()>0)return fallo('quedan lecturas del chat, decoraciones o traducciones pendientes');
            return {estado,listo:true,records:window.__gateIcqSnapshot(origin)};
          },opts,estado,intento,recuperado,current);
          if(r.estado)estado=r.estado;
          if(r.recuperado)recuperado=true;
          if(r.listo){records.push(...r.records);return;}
          if(r.detalle)detalle=r.detalle;
        }catch(e){detalle=String(e&&e.message||e).split(String.fromCharCode(10))[0];}
        await sleep(50);
      }
      const label=opts.cid||opts.persona||'sin canal';
      if(intento===1){
        console.error('ICQGram: '+current+': '+label+' no está lista ('+detalle+'). Único reintento.');
      }else{
        throw new Error(current+': no se pudo abrir o comprobar la conversación privada de '+label+' tras 2 intentos ('+detalle+').');
      }
    }
  };
  const snapSinCanal=async(lang)=>{
    const limite=Date.now()+8000;
    while(Date.now()<limite){
      const r=await page.evaluate(async(lang,origin)=>{
        await window.__gateAsync.turno();
        if(!document.querySelector('#privSinCanal')||document.documentElement.lang.slice(0,2)!==lang||window.__gateAsync.pending()>0)return null;
        return window.__gateIcqSnapshot(origin);
      },lang,current);
      if(r){records.push(...r);return;}
      await sleep(50);
    }
    throw new Error(current+': el aviso de conversación privada sin canal no está listo.');
  };
  const open=async(kind)=>{
    current=route+' ('+initial+') · ICQGram '+kind;
    await page.evaluate(async kind=>{
      const g=window.__bilingueGate;
      g.get('closeChat')();
      g.get('openIcq')(true);
      if(kind==='Sala común'){g.get('openSalaChat')('consejo');g.get('salaPestanaElegir')('');}
      else if(kind==='DeepAgents')g.get('openSalaChat')('deepagents');
      else if(kind==='1:1')g.get('salaPrivadaAbrir')('huang');
      else if(kind==='1:1 sin mensajes')g.get('salaPrivadaAbrir')('ive');
    },kind);
    await wait(kind=>{
      const a=window.IcqgramInternosPuente?.actual();
      if(!a)return false;
      if(kind==='1:1')return a.tipo==='hilo'&&a.persona==='huang';
      if(kind==='1:1 sin mensajes')return a.persona==='ive';
      return a.tipo==='sala'&&!a.persona;
    },'la conversación',kind);
    await wait(()=>!!document.querySelector('#icqTgBarra'),'la barra de adjuntos');
    await sleep(800);
    await snap();
  };
  const attach=async()=>{
    await wait(()=>!!document.querySelector('#icqTgBarra .icqtg-file'),'el selector de archivos');
    await page.evaluate(async()=>{
      const blob=await (await fetch('/windows95/icqgram-stickers/admirito.png')).blob();
      const input=document.querySelector('#icqTgBarra .icqtg-file'),dt=new DataTransfer();
      dt.items.add(new File([blob],'test.png',{type:'image/png'}));
      input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await wait(()=>!!document.querySelector('#icqTgPrevia'),'la vista previa del adjunto');
    await snap();
  };
  try {
    await page.call('Page.navigate',{url:BASE+route});
    await wait(()=>!!(window.__bilingueGate&&document.querySelector('#start')&&document.readyState!=='loading'),route);
    await sleep(1800);
    await page.evaluate(async()=>{
      const g=window.__bilingueGate;
      if(!window.ChatHiloClient)await new Promise((resolve,reject)=>{
        const s=document.createElement('script');s.src='/assets/chat-hilo-client.js';s.onload=resolve;s.onerror=()=>reject(new Error('No se cargó el cliente de ICQGram.'));document.head.appendChild(s);
      });
      const C=window.ChatHiloClient;
      if(!await C.comprobarSesion())throw new Error('No se inició la sesión simulada de ICQGram.');
      if(g.get('MODE')!=='interactive')g.get('takeOver')();
      g.get('ICQG').on=true;
      g.get('ICQG').yo='Carlos';
      window.__icqDialogs=[];
      const hook=win=>{
        for(const k of ['alert','confirm','prompt'])win[k]=function(t){window.__icqDialogs.push(String(t||''));return k==='prompt'?null:false;};
      };
      hook(window);
      g.get('openIcq')(true);
      g.get('renderContacts')();
    });
    current=route+' ('+initial+') · ICQGram contactos';
    await snap();
    for(const kind of ['Sala común','DeepAgents','1:1','1:1 sin mensajes']){
      await open(kind);
      for(const panel of ['emoji','gif','sticker']){
        await page.evaluate(panel=>document.querySelector('#icqTgBarra .icqtg-'+panel)?.click(),panel);
        await snap();
      }
      await page.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
      await page.evaluate(()=>document.querySelectorAll('#icqc .icqtg-panel').forEach(p=>p.remove()));
      if(kind==='1:1'){
        const aviso=await page.evaluate(()=>document.querySelector('#salaPrivAviso')?.textContent.trim()||'');
        if(!aviso.startsWith(initial==='en'?'Private conversation with ':'Conversación privada con '))throw new Error(current+': aviso de conversación privada ausente o sin traducir: '+aviso);
      }
      await attach();
      await page.evaluate(()=>{document.querySelector('#icqSend').click();});
      await sleep(650);await snap();
      await page.evaluate(()=>{document.querySelector('#icqTgPrevia .icqtg-quitar')?.click();const i=document.querySelector('#icqReal');if(i)i.value='';});
      covered.push(kind);
    }
    await open('DeepAgents');
    // Estados y avisos literales de las rutas que no se provocan con los chats simulados.
    await page.evaluate(async list=>{
      // Capturar también el estado inmediato que produce setStatus.
      const box=document.createElement('div');box.id='icqGateAvisos';box.hidden=true;
      document.querySelector('#icqc').appendChild(box);
      for(const t of list){
        window.IcqgramInternosPuente.estado(t);
        const direct=document.createElement('div');direct.textContent=document.querySelector('#icqSt').textContent;box.appendChild(direct);
        const n=document.createElement('div');n.textContent=t;box.appendChild(n);
      }
    },icqStaticTexts());
    current=route+' ('+initial+') · ICQGram avisos dinámicos';
    await snap();
    await page.evaluate(()=>{
      document.querySelector('#icqGateAvisos')?.remove();
      const g=window.__bilingueGate;
      g.get('msgBox')('ICQGram',g.get('CONSEJO')[8].name+' (Actuales) no tiene línea directa todavía.\nAún no existe su hilo en admira.live/chat/ive.','info');
    });
    await snap();
    await page.evaluate(()=>{
      for(const d of document.querySelectorAll('.win.dlg'))if(d.querySelector('.tb .t')?.textContent==='ICQGram')d.querySelector('.x.gap')?.click();
    });

    current=route+' ('+initial+') · ICQGram Live';
    await page.evaluate(()=>{
      const g=window.__bilingueGate;g.get('openIcq')(true);g.get('renderContacts')();
      const body=document.querySelector('#icqLiveBody');
      if(body.hidden)document.querySelector('#icqLiveToggle').click();
      document.querySelector('#icqLiveConnect').click();
    });
    await wait(()=>!!document.querySelector('#icqLiveView iframe')?.contentDocument?.querySelector('#items button.chat'),'Live');
    await snap();
    await page.evaluate(()=>{
      const w=document.querySelector('#icqLiveView iframe').contentWindow;
      w.confirm=t=>{window.__icqDialogs.push(String(t||''));return false;};
      w.alert=t=>{window.__icqDialogs.push(String(t||''));};
      w.document.querySelector('#items button.chat').click();
    });
    await wait(()=>{const d=document.querySelector('#icqLiveView iframe')?.contentDocument;return d&&!d.querySelector('#composer').hidden;},'el chat de Live');
    await snap();
    await page.evaluate(()=>{
      const d=document.querySelector('#icqLiveView iframe').contentDocument;
      [...d.querySelectorAll('#items article button')].find(b=>!b.className)?.click();
      d.querySelector('#draft').value='OK';
      d.querySelector('#submit').click();
    });
    await snap();
    await page.evaluate(()=>{
      const d=document.querySelector('#icqLiveView iframe').contentDocument;
      d.querySelector('#cancel').click();d.querySelector('#draft').value='';
      d.querySelector('#liveTgBarra .icqtg-sticker').click();
      d.querySelector('.icqtg-stickers button').click();
    });
    await wait(()=>!!document.querySelector('#icqLiveView iframe')?.contentDocument?.querySelector('.icqtg-previa'),'el adjunto de Live');
    await snap();
    await page.evaluate(()=>document.querySelector('#icqLiveView iframe').contentDocument.querySelector('#submit').click());
    await snap();
    covered.push('Live');

    // «escribiendo…» y reacciones de los consejeros, en cada conversación y tras cambiar de idioma.
    for(const kind of ['Sala común','DeepAgents','1:1']){
      await open(kind);
      await wait(()=>{const b=document.querySelector('#iq2Escribiendo');return b&&!b.hidden&&/\p{L}/u.test(b.textContent);},'el indicador «escribiendo…»');
      await wait(()=>document.querySelectorAll('#icqHist .iq2-reac').length>0,'las reacciones de los consejeros');
      current=route+' ('+initial+') · ICQGram '+kind+' · escribiendo y reacciones';
      await snap();
      const visto=await page.evaluate(()=>({t:document.querySelector('#iq2Escribiendo').textContent,dots:document.querySelectorAll('#iq2Escribiendo .iq2-esc-pts i').length,titles:[...document.querySelectorAll('#icqHist .iq2-reac')].map(b=>b.title)}));
      if(visto.dots!==3)throw new Error(current+': faltan los puntos animados del indicador.');
      if(visto.titles.some(t=>!t))throw new Error(current+': reacción sin tooltip de quién reaccionó.');
      const lang=initial;
      const okTxt=lang==='en'?/typing/.test(visto.t):/escribiendo/.test(visto.t);
      if(!okTxt)throw new Error(current+': indicador en el idioma equivocado: '+visto.t);
      covered.push('escribiendo '+kind);
    }
    {
      const other2=initial==='es'?'en':'es';
      await switchRun(page,other2);
      await page.evaluate(()=>{window.__bilingueGate.get('openIcq')(true);window.__bilingueGate.get('openSalaChat')('consejo');window.__bilingueGate.get('salaPestanaElegir')('');});
      await wait(()=>{const b=document.querySelector('#iq2Escribiendo');return b&&!b.hidden&&/\p{L}/u.test(b.textContent);},'el indicador «escribiendo…» tras cambiar de idioma');
      await sleep(800);
      current=route+' → Ejecutar '+(other2==='es'?'win95':'windows95')+' ('+other2+') · ICQGram Sala común · escribiendo y reacciones';
      await snap();
      const t=await page.evaluate(()=>document.querySelector('#iq2Escribiendo').textContent);
      if(!(other2==='en'?/typing/:/escribiendo/).test(t))throw new Error(current+': indicador no cambió de idioma: '+t);
      await switchRun(page,initial);
    }

    // Lista de contactos: «escribiendo…» junto a cada chat, y el contacto abre su conversación privada 1:1 (02-01-2027).
    {
      await page.evaluate(()=>{window.__bilingueGate.get('openIcq')(true);const g=document.querySelector('#clist .cgrp[data-grp="deepagents"]');if(g&&g.parentNode.classList.contains('col'))g.click();});
      await wait(()=>document.querySelectorAll('#clist .iq2-lista-esc').length>=4,'«escribiendo…» en la lista de contactos');
      await sleep(600);
      current=route+' ('+initial+') · ICQGram lista de contactos · escribiendo';
      await snap();
      const lista=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#clist .crow[data-id]')].filter(r=>r.querySelector('.iq2-lista-esc')).map(r=>[r.getAttribute('data-id'),{t:r.querySelector('.iq2-lista-esc').textContent,dots:r.querySelectorAll('.iq2-lista-esc .iq2-esc-pts i').length}])));
      for(const id of ['c-sala','c-sala-deep','c-wozniak','c-musk','c-ive','d-neo']){
        if(!lista[id])throw new Error(current+': falta «escribiendo…» en la fila '+id);
        if(lista[id].dots!==3)throw new Error(current+': faltan los puntos animados en la fila '+id);
        if(!(initial==='en'?/typing/:/escribiendo/).test(lista[id].t))throw new Error(current+': texto en el idioma equivocado en '+id+': '+lista[id].t);
      }
      covered.push('lista escribiendo');
      for(const id of ['c-jobs','c-lucas','c-musk','c-ive','d-neo','d-trinity']){
        current=route+' ('+initial+') · ICQGram conversación privada 1:1 · '+id;
        await snapPrivado({cid:id,modo:'dedicado',lang:initial});
        const v=await page.evaluate(()=>({t:document.querySelector('#icqcT').textContent,aviso:document.querySelector('#salaPrivAviso').textContent,estado:document.querySelector('#icqSt').textContent,tabs:(()=>{const b=document.querySelector('#salaTabs');return !!(b&&!b.hidden);})()}));
        if(v.tabs)throw new Error(current+': la conversación privada muestra las pestañas de la sala.');
        const en=initial==='en';
        if(!(en?/private/i:/privada/).test(v.t+v.aviso))throw new Error(current+': no se indica que es privada: '+v.t+' / '+v.aviso);
        if(en&&/privada|Conversación/.test(v.t+v.aviso+v.estado))throw new Error(current+': texto en español en inglés: '+v.t+' / '+v.aviso+' / '+v.estado);
      }
      for(const [id,nombre] of [['d-whiterabbit','WhiteRabbit'],['d-smith','Smith'],['d-merovingio','Merovingio'],['d-niobe','Niobe'],['d-cypher','Cypher']]){
        current=route+' ('+initial+') · ICQGram DeepAgent privado · '+id;
        await snapPrivado({cid:id,modo:'dedicado',entrega:true,lang:initial});
        const v=await page.evaluate(()=>({t:document.querySelector('#icqcT').textContent,a:window.IcqgramInternosPuente.actual(),estados:[...document.querySelectorAll('#icqHist .priv-entrega,#privEntregaResumen')].map(e=>e.textContent).join(' | ')}));
        if(!v.a||v.a.tipo!=='hilo'||v.a.persona!==id.slice(2)||!v.t.startsWith(nombre))throw new Error(current+': no abre su conversación privada: '+JSON.stringify(v));
        if(!v.estados)throw new Error(current+': faltan los estados de entrega y lectura.');
        if(!(initial==='en'?/Delivered|Read and replied/:/Entregado|Leído y respondido/).test(v.estados))throw new Error(current+': estado de entrega en el idioma equivocado: '+v.estados);
      }
      current=route+' ('+initial+') · ICQGram privado sin canal';
      await snapPrivado({modo:'sinCanal',lang:initial});
      for(const lang of [initial,initial==='es'?'en':'es',initial]){
        const actual=await page.evaluate(()=>document.documentElement.lang.slice(0,2));
        if(actual!==lang)await switchRun(page,lang);
        current=route+' ('+lang+') · ICQGram privado sin canal';
        await snapSinCanal(lang);
      const t=await page.evaluate(()=>document.querySelector('#privSinCanal')?.textContent||'');
        if(!(lang==='en'?/has no private channel available/:/no tiene ahora un canal privado disponible/).test(t))throw new Error(current+': aviso sin canal ausente o sin traducir: '+t);
      }
      covered.push('DeepAgents privados, estados y sin canal');
      covered.push('contactos 1:1 privados');
    }

    const other=initial==='es'?'en':'es';
    for(const lang of [other,initial]){
      await switchRun(page,lang);
      current=route+' → Ejecutar '+(lang==='es'?'win95':'windows95')+' ('+lang+') · ICQGram Live';
      await snap();

      current=route+' → Ejecutar '+(lang==='es'?'win95':'windows95')+' ('+lang+') · ICQGram 1:1';
      await snapPrivado({persona:'huang',modo:'pestana',lang});
      await page.evaluate(()=>document.querySelector('#icqTgBarra .icqtg-gif')?.click());
      await snap();
    }
    if(!covered.includes('Sala común')||!covered.includes('DeepAgents')||!covered.includes('1:1')||!covered.includes('Live'))throw new Error(route+': cobertura incompleta de ICQGram.');
    const extra=await page.evaluate(()=>window.IcqgramIdioma?window.IcqgramIdioma.pares():[]);
    pairs.push(...extra);
    return {route,records,windows:[],openWindows:[],items:[],pairs,errors:[],icq:covered};
  } finally { await page.close(); }
}

function icqStaticTexts() {
  const out=new Set();
  const unquote=s=>s.replace(/\\n/g,'\n').replace(/\\(['"\\])/g,'$1');
  const sources=[HTML,...['windows95/icqgram-adjuntos-internos.js','windows95/icqgram-telegram-ui.js','icqgram-live/adjuntos.js'].map(f=>{
    try{return fs.readFileSync(path.join(ROOT,f),'utf8');}catch(_){return '';}
  })];
  for(const src of sources){
    for(const m of src.matchAll(/\b(?:setStatus|estado|feedback)\(\s*(['"])((?:\\.|(?!\1)[^\\\n])*)\1\s*\)/g)){
      const t=unquote(m[2]);if(/\p{L}/u.test(t))out.add(t);
    }
  }
  return [...out];
}


function words(list) {
  return new RegExp('(?<![\\p{L}\\p{N}_])(?:'+list.split(/\s+/).filter(Boolean).join('|')+')(?![\\p{L}\\p{N}_])','iu');
}
const ES=words('el la los las de del para por con una unos unas este esta estos estas abrir cerrar buscar guardar enviar ventana ventanas escritorio pantalla pantallas archivo archivos sin se su sus al es que hay ya como más ver nuevo nueva nuevos nuevas ayer hoy todos todas cancion canciones lista modo equipo equipos reinicio volver cargando enviando esperando ninguno ninguna siguiente anterior reproducir ayuda ejecutar inicio apagado conectado conectada desconectado misiones documentos configuración cancelar aceptar mostrar ocultar eliminar borrar quitar agregar añadir seleccionar selecciona pulsa ahora cada todavía contenido contenidos mensaje mensajes usuario usuarios cambiar crear editar copiar pegar cortar restaurar maximizar minimizar salir desactivado activado desde hasta entre cuando pero también puedes esto aquí lunes martes miércoles jueves viernes sábado domingo enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre');
const ES_ACCENT=/[áéíóúñ¿¡]/i;
const EN=words('the this that these those with without from your you please is are was were and of for to not open close save search send cancel delete remove settings loading waiting show hide back next previous retry play pause stop new file files folder folders window windows screen desktop download upload today yesterday help run start my all none unknown connected disconnected click choose select selected enable enabled disabled edit copy paste cut view go home inbox outbox refresh reload reset restore maximize minimize fullscreen mute unmute playlist details items more less create add failed unavailable available ready done could cannot will have has been when where what which how there here into only before after each every other now then by off out');

const ES_ICQ=words('sala común privada privado privadas privados adjunto adjuntos adjunta adjuntas consejero consejeros consejera recibir recibido respondido entregado entregada enviado enviada enviando subiendo subir listo lista fija fijado pestaña pestañas quitar quita leyendas leyenda actuales datos línea linea todavía leer leídos noleídos abiertos distintos usados usado queda gracias volver detrás aviso avisos escritura escribe puede pudo pueden puedes inicia sesión sesiones cuenta cuentas conectando conexión desconectar actualiza actualizando comprobar comprobando espera esperando elegir elige todos todas ninguno ningunos algunos algún alguna según sólo así demasiado anterior siguientes ninguna ningún fichero ficheros imagen imágenes voz grabar grabando nota notas enlace enlaces pedidos pedido equipos equipo móvil teléfono contraseña código inicio cerrada cerrar cerrado cerrando habla hablar autores autor destinatario destino envía envíes envie haz prueba reintenta reintentar borrado borrar seleccionado muestra ver aquí ahí allí también nunca siempre cada otro otra otros otras sus mis tu tus nuestro nuestra nos les del pero ni desconocido desconocida reintentando reabrir mostrando adjuntar adjuntado guardado guardada guardados copiado copiar descargar descarga descargando respuesta respuestas conversación conversaciones texto avanza reenviado reenviar editado editar eliminado eliminando reaccionar reacción visto vistas última último últimas últimos respondió grabación micrófono cancelado cancelada falló fallo correctamente nuevos nuevo nueva nuevas borrador tamaño máximo máxima mínimo disponible disponibles');

function escapeRe(s){return s.replace(/[.*+?^$|()[\]\\{}]/g,'\\$&').replace(/\$/g,'\\$');}
const exact=new Set(), patterns=[], phrases=[];
for(const [category,entries] of Object.entries(allow)){
  if(category.startsWith('_'))continue;
  for(const raw of entries){
    const e=typeof raw==='string'?{text:raw}:raw;
    if(e.regex)patterns.push({...e,category,re:new RegExp(e.regex,'u')});
    else if(e.phrase)phrases.push({...e,category});
    else if(e.where)patterns.push({...e,category,re:new RegExp('^'+escapeRe(e.text)+'$','u')});
  else exact.add(e.text+'|'+(e.lang||'*'));
  }
}
phrases.sort((a,b)=>b.phrase.length-a.phrase.length);
const phraseRes=phrases.map(e=>({...e,re:new RegExp('(?<![\\p{L}\\p{N}_])'+escapeRe(e.phrase)+'(?![\\p{L}\\p{N}_])','gu')}));

function languageOf(origin){
  const m=[...origin.matchAll(/\((es|en)\)/g)];
  return m.length?m[m.length-1][1]:'es';
}
function buildPairs(results){
  const esToEn=new Map(),enToEs=new Map();
  for(const r of results)for(const [a,b] of r.pairs){
    const es=a.replace(/\s+/g,' ').trim(),en=b.replace(/\s+/g,' ').trim();
    if(!es||!en||es===en)continue;
    esToEn.set(es,en);enToEs.set(en,es);
  }
  return {esToEn,enToEs};
}
function classify(rec,dicts){
  const lang=languageOf(rec.origin),t=rec.t;
  if(exact.has(t+'|*')||exact.has(t+'|'+lang))return {allowed:true};
  for(const p of patterns){
    if(p.lang&&p.lang!==lang)continue;
    if(p.where&&!new RegExp(p.where,'u').test(rec.where))continue;
    if(p.re.test(t))return {allowed:true};
  }
  let s=t.replace(/https?:\/\/\S+/g,' ').replace(/(?<!\S)#[\p{L}\p{N}_-]+/gu,' ').replace(/(^|\s)\/api\/[^\s]+/g," ");
  const dictHit=lang==='en'
    ? dicts.esToEn.has(t)&&!dicts.enToEs.has(t)
    : dicts.enToEs.has(t)&&!dicts.esToEn.has(t);
  for(const p of phraseRes){if((!p.lang||p.lang===lang)&&(!p.where||new RegExp(p.where,'u').test(rec.where)))s=s.replace(p.re,' ');}
  s=s.replace(/\s+/g,' ').trim();
  if(!s||!/\p{L}/u.test(s))return {allowed:true};
  const detected=lang==='en'?(ES_ACCENT.test(s)||ES.test(s)||(rec.origin.includes(' · ICQGram')&&ES_ICQ.test(s))):EN.test(s);
  if(dictHit||detected)return {fail:true,lang,reason:dictHit?'diccionario':'idioma'};
  return {};
}

async function main(){
  try{
    await launch();
    const results=await Promise.all([runRoute('/win95/','es'),runRoute('/windows95/','en'),runIcq('/win95/','es'),runIcq('/windows95/','en')]);
    const icq=results.filter(r=>r.icq);

    for(const r of results.filter(r=>!r.icq)){
      const help=r.records.filter(e=>e.where.startsWith('iframe /help/')&&e.where!=='iframe /help/ html @document.title');
      const contents=help.filter(e=>/#comandos|#consejeros/.test(e.where));
      if(contents.length<50)throw new Error(r.route+': no se pudo leer la ayuda integrada /help/; cobertura incompleta.');
    }
    const dicts=buildPairs(results);
    const failures=new Map();let checked=0;const unique=new Set();
    for(const r of results)for(const rec of r.records){
      checked++;
      const lang=languageOf(rec.origin);
      unique.add(lang+'|'+rec.t);
      let c=classify(rec,dicts);
      if(c.fail&&rec.typingPrefix){
        const full=classify({...rec,t:rec.typingPrefix},dicts);
        if(!full.fail)c={};
      }
      if(c.fail&&rec.replacedBy!==undefined){
        // Texto inicial que la traducción sustituyó antes de terminar la fase.
        const next=classify({...rec,t:rec.replacedBy},dicts);
        if(!next.fail&&rec.replacedBy!==rec.t)c={};
      }
      if(c.fail){
        const k=lang+'|'+rec.t;
        if(!failures.has(k))failures.set(k,{lang,t:rec.t,reason:c.reason,locations:[]});
        const f=failures.get(k);
        const l=rec.origin+' → '+rec.where;
        if(!f.locations.includes(l))f.locations.push(l);
      }
    }
    const windows=new Set(results.flatMap(r=>r.openWindows));
    const seconds=((Date.now()-START)/1000).toFixed(1);
    const summary={seconds:Number(seconds),windows:windows.size,applications:results[0].items.length,uniqueStrings:unique.size,checked,icq:results.filter(r=>r.icq).map(r=>({route:r.route,covered:r.icq,records:r.records.length}))};
    if(arg('--report'))fs.writeFileSync(arg('--report'),JSON.stringify({summary,failures:[...failures.values()],results:results.map(({pairs,...r})=>r),pairs:results[0].pairs},null,1));
    console.log('Win95 ES/EN: '+windows.size+' ventanas, '+results[0].items.length+' aperturas por ruta, '+unique.size+' textos únicos por idioma, '+checked+' comprobaciones, '+seconds+' s.');
    if(failures.size){
      console.error('✗ Despliegue bloqueado: '+failures.size+' textos sin traducir en Win95.');
      for(const f of failures.values()){
        console.error('  ['+f.lang.toUpperCase()+'] '+JSON.stringify(f.t)+' — '+f.locations.slice(0,3).join(' ; ')+(f.locations.length>3?' (+'+(f.locations.length-3)+' ubicaciones)':''));
      }
      console.error('Traduce los textos en win95-idioma-escritorio.js o win95-idioma-ampliado.js. Solo los nombres propios, títulos de contenido, hashtags y comandos literales van en tools/win95-bilingue-allowlist.json. Emergencias: ./deploy.sh --skip-bilingual-check.');
      return 1;
    }
    if(!windows.size||!checked)throw new Error('La comprobación no encontró ventanas o textos.');
    console.log('✓ ICQGram comprobado en español, inglés y tras cambiar de idioma: Sala común, DeepAgents, 1:1 y Live.');
    console.log('✓ Win95 está completo en español y en inglés.');
    return 0;
  }catch(e){
    console.error('✗ Despliegue bloqueado: falló la comprobación bilingüe: '+e.message);
    return 1;
  }finally{clearTimeout(watchdog);cleanup();}
}
process.exitCode=await main();
