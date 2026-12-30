import test from "node:test";
import assert from "node:assert/strict";
import * as EM from "./win95-xpaceos-emision-lib.mjs";
import { onRequestGet, onRequestPost, _olvidarEmision } from "./functions/api/win95/xpaceos-emision.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { _olvidarDispositivos, KEY_DISPOSITIVOS } from "./functions/_dispositivos.js";
import { idPiezaArrastre, destinosArrastre } from "./win95-xpaceos-arrastrar.mjs";

function falsoAdmiraTv() {
  const piezas = { 2859: { id: "1797949729708-hsgdu2", title: "Elon Musk", tags: ["par-1795535727744-vaxe3f"] }, 2203: { id: "1795536004413-q5erbp", title: "Honda The Cog", tags: [] }, 1033: { id: "1789552590273-md8zll", title: "Beat It", tags: [] } };
  const st = { players: {}, enviadas: [], acuses: {}, auto: true, rechaza: {}, reloj: true, n: 0, ahora: () => Date.now() };
  const poner = (s, num, bucle = true) => { st.players[s] = { num, bucle, playat: null }; };
  poner("admiranext01-a", 2859); for (const s of ["admiranext01-b", "admiranext02-a", "admiranext04-a", "admiranext05-a"]) poner(s, 2203);
  st.poner = poner;
  st.aplicar = (o) => {
    const p = st.players[o.screen]; if (!p) return;
    let m;
    if (st.rechaza[o.cmd.split("-")[0]]) { st.acuses[o.action].status = "failed"; return; }
    if ((m = /^(?:playat|muralat)-(\d+)-(\d+)/.exec(o.cmd))) Object.assign(p, { num: +m[1], bucle: true, playat: { num: +m[1], at: +m[2], result: "started" } });
    else if ((m = /^loop(\d+)$/.exec(o.cmd))) Object.assign(p, { num: +m[1], bucle: true });
    else if ((m = /^goto-(\d+)$/.exec(o.cmd))) Object.assign(p, { num: [1033, 2203, 2859][+m[1]], bucle: false, idx: +m[1] });
    else if (o.cmd === "pause" || o.cmd === "resume") p.pausa = o.cmd === "pause";
    else if (o.cmd.startsWith("tag-")) Object.assign(p, { tag: o.cmd.slice(4), bucle: false });
    else if (o.cmd === "generico") Object.assign(p, { num: 1033, bucle: false });
    st.acuses[o.action].status = "executed";
  };
  const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
  st.fetch = async (url, init = {}) => {
    const u = new URL(String(url)); const t = st.ahora();
    if (u.pathname === "/signage/screens") return J({ screens: Object.keys(st.players).map((screen) => ({ screen, last_seen: t })) });
    if (u.pathname === "/signage/now") {
      const screen = u.searchParams.get("screen"), p = st.players[screen];
      if (!p) return J({ ok: true, screen, item: null, lastSeen: null });
      const z = piezas[p.num];
      return J({ ok: true, screen, ip: "10.1.2.3", producer: "p-secreto", lastSeen: t, item: { id: z.id, title: z.title, type: "video", url: "https://stock.admira.store/stock/" + z.id + "/asset.mp4", ts: t,
        sinc: { ...(p.bucle ? { bucle: { num: p.num, id: z.id } } : {}), ...(p.playat ? { playat: p.playat } : {}) }, playback: { state: p.pausa ? "paused" : "playing" }, playlist: { name: p.tag ? "#" + p.tag : "Zona 0 · Previa", requestedTag: p.tag || "", total: 3, ready: 3, index: p.idx ?? 0 } }, device: { display: { width: 3840, height: 1080 } } });
    }
    if (u.pathname === "/control/playlist/") return J({ ok: true, ts: t, items: [1033, 2203, 2859].map((n) => ({ id: "default:" + piezas[n].id, title: piezas[n].title, type: "video", dur: 95 })) });
    if (u.pathname === "/stock/index.json") return J({ items: [["música", "good", "16:9"], ["music", "callaofnac"], ["starbucks", "starbucks-bcn"], ["alsea", "musica"]].map((tags, i) => ({ id: "s" + i, type: "video", url: "https://stock.admira.store/x", tags })) });
    if (u.pathname === "/sync/clock") return st.reloj ? J({ ok: true, protocol: "admira-clock-v1", serverSentAt: t }) : J({}, 500);
    if (u.pathname === "/locations/cmd") {
      const b = JSON.parse(init.body); const action = "accion-" + (++st.n);
      const o = { ...b, action }; st.enviadas.push(o); st.acuses[action] = { cmd: b.cmd, status: "" };
      if (st.auto) st.aplicar(o);
      return J({ ok: true, cid: st.n, action });
    }
    if (u.pathname === "/locations/cmd/ack") { const a = st.acuses[u.searchParams.get("action")]; return J(a && a.status ? { ok: true, seen: true, ack: a } : { ok: true, seen: false, ack: null }); }
    const m = /^\/stock\/([^/]+)\/meta\.json$/.exec(u.pathname);
    if (m) { const k = Object.keys(piezas).find((k) => piezas[k].id === m[1]); return k ? J({ ...piezas[k], num: +k, type: "video" }) : J({}, 404); }
    return J({}, 404);
  };
  return st;
}

