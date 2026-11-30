/**
 * Prueba headless de los botones ▶ y ■ de Napster (t469u).
 * Sirve el árbol local, sustituye auth-gate, simula /api/win95/napster (admira.studio)
 * y comprueba: enviar la playlist al Admira Media Player, reproducirla en Napster y el tooltip a los 5 s.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = process.argv[2] || "/tmp/win95-napster-botones";
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".txt": "text/plain; charset=utf-8",
};

const AUTH_STUB = `document.documentElement.classList.remove("gate-locked");
window.admiraGateUser = function(){ return { email: "prueba@admira.live", agent:false, readOnly:false }; };
window.admiraGateCsrf = function(){ return "test"; };
window.admiraGateCredential = function(){ return ""; };
window.admiraGateLogout = function(){ return Promise.resolve(); };
`;

const EMISION = {
  ok: true,
  tags: [
    { tag: "win95", piezas: [
      { id: "bf", titulo: "Bomfunk MC's - Freestyler", tipo: "video", url: "https://stock.admira.store/stock/bf/asset.mp4", duracion: 180 },
      { id: "ft", titulo: "FISTRAILA (Video completo en Instagram/FB/X)", tipo: "video", url: "https://stock.admira.store/stock/ft/asset.mp4", duracion: 240 },
    ]},
    { tag: "genero95", piezas: [] },
    { tag: "WindowsMediaPlayer", piezas: [] },
    { tag: "AdmiraMediaPlayer", piezas: [] },
  ],
};

const CATALOGO = {
  ok: true,
  total: 291,
  canciones: 126,
  videos: 165,
  fuente: "stock.admira.store",
  at: new Date().toISOString(),
  results: [],
};

const TAG80 = {
  ok: true,
  total: 291,
  canciones: 126,
  videos: 165,
  fuente: "stock.admira.store",
  at: new Date().toISOString(),
  results: [
    { id: "n1", titulo: "Blue Monday", artista: "New Order", tipo: "audio", hashtags: ["80", "musica"], url: "https://stock.admira.store/stock/n1/asset.mp3", duracion: 200 },
    { id: "n2", titulo: "Take On Me", artista: "A-ha", tipo: "video", hashtags: ["80", "videoclip"], url: "https://stock.admira.store/stock/n2/asset.mp4", duracion: 225 },
  ],
};

function json(res, data, status = 200) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://127.0.0.1");
  const p = u.pathname;
  if (p === "/auth-gate.js") {
    res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
    res.end(AUTH_STUB);
    return;
  }
  if (p === "/api/win95/napster") {
    const q = (u.searchParams.get("q") || "").replace(/^#/, "");
    if (q) return json(res, { ...TAG80, results: q.toLowerCase() === "80" || q.toLowerCase() === "80s" ? TAG80.results : [] });
    return json(res, CATALOGO);
  }
  if (p === "/api/win95/emision") return json(res, EMISION);
  if (p === "/puerta/estado") return json(res, { ok: true, tipo: "kiosco" });
  if (p.startsWith("/api/") || p.startsWith("/puerta/")) return json(res, { ok: true });
  let rel = decodeURIComponent(p);
  if (rel === "/" || rel === "/windows95" || rel === "/windows95/") rel = "/windows95/index.html";
  const file = path.join(ROOT, rel.replace(/^\/+/, ""));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end("not found " + rel); return; }
    res.writeHead(200, { "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
    res.end(buf);
  });
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const PORT = server.address().port;
const PAGE = `http://127.0.0.1:${PORT}/windows95/?demo=0`;
const debugPort = 9222 + Math.floor(Math.random() * 1000);
const profile = fs.mkdtempSync("/tmp/napster-chrome-");
const chrome = spawn(CHROME, [
  "--headless=new",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${profile}`,
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-extensions",
  "--window-size=1280,900",
  "--force-device-scale-factor=1",
  PAGE,
], { stdio: ["ignore", "pipe", "pipe"] });

let chromeErr = "";
chrome.stderr.on("data", (d) => { chromeErr += d.toString(); });

async function waitDebug() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      if (r.ok) return await r.json();
    } catch {}
    await sleep(200);
  }
  throw new Error("Chrome debug port no arranca: " + chromeErr.slice(-800));
}

const targets = await waitDebug();
let target = targets.find((t) => t.type === "page" && /windows95/.test(t.url || "")) || targets.find((t) => t.type === "page");
if (!target) throw new Error("sin pestaña: " + JSON.stringify(targets));
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.addEventListener("open", resolve); ws.addEventListener("error", reject); });

let msgId = 0;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const data = JSON.parse(ev.data.toString());
  if (data.id && pending.has(data.id)) {
    const { resolve, reject } = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) reject(new Error(data.error.message || JSON.stringify(data.error)));
    else resolve(data.result);
  }
});
function send(method, params = {}) {
  const id = ++msgId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error("timeout " + method)); } }, 20000);
  });
}

await send("Page.enable");
await send("Runtime.enable");

async function ev(expr, awaitPromise = true) {
  const r = await send("Runtime.evaluate", {
    expression: expr,
    awaitPromise,
    returnByValue: true,
    userGesture: true,
  });
  if (r.exceptionDetails) {
    const t = r.exceptionDetails.exception && (r.exceptionDetails.exception.description || r.exceptionDetails.exception.value);
    throw new Error("eval: " + (t || JSON.stringify(r.exceptionDetails)));
  }
  return r.result && r.result.value;
}


for (let i = 0; i < 50; i++) {
  const ready = await ev(`!document.documentElement.classList.contains('booting') && !!document.getElementById('ic-p2p') && !!document.getElementById('nap')`, false);
  if (ready) break;
  await sleep(200);
  if (i === 49) throw new Error("Win95 no arrancó");
}

await ev(`(function(){
  var hint=document.getElementById('hint'); if(hint) hint.style.display='none';
  var closeIcqBtn=document.querySelector('[data-close="icq"]'); if(closeIcqBtn) closeIcqBtn.click();
  var closeChatBtn=document.querySelector('[data-close="icqc"]'); if(closeChatBtn) closeChatBtn.click();
  return true;
})()`, false);
await sleep(200);

await ev(`(function(){
  var ic=document.getElementById('ic-p2p');
  ic.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true,view:window}));
  return true;
})()`, false);
await sleep(400);
await ev(`(function(){
  var tab=document.querySelector('#nap .tab[data-tab="home"]');
  if(tab) tab.click();
  return true;
})()`, false);
await sleep(800);
for (let i = 0; i < 20; i++) {
  const conn = await ev(`(document.querySelector('#napSt')||{}).innerText||''`, false);
  if (/Conectado/.test(conn) && /playlist/.test(conn)) break;
  await sleep(250);
}

async function shot(name, selector) {
  let clip = null;
  if (selector) {
    clip = await ev(`(function(){
      var el=document.querySelector(${JSON.stringify(selector)});
      if(!el) return null;
      var r=el.getBoundingClientRect();
      var tip=document.getElementById('nap-tip');
      if(tip){
        var t=tip.getBoundingClientRect();
        var left=Math.min(r.left,t.left), top=Math.min(r.top,t.top);
        var right=Math.max(r.right,t.right), bottom=Math.max(r.bottom,t.bottom);
        return {x:Math.max(0,left-8), y:Math.max(0,top-8), width:Math.max(1,right-left+16), height:Math.max(1,bottom-top+16), scale:1};
      }
      return {x:Math.max(0,r.left), y:Math.max(0,r.top), width:Math.max(1,r.width), height:Math.max(1,r.height), scale:1};
    })()`, false);
  }
  const params = { format: "png", fromSurface: true, captureBeyondViewport: true };
  if (clip && clip.width) params.clip = { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 };
  const r = await send("Page.captureScreenshot", params);
  const dest = path.join(OUT, name);
  fs.writeFileSync(dest, Buffer.from(r.data, "base64"));
  console.log("shot", dest);
}

function assert(cond, msg) { if (!cond) throw new Error(msg); }

const before = await ev(`(function(){
  var play=document.querySelector('#napAudPlay'), stop=document.querySelector('#napAudStop');
  return {
    play: play && play.textContent.trim(),
    stop: stop && stop.textContent.trim(),
    playAria: play && play.getAttribute('aria-label'),
    stopAria: stop && stop.getAttribute('aria-label'),
    playTitle: play && play.getAttribute('title'),
    stopTitle: stop && stop.getAttribute('title'),
    plus: !!document.querySelector('#napPlAddTag'),
    rows: document.querySelectorAll('#napHome .lvr').length
  };
})()`, false);
console.log("before", JSON.stringify(before, null, 2));
assert(before.play === "▶" && before.stop === "■", "iconos cambiados: " + before.play + " " + before.stop);
assert(before.playAria === "Enviar la playlist al Admira Media Player", "aria play: " + before.playAria);
assert(before.stopAria === "Reproducir la playlist en Napster", "aria stop: " + before.stopAria);
assert(!before.playTitle && !before.stopTitle, "no deben llevar title nativo");
assert(before.rows >= 1, "la playlist Win95 debería tener piezas");
await shot("napster-botones-inicio.png", "#nap");

async function hover(selector) {
  const box = await ev(`(function(){
    var el=document.querySelector(${JSON.stringify(selector)});
    var r=el.getBoundingClientRect();
    return {x:r.left+r.width/2, y:r.top+r.height/2};
  })()`, false);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x, y: box.y });
  return box;
}

await hover("#napAudPlay");
await sleep(5200);
const tip1 = await ev(`(function(){
  var t=document.getElementById('nap-tip');
  return t ? {text:t.textContent, visible:t.style.display!=='none' && t.offsetWidth>0} : null;
})()`, false);
console.log("tip play", tip1);
assert(tip1 && tip1.visible && tip1.text === "Enviar la playlist al Admira Media Player", "tooltip ▶: " + JSON.stringify(tip1));
await shot("napster-botones-tooltip-mp.png", "#desk");

const boxPlay = await ev(`(function(){
  var el=document.querySelector('#napAudPlay');
  var r=el.getBoundingClientRect();
  return {x:r.left+r.width/2, y:r.top+r.height/2};
})()`, false);
await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: boxPlay.x + 24, y: boxPlay.y + 8 });
await sleep(150);
const tipGone = await ev(`!document.getElementById('nap-tip')`, false);
assert(tipGone, "el tooltip no desapareció al mover el ratón");

await ev(`(function(){ var t=document.getElementById('hint'); if(t) t.style.display='none'; return true; })()`, false);
await hover("#napAudStop");
await sleep(5200);
const tip2 = await ev(`(function(){
  var t=document.getElementById('nap-tip');
  return t ? {text:t.textContent, visible:t.offsetWidth>0} : null;
})()`, false);
console.log("tip stop", tip2);
assert(tip2 && tip2.visible && tip2.text === "Reproducir la playlist en Napster", "tooltip ■: " + JSON.stringify(tip2));
await shot("napster-botones-tooltip-nap.png", "#desk");
await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 20, y: 20 });
await sleep(150);

await ev(`document.querySelector('#napAudPlay').click()`, false);
await sleep(800);
for (let i = 0; i < 20; i++) {
  const open = await ev(`document.getElementById('mpw') && document.getElementById('mpw').style.display==='block'`, false);
  if (open) break;
  await sleep(200);
}
const mp = await ev(`(function(){
  var w=document.getElementById('mpw');
  return {
    open: !!(w && w.style.display==='block'),
    title: (document.getElementById('mpTitle')||{}).textContent || (document.querySelector('#mpw .t')||{}).textContent || '',
    status: (document.getElementById('mpStatus')||{}).textContent || '',
    pos: (document.getElementById('mpPos')||{}).textContent || '',
    list: (document.getElementById('mpList')||{}).innerText || ''
  };
})()`, false);
console.log("media player", JSON.stringify(mp, null, 2));
assert(mp.open, "el Admira Media Player no se abrió");
await shot("napster-botones-media-player.png", "#desk");

await ev(`(function(){
  var x=document.querySelector('[data-close="mpw"]');
  if(x) x.click();
  return true;
})()`, false);
await sleep(200);

const nap = await ev(`(function(){
  var a=document.getElementById('napAudio');
  if(a && !a._holdError){
    a._holdError=true;
    a.addEventListener('error', function(e){ e.stopImmediatePropagation(); }, true);
    a.addEventListener('ended', function(e){ e.stopImmediatePropagation(); }, true);
  }
  document.querySelector('#napAudStop').click();
  return {
    title: (document.getElementById('napAudTitle')||{}).textContent,
    src: (a && (a.getAttribute('src') || a.src)) || '',
    play: (document.getElementById('napAudPlay')||{}).textContent,
    stop: (document.getElementById('napAudStop')||{}).textContent
  };
})()`, false);
console.log("napster play", JSON.stringify(nap, null, 2));
assert(/1\/2/.test(nap.title) && /Freestyler|FISTRAILA/.test(nap.title), "el reproductor de Napster no cargó la playlist: " + nap.title);
assert(nap.play.trim() === "▶" && nap.stop.trim() === "■", "los iconos deben seguir siendo ▶ y ■: " + nap.play + " " + nap.stop);
await shot("napster-botones-napster-play.png", "#nap");

console.log("OK botones en", OUT);
ws.close();
chrome.kill("SIGTERM");
server.close();
await sleep(300);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
