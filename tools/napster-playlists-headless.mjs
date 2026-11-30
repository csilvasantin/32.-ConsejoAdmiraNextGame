/**
 * Prueba headless de playlists de Napster (t466u).
 * Sirve el árbol local, sustituye auth-gate, simula /api/win95/napster (admira.studio)
 * y comprueba: crear playlist, añadir por tag y los contadores.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = process.argv[2] || "/tmp/win95-napster-shots";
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
  if (i === 49) throw new Error("Win95 no arrancó (sigue el arranque o falta el icono)");
}

await ev(`(function(){
  var hint=document.getElementById('hint'); if(hint) hint.style.display='none';
  var closeIcqBtn=document.querySelector('[data-close="icq"]');
  if(closeIcqBtn) closeIcqBtn.click();
  var closeChatBtn=document.querySelector('[data-close="icqc"]');
  if(closeChatBtn) closeChatBtn.click();
  return true;
})()`, false);
await sleep(200);

await ev(`(function(){
  var ic=document.getElementById('ic-p2p');
  if(!ic) throw new Error('sin icono Napster');
  ic.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true,view:window}));
  return true;
})()`, false);
await sleep(400);
await ev(`(function(){
  var tab=document.querySelector('#nap .tab[data-tab="home"]');
  if(tab) tab.click();
  return document.getElementById('nap').style.display;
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
      return {x:Math.max(0,r.left), y:Math.max(0,r.top), width:Math.max(1,r.width), height:Math.max(1,r.height), scale:1};
    })()`, false);
  }
  const params = { format: "png", fromSurface: true, captureBeyondViewport: true };
  if (clip && clip.width) params.clip = { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 };
  const r = await send("Page.captureScreenshot", params);
  const dest = path.join(OUT, name);
  fs.writeFileSync(dest, Buffer.from(r.data, "base64"));
  console.log("shot", dest, clip || "full");
}

function assert(cond, msg) { if (!cond) throw new Error(msg); }

const before = await ev(`(function(){
  return {
    st: document.querySelector('#napSt') && document.querySelector('#napSt').innerText,
    s1: document.querySelector('#napS1') && document.querySelector('#napS1').textContent,
    plusNew: !!document.querySelector('#napPlNew'),
    plusTag: !!document.querySelector('#napPlAddTag'),
    options: [].map.call(document.querySelectorAll('#napPlSel option'), function(o){ return {v:o.value,t:o.textContent}; }),
    rows: document.querySelector('#napHome') && document.querySelector('#napHome').innerText,
    conn: /Conectado/.test((document.querySelector('#napSt')||{}).innerText||''),
    playlists: (document.querySelectorAll('#napPlSel option')||[]).length
  };
})()`, false);
console.log("before", JSON.stringify(before, null, 2));
assert(before.plusNew && before.plusTag, "faltan los botones +");
assert(before.options.some((o) => o.v === "win95"), "falta la playlist Win95");
assert(/playlist/.test(before.st || ""), "el encabezado no trae playlists: " + before.st);
assert(/126 canciones/.test(before.st || "") && /165 v[ií]deos/.test(before.st || ""), "contadores de catálogo: " + before.st);
assert(/4 playlists/.test(before.st || ""), "debería haber 4 playlists oficiales al empezar: " + before.st);

await shot("napster-inicio.png", "#nap");
await shot("napster-inicio-escritorio.png", "#desk");

await ev(`document.querySelector('#napPlNew').click()`, false);
await sleep(200);
const dlg1 = await ev(`!!document.querySelector('.nap-dlg input')`, false);
assert(dlg1, "no se abrió el diálogo de nueva playlist");
await shot("napster-nueva-playlist.png", "#desk");
await ev(`(function(){
  var inp=document.querySelector('.nap-dlg input');
  inp.value='Clásicos 80';
  inp.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('.nap-dlg [data-ok]').click();
  return inp.value;
})()`, false);
await sleep(300);

const afterCreate = await ev(`(function(){
  return {
    selected: document.querySelector('#napPlSel').value,
    label: document.querySelector('#napPlSel option:checked').textContent,
    options: [].map.call(document.querySelectorAll('#napPlSel option'), function(o){ return o.textContent; }),
    st: document.querySelector('#napSt').innerText,
    s1: document.querySelector('#napS1').textContent,
    home: document.querySelector('#napHome').innerText,
    store: localStorage.getItem('admira-win95-playlists')
  };
})()`, false);
console.log("afterCreate", JSON.stringify(afterCreate, null, 2));
assert(afterCreate.selected === "clasicos-80", "no seleccionó la nueva playlist: " + afterCreate.selected);
assert(afterCreate.label === "Clásicos 80", "nombre visible: " + afterCreate.label);
assert(/5 playlists/.test(afterCreate.st), "contador de playlists no actualizó: " + afterCreate.st);
const stored = JSON.parse(afterCreate.store || "null");
assert(stored && stored.custom && stored.custom.some((c) => c.id === "clasicos-80"), "no se guardó en localStorage");
await shot("napster-playlist-creada.png", "#nap");

await ev(`document.querySelector('#napPlAddTag').click()`, false);
await sleep(200);
assert(await ev(`!!document.querySelector('#nap-tag-in')`, false), "no se abrió el diálogo de tag");
await ev(`(function(){
  var inp=document.querySelector('#nap-tag-in');
  inp.value='80';
  inp.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('.nap-dlg [data-search]').click();
  return true;
})()`, false);
for (let i = 0; i < 20; i++) {
  const n = await ev(`document.querySelectorAll('#nap-tag-list [data-i]').length`, false);
  if (n >= 2) break;
  await sleep(200);
  if (i === 19) {
    const msg = await ev(`document.querySelector('#nap-tag-msg') && document.querySelector('#nap-tag-msg').textContent`, false);
    throw new Error("no llegaron coincidencias por tag: " + msg);
  }
}
const tagDlg = await ev(`(function(){
  return {
    msg: document.querySelector('#nap-tag-msg').textContent,
    items: [].map.call(document.querySelectorAll('#nap-tag-list [data-i]'), function(el){ return el.textContent; }),
    href: location.href
  };
})()`, false);
console.log("tagDlg", JSON.stringify(tagDlg, null, 2));
assert(!/portaventura/i.test(tagDlg.href), "la página de prueba no debe ir a PortAventura");
assert(tagDlg.items.length >= 2, "faltan coincidencias");
await shot("napster-anadir-tag.png", "#desk");
await ev(`document.querySelector('.nap-dlg [data-all]').click()`, false);
await sleep(300);

const afterAdd = await ev(`(function(){
  return {
    home: document.querySelector('#napHome').innerText,
    rows: document.querySelectorAll('#napHome .lvr').length,
    st: document.querySelector('#napSt').innerText,
    s1: document.querySelector('#napS1').textContent,
    selected: document.querySelector('#napPlSel').value,
    store: localStorage.getItem('admira-win95-playlists')
  };
})()`, false);
console.log("afterAdd", JSON.stringify(afterAdd, null, 2));
assert(afterAdd.rows === 2, "deberían haberse añadido 2 piezas: " + afterAdd.home);
assert(/Blue Monday/.test(afterAdd.home) && /Take On Me/.test(afterAdd.home), "no se ven las piezas añadidas: " + afterAdd.home);

await ev(`(function(){
  var sel=document.querySelector('#napPlSel');
  sel.value='win95';
  sel.dispatchEvent(new Event('change',{bubbles:true}));
  return sel.value;
})()`, false);
await sleep(300);
const win95Home = await ev(`document.querySelector('#napHome').innerText`, false);
console.log("win95Home", win95Home);
assert(/Freestyler/.test(win95Home) && /FISTRAILA/.test(win95Home), "Win95 oficial rota: " + win95Home);
await ev(`(function(){
  var sel=document.querySelector('#napPlSel');
  sel.value='clasicos-80';
  sel.dispatchEvent(new Event('change',{bubbles:true}));
  return sel.value;
})()`, false);
await sleep(200);
assert(/5 playlists/.test(afterAdd.st) && /126 canciones/.test(afterAdd.st) && /165 v[ií]deos/.test(afterAdd.st), "contadores finales: " + afterAdd.st);
assert(/5 playlists/.test(afterAdd.s1), "barra de estado: " + afterAdd.s1);
await shot("napster-despues.png", "#nap");
await shot("napster-despues-escritorio.png", "#desk");
await shot("napster-despues-cabecera.png", "#nap .hdr");

console.log("OK playlists en", OUT);
ws.close();
chrome.kill("SIGTERM");
server.close();
await sleep(300);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