const FIRMA = "firma-de-prueba-xpaceos-emision-0123456789abcdef";
const URLB = "https://www.admira.live/api/win95/xpaceos-emision";
const id = (s) => "planeta-admiranext" + s;
const cookie = async (t, s) => COOKIE + "=" + (await emitir(FIRMA, t, s)).valor;
async function entorno() {
  _olvidarEmision(); _olvidarDispositivos();
  const kv = new Map([[KEY_DISPOSITIVOS, JSON.stringify({ "03": { h: "a".repeat(64), gen: 1 } })]]);
  const env = { PUERTA_FIRMA: FIRMA, CHAT_KV: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
  const tv = falsoAdmiraTv();
  const reloj = { t: Date.now() }; tv.ahora = () => reloj.t;
  const c = await cookie("persona", "arquitecto");
  const get = (ck = c) => onRequestGet({ request: new Request(URLB, { headers: ck ? { Cookie: ck } : {} }), env, fetchImpl: (...args)=>tv.fetch(...args), ahora: reloj.t });
  const post = (b, ck = c, origin = "https://www.admira.live") => onRequestPost({ request: new Request(URLB, { method: "POST", headers: { ...(ck ? { Cookie: ck } : {}), Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(b) }), env, fetchImpl: (...args)=>tv.fetch(...args), ahora: reloj.t });
  const tags = (ck = c) => onRequestGet({ request: new Request(URLB + "?hashtags=1&skin=next", { headers: ck ? { Cookie: ck } : {} }), env, fetchImpl: (...args)=>tv.fetch(...args), ahora: reloj.t });
  return { tv, reloj, get, post, kv, tags, env };
}

async function entornoArrastre(){
 const e=await entorno();
 const orig=e.tv.fetch;
 e.tv.fetch=async(url,init={})=>{
   const u=new URL(String(url));
   if(u.pathname==="/screen/cache")return new Response(JSON.stringify({ok:true,cache:e.tv.cache||null}),{headers:{"content-type":"application/json"}});
   return orig(url,init);
 };
 // Las funciones del entorno usan e.tv.fetch dinámicamente.
 return e;
}

test("arrastrar: mismas restricciones de acceso y solo piezas válidas del Stock", async () => {
  const { post, tv, env, reloj } = await entornoArrastre();
  const b = { accion:"arrastrar", pantalla:id("01"), pieza:"1795536004413-q5erbp" };
  assert.equal((await post(b,null)).status,401);
  assert.equal((await post(b,undefined,"https://malo.example")).status,403);
  assert.equal((await post(b,await cookie("kiosco","k"))).status,403);
  const anon=await onRequestGet({request:new Request(URLB+"?arrastrar=1"),env,fetchImpl:tv.fetch,ahora:reloj.t});
  assert.equal(anon.status,401);
  assert.equal((await post({...b,pantalla:id("02-a")})).status,400);
  assert.equal((await post({...b,pieza:"https://malo.example/video"})).status,400);
  reloj.t+=1000;
  assert.equal((await post({...b,pieza:"no-existe-123"})).status,404);
  assert.equal(tv.enviadas.length,0);
});

test("arrastrar a una pantalla: cola existente, progreso real y acuse final", async () => {
  const { post, tv, reloj } = await entornoArrastre();
  tv.auto=false;
  const b={accion:"arrastrar",pantalla:id("01-v"),pieza:"1795536004413-q5erbp",cmd:"apagar",canal:"otro"};
  const resp=await post(b), d=await resp.json();
  assert.equal(resp.status,200,JSON.stringify(d));
  assert.equal(tv.enviadas.length,1);
  const o=tv.enviadas[0];
  assert.equal(o.screen,"admiranext01-b");
  assert.match(o.cmd,/^muralat-drop-2203-[a-z0-9]{6}$/);
  const token=d.arrastre.token, recibo=d.arrastre.recibo;
  const consultar=async()=>(await (await post({accion:"acuses",recibo})).json());
  assert.deepEqual(await consultar(),{ok:false,error:"recibo"});
  const estado=async()=>(await (await post({accion:"arrastrar-acuses",recibo})).json()).acuses[id("01-v")];
  assert.equal((await estado()).estado,"enviado");
  tv.acuses[o.action].status="executed";
  tv.cache={downloading:[{id:"xpaceos-drop:"+token+":d",pct:42}],at:reloj.t};
  let a=await estado();
  assert.equal(a.estado,"descargando");assert.equal(a.descarga.pct,42);
  tv.cache={downloading:[{id:"xpaceos-drop:"+token+":s",pct:100}],at:reloj.t};
  a=await estado();assert.equal(a.estado,"ok");assert.equal(a.descarga,null);
  const falso={...recibo,cuerpo:recibo.cuerpo.replace(token,"zzzzzz")};
  assert.equal((await post({accion:"arrastrar-acuses",recibo:falso})).status,400);
  reloj.t+=5000;
  tv.enviadas.length=0;tv.auto=true;
  await post({modo:"normal",copia:d.copia});
  assert.deepEqual(tv.enviadas.map(x=>[x.screen,x.cmd]),[["admiranext01-b","loop2203"]]);
});

for (const modo of ["clonado","extendido"]) test("arrastrar a un grupo "+modo+" cambia todo el grupo y conserva sus columnas", async()=>{
  const {post,tv,reloj,kv}=await entornoArrastre();
  const g=await (await post({modo,referencia:id("01"),pantallas:[id("01"),id("05")]})).json();
  assert.equal(g.ok,true,JSON.stringify(g));
  reloj.t+=5000;tv.enviadas.length=0;
  const r=await post({accion:"arrastrar",pantalla:id("05"),pieza:"1795536004413-q5erbp"});
  const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));
  assert.deepEqual(tv.enviadas.map(x=>x.screen).sort(),["admiranext01-a","admiranext05-a"]);
  for(const o of tv.enviadas){
    if(modo==="extendido")assert.match(o.cmd,/^muralat-drop-2203-[a-z0-9]{6}-[01]-2$/);
    else assert.match(o.cmd,/^muralat-drop-2203-[a-z0-9]{6}$/);
  }
  assert.equal(d.orden.modo,modo);
  const guardado=JSON.parse(kv.get("win95:xpaceos-emision:planeta"));
  assert.equal(guardado.num,2203);
  assert.equal(guardado.previos[id("01")].bucle,2859);
  // Una pantalla fuera del grupo no rompe el grupo.
  reloj.t+=5000;tv.enviadas.length=0;
  const i=await (await post({accion:"arrastrar",pantalla:id("04-b"),pieza:"1795536004413-q5erbp"})).json();
  assert.equal(tv.enviadas.length,1);assert.equal(i.orden.modo,modo);
});

