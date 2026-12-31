import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawn } from "node:child_process";
import { CSS_PREVIO } from "./win95-xpaceos-previo.mjs";
import { pintarIconosAudio } from "./win95-xpaceos-audio-vertical.mjs";

const html = fs.readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
const css = html.split("\n").filter(l => l.startsWith("#xpw") || l.startsWith("#xpw ")).join("\n");

test("XpaceOS: el plano no crea iconos de audio y la lista conserva el suyo", () => {
  const el = () => {
    const n = { children: [], style: {}, dataset: {}, textContent: "" };
    n.setAttribute = () => {};
    n.appendChild = (c) => { c.parent = n; n.children.push(c); };
    n.remove = () => { if (n.parent) n.parent.children = n.parent.children.filter(x => x !== n); };
    n.querySelector = (s) => s === ":scope > .xo-audio" ? n.children.find(c => c.className === "xo-audio") || null : null;
    n.querySelectorAll = (s) => s === ".xo-audio" ? n.children.filter(c => c.className === "xo-audio") : [];
    return n;
  };
  const mapa = el(); mapa.dataset.el = "planeta-admiranext01"; mapa.classList = { contains: c => c === "xo-el" };
  const viejo = el(); mapa.appendChild(viejo); viejo.className = "xo-audio";
  const fila = el(); fila.dataset.el = mapa.dataset.el; fila.classList = { contains: c => c === "xo-fila" };
  const celda = el(); fila.cells = [el(), celda];
  const antes = globalThis.document;
  globalThis.document = { createElement: () => el() };
  try {
    pintarIconosAudio({ querySelectorAll: () => [mapa, fila] });
    assert.equal(mapa.children.length, 0);
    assert.equal(celda.children.length, 1);
    assert.equal(celda.children[0].className, "xo-audio");
  } finally {
    if (antes === undefined) delete globalThis.document; else globalThis.document = antes;
  }
  assert.match(css, /#xpw \.xo-area \.xo-audio\{display:none!important\}/);
});

const chrome = ["/usr/bin/google-chrome","/usr/bin/chromium","/usr/bin/chromium-browser"].find(p => fs.existsSync(p));
test("XpaceOS: el previo cubre todo el monitor aunque exista el CSS de las miniaturas", { skip: !chrome }, async () => {
  const port = 9400 + Math.floor(Math.random() * 400);
  const dir = fs.mkdtempSync("/tmp/xo-previo-");
  const ch = spawn(chrome, ["--headless=new","--no-sandbox","--disable-gpu","--remote-debugging-port="+port,"--user-data-dir="+dir,"about:blank"], { stdio:"ignore" });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    let targets;
    for (let i=0;i<60;i++) { try { targets=await (await fetch("http://127.0.0.1:"+port+"/json")).json(); break; } catch { await sleep(100); } }
    const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl);
    await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
    let id=0; const pending=new Map();
    ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
    const send=(method,params={})=>new Promise(r=>{const n=++id;pending.set(n,r);ws.send(JSON.stringify({id:n,method,params}));});
    const svg="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="red"/></svg>');
    for (const orden of [[css,CSS_PREVIO],[CSS_PREVIO,css]]) {
      const expr = "(async()=>{document.body.innerHTML="+JSON.stringify(
        '<div id="xpw"><div class="xo-area xo-con-plantilla"><div class="xo-el xo-planeta" style="position:relative;width:420px;height:120px"><span class="xo-previo"><img src=\''+svg+'\'></span></div></div><span id="grupo" class="xo-previo"></span></div>'
      )+";document.querySelectorAll('style').forEach(s=>s.remove());const st=document.createElement('style');st.textContent="+JSON.stringify(orden.join("\n"))+";document.head.append(st);await document.images[0].decode();const el=document.querySelector('.xo-el'),p=el.querySelector('.xo-previo'),im=p.querySelector('img');return {el:[el.clientWidth,el.clientHeight],p:[p.clientWidth,p.clientHeight],im:[im.clientWidth,im.clientHeight],fit:getComputedStyle(im).objectFit,grupo:document.getElementById('grupo').clientWidth};})()";
      const r=await send("Runtime.evaluate",{expression:expr,awaitPromise:true,returnByValue:true});
      const v=r.result?.result?.value;
      assert.ok(v,JSON.stringify(r));
      assert.deepEqual(v.p,v.el);
      assert.deepEqual(v.im,v.el);
      assert.equal(v.fit,"fill");
      assert.equal(v.grupo,112);
    }
    ws.close();
  } finally {
    ch.kill();
  }
});
