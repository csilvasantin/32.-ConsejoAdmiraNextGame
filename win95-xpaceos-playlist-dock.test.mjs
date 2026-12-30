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


const A="1795536004413-q5erbp", B="1789552590273-md8zll", C="1797949729708-hsgdu2";
test("playlist: mismas restricciones de acceso, orden y varias pantallas seleccionadas",async()=>{
 const {post,tv,reloj,kv}=await entornoArrastre();
 const b={accion:"arrastrar",pantalla:id("01"),pieza:B,lista:[B,A,C],tag:"win95",titulo:"Playlist Win95",seleccion:[id("01"),id("04-b"),id("05")]};
 assert.equal((await post(b,null)).status,401);
 assert.equal((await post(b,await cookie("kiosco","k"))).status,403);
 assert.equal((await post(b,undefined,"https://malo.example")).status,403);
 assert.equal((await post({...b,lista:[]})).status,400);
 assert.equal((await post({...b,lista:[A,"https://malo.example/video"]})).status,400);
 assert.equal((await post({...b,lista:Array(101).fill(A)})).status,400);
 assert.equal((await post({...b,seleccion:[id("01"),"otra"]})).status,400);
 assert.equal(tv.enviadas.length,0);
 reloj.t+=1000;
 const r=await post(b),d=await r.json();
 assert.equal(r.status,200,JSON.stringify(d));
 assert.deepEqual(tv.enviadas.map(x=>x.screen).sort(),["admiranext01-a","admiranext04-a","admiranext05-a"]);
 for(const o of tv.enviadas)assert.match(o.cmd,/^muralat-pl-s-[a-z0-9]{6}-0-1-1033_2203_2859$/);
 assert.equal(d.arrastre.playlist,true);
 const guardado=JSON.parse(kv.get("win95:xpaceos-emision:planeta"));
 assert.equal(guardado.previos[id("01")].bucle,2859);
 assert.equal(guardado.previos[id("05")].bucle,2203);
 reloj.t+=1000;tv.enviadas.length=0;
 const fuera=await post({...b,pantalla:id("01-v"),lista:undefined,pieza:A});
 assert.equal(fuera.status,200);
 assert.deepEqual(tv.enviadas.map(x=>x.screen),["admiranext01-b"]);
});

test("playlist: etiqueta equivalente, piezas ocultas y grupo Extendido",async()=>{
 const {post,tv,reloj}=await entornoArrastre();
 const orig=tv.fetch;
 let oculto=false;
 const items=[
  {id:A,num:2203,type:"video",url:"https://stock.admira.store/a",tags:["prueba"]},
  {id:B,num:1033,type:"video",url:"https://stock.admira.store/b",tags:["prueba"]}
 ];
 tv.fetch=async(url,init)=>{
  if(new URL(String(url)).pathname==="/stock/index.json")return new Response(JSON.stringify({items:items.map((x,i)=>i===1&&oculto?{...x,oculto:true}:x)}),{headers:{"content-type":"application/json"}});
  return orig(url,init);
 };
 const g=await (await post({modo:"extendido",referencia:id("01"),pantallas:[id("01"),id("05")]})).json();
 assert.equal(g.ok,true,JSON.stringify(g));
 reloj.t+=5000;tv.enviadas.length=0;
 const d=await (await post({accion:"arrastrar",pantalla:id("04-b"),pieza:A,lista:[A,B],tag:"prueba",seleccion:[id("04-b"),id("05")]})).json();
 assert.equal(d.ok,true,JSON.stringify(d));
 assert.equal(tv.enviadas.length,3,JSON.stringify({tv:tv.enviadas,d:d.arrastre}));
 // Sin permiso de hashtags, se conserva el contenido enviando la lista ordenada.
 for(const o of tv.enviadas)assert.match(o.cmd,/^muralat-pl-[st]-/);
 assert.match(tv.enviadas.find(x=>x.screen==="admiranext01-a").cmd,/-0-2-/);
 assert.match(tv.enviadas.find(x=>x.screen==="admiranext05-a").cmd,/-1-2-/);
 assert.equal(d.orden.modo,"extendido");
 reloj.t+=1000;tv.enviadas.length=0;oculto=true;
 const r=await post({accion:"arrastrar",pantalla:id("04-b"),pieza:A,lista:[A,B],tag:"prueba"});
 assert.equal(r.status,409);assert.equal(tv.enviadas.length,0);
 assert.deepEqual(destinosArrastre(id("04-b"),{modo:"clonado",pantallas:[id("01"),id("05")]},[id("04-b"),id("05")]),[id("04-b"),id("01"),id("05")]);
 assert.deepEqual(destinosArrastre(id("01-v"),null,[id("04-b"),id("05")]),[id("01-v")]);
});

test("playlist larga: se divide en órdenes de hasta 80 caracteres sin perder el orden",async()=>{
 const {post,tv}=await entornoArrastre();
 const items=Array.from({length:30},(_,i)=>({id:"pieza-"+String(i).padStart(3,"0"),num:1000+i,type:"video",url:"https://stock.admira.store/"+i,tags:[]}));
 const orig=tv.fetch;
 tv.fetch=async(url,init)=>new URL(String(url)).pathname==="/stock/index.json"
  ?new Response(JSON.stringify({items}),{headers:{"content-type":"application/json"}}):orig(url,init);
 const r=await post({accion:"arrastrar",pantalla:id("05"),pieza:items[0].id,lista:items.map(x=>x.id)});
 const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));
 assert.ok(tv.enviadas.length>2);
 assert.ok(tv.enviadas.every(x=>x.cmd.length<=80));
 const nums=tv.enviadas.slice(0,-1).flatMap(x=>x.cmd.split("-").slice(-1)[0].split("_").map(Number));
 assert.deepEqual(nums,items.map(x=>x.num));
 assert.match(tv.enviadas.at(-1).cmd,/-30$/);
});