test("Normal: el acuse de V01 se conserva aunque caduque y la pantalla cambie después",async()=>{
  const {post,tv,reloj,get}=await entornoArrastre();
  await post({modo:"clonado",referencia:id("01"),pantallas:[id("01"),id("01-v")]});
  reloj.t+=5000;
  tv.auto=false;
  const d=await (await post({modo:"normal"})).json();
  assert.equal(d.ok,true);
  for(const o of tv.enviadas)tv.acuses[o.action].status="executed";
  await get();
  tv.acuses={};
  tv.poner("admiranext01-b",1033,false);
  reloj.t+=EM.ESPERA_TELEMETRIA_MS+120000;
  _olvidarEmision();
  const final=await (await get()).json();
  assert.equal(final.orden.pantallas[id("01-v")].estado,"aplicado");

  assert.equal(idPiezaArrastre({id:"x",url:"https://stock.admira.store/stock/1795536004413-q5erbp/asset.mp4?v=1"}),"1795536004413-q5erbp");
  assert.equal(idPiezaArrastre({id:"archivo-local",url:"blob:https://www.admira.live/123"}),"");
  assert.deepEqual(destinosArrastre(id("01"),{modo:"clonado",pantallas:[id("01"),id("05")]}),[id("01"),id("05")]);
  assert.deepEqual(destinosArrastre(id("04-b"),{modo:"clonado",pantallas:[id("01"),id("05")]}),[id("04-b")]);
});
