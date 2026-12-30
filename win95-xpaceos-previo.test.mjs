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


import { modeloEnvio } from "./win95-xpaceos-envio-ui.mjs";
import { tiempoPrevio, imagenesPrevio } from "./win95-xpaceos-previo.mjs";
import { opcionesAudioVertical } from "./win95-xpaceos-audio-vertical.mjs";

const HONDA="1795536004413-q5erbp";
const JEST=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{"content-type":"application/json"}});

test("previo: tiempos, miniaturas de Stock y YouTube",()=>{
 assert.equal(tiempoPrevio(95),"01:35");
 assert.equal(tiempoPrevio(10175),"2:49:35");
 assert.equal(imagenesPrevio(HONDA,{prompt:"https://www.youtube.com/watch?v=wU3Je0jBLkM"})[0],"https://i.ytimg.com/vi/wU3Je0jBLkM/hqdefault.jpg");
 assert.equal(imagenesPrevio(HONDA,{})[0],"https://stock.admira.store/stock/"+HONDA+"/poster.jpg");
});

test("feedback: entrega solo con acuse, transferencia, caché y reintento",()=>{
 const n="AdmiraNeXT05";
 assert.match(modeloEnvio({estado:"enviado"},n,1000,2000).entrega,/Enviando/);
 const sin=modeloEnvio({estado:"enviado"},n,1000,17000);
 assert.equal(sin.reintentar,true);
 assert.doesNotMatch(sin.entrega,/Entregado/);
 const ind=modeloEnvio({estado:"enviado",entregado:true},n,1000,2000);
 assert.equal(ind.texto,"Transfiriendo…");assert.equal(ind.pct,null);
 const p=modeloEnvio({estado:"descargando",entregado:true,descarga:{pct:42}},n,1000,2000);
 assert.equal(p.entrega,"✓ Entregado a AdmiraNeXT05");assert.equal(p.texto,"Transfiriendo… 42%");
 assert.equal(modeloEnvio({estado:"ok",resultado:"h"},n,1000,2000,2000).texto,"Ya en el equipo · emitiendo");
 assert.equal(modeloEnvio({estado:"ok",resultado:"s"},n,1000,2000,2000).texto,"▶ Emitiendo");
 assert.equal(modeloEnvio({estado:"ok",resultado:"s"},n,1000,9000,2000),null);
});

test("segmentos: consulta protegida, uno y varios segmentos a pantallas distintas",async()=>{
 const e=await entornoArrastre(),orig=e.tv.fetch;
 e.tv.fetch=async(url,init={})=>{
   const u=new URL(String(url));
   if(u.pathname==="/stock/"+HONDA+"/meta.json")return JEST({id:HONDA,num:2203,type:"video",durationSeconds:100,chapters:[{title:"Uno",start_time:0},{title:"Dos",start_time:20},{title:"Tres",start_time:60}]});
   return orig(url,init);
 };
 const c=await cookie("persona","arquitecto");
 const get=(ck)=>onRequestGet({request:new Request(URLB+"?segmentos="+HONDA+"&duracion=100",{headers:ck?{Cookie:ck}:{}}),env:e.env,fetchImpl:e.tv.fetch,ahora:e.reloj.t});
 assert.equal((await get(null)).status,401);
 assert.equal((await get(await cookie("kiosco","k"))).status,403);
 const segs=(await (await get(c)).json()).segmentos;
 assert.deepEqual(segs.map(x=>[x.titulo,x.inicio,x.fin]),[["Uno",0,20],["Dos",20,60],["Tres",60,100]]);
 let r=await e.post({accion:"arrastrar",pantalla:id("05"),pieza:HONDA,segmentos:[{id:HONDA,inicio:20,fin:60,titulo:"Dos"}]});
 assert.equal(r.status,200,await r.text());
 assert.match(e.tv.enviadas.at(-1).cmd,/^muralat-pl-c-[a-z0-9]{6}-0-1-2203_20_60$/);
 assert.equal(e.tv.enviadas.at(-1).screen,"admiranext05-a");
 e.reloj.t+=1000;
 const start=e.tv.enviadas.length;
 r=await e.post({accion:"arrastrar",pantalla:id("04-b"),pieza:HONDA,segmentos:Array.from({length:20},(_,i)=>({id:HONDA,inicio:i,fin:i+30,titulo:"X"}))});
 assert.equal(r.status,200,await r.text());
 const cs=e.tv.enviadas.slice(start);
 assert.ok(cs.length>2);
 assert.ok(cs.every(x=>x.screen==="admiranext04-a"&&x.cmd.length<=80));
 assert.match(cs.at(-1).cmd,/^muralat-pl-h-/);
 e.reloj.t+=1000;
 const count=e.tv.enviadas.length;
 for(const s of [{id:HONDA,inicio:60,fin:20},{id:HONDA,inicio:120,fin:150}]){
   e.reloj.t+=1000;
   r=await e.post({accion:"arrastrar",pantalla:id("05"),pieza:HONDA,segmentos:[s]});
   assert.ok(r.status>=400);
 }
 assert.equal(e.tv.enviadas.length,count);
});

test("Normal: acuses caducados de varias pantallas se corrigen con órdenes posteriores de ambas colas y persisten",async()=>{
 const e=await entornoArrastre();
 const hace=e.reloj.t-3600000;
 const pantallas={};
 for(const k of ["01","02-b","04-b","05"])pantallas[id(k)]={ok:true,accion:"vieja-"+k,cmd:"loop1033",num:1033,at:null,restaura:true,yaEmitia:false,dudosa:false,enviado:hace};
 e.tv.players["admiranext01-b"]={num:1033,bucle:true};
 pantallas[id("01-v")]={ok:true,accion:"vieja-v",cmd:"loop2203",num:2203,at:null,restaura:true,enviado:hace};
 const estado={id:"restauracion-prueba",v:hace,modo:"normal",enviado:hace,pantallas,previos:{}};
 e.kv.set("win95:xpaceos-emision:planeta",JSON.stringify(estado));
 const orig=e.tv.fetch;
 e.tv.fetch=async(url,init={})=>{
  const u=new URL(String(url));
  const s=u.searchParams.get("id");
  const secundaria=["admiranext02-a","admiranext04-a"].includes(s);
  const cola=secundaria?"brain.digitalavatar.ai":"api.admira.store";
  if(u.pathname==="/locations/cmd"&&(!init.method||init.method==="GET")){
    return JEST({ok:true,commands:u.hostname===cola&&s!=="admiranext01-b"?[{cmd:"muralat-drop-2203-abcdef",ts:Math.floor((hace+100000)/1000),action:"posterior-"+s}]:[]});
  }
  if(u.pathname==="/locations/cmd/ack"){
    const a=u.searchParams.get("action");
    if(a==="posterior-"+s)return JEST({ok:true,seen:true,ack:{cmd:"muralat-drop-2203-abcdef",status:"executed"}});
    return JEST({ok:true,seen:false,ack:null});
  }
  return orig(url,init);
 };
 let d=await (await e.get()).json();
 for(const k of ["01","02-b","04-b","05"])assert.equal(d.orden.pantallas[id(k)].estado,"aplicado",k+" "+JSON.stringify(d.orden.pantallas[id(k)]));
 assert.equal(d.orden.pantallas[id("01-v")].estado,"fallo","sin acuse ni orden posterior sigue siendo fallo");
 // Una escritura atrasada recupera el estado sin acuses: el registro independiente los conserva.
 e.kv.set("win95:xpaceos-emision:planeta",JSON.stringify({...estado,v:e.reloj.t+10}));
 e.tv.fetch=async(url,init={})=>new URL(String(url)).pathname.startsWith("/locations/cmd")?JEST({ok:true,commands:[]}):orig(url,init);
 _olvidarEmision();
 d=await (await e.get()).json();
 for(const k of ["01","02-b","04-b","05"])assert.equal(d.orden.pantallas[id(k)].estado,"aplicado",k);
});

test("volumen: orden por pantalla, acuse y persistencia al silenciar y reactivar",async()=>{
 const e=await entornoArrastre(),orig=e.tv.fetch;
 e.tv.fetch=async(url,init={})=>{
  const r=await orig(url,init),u=new URL(String(url));
  if(u.pathname==="/signage/now"){const d=await r.json();if(d.item)d.item.audio={muted:true,volume:90};return JEST(d);}
  return r;
 };
 assert.equal((await e.post({accion:"audio",pantallas:[id("01")],volumen:101})).status,400);
 assert.equal((await e.post({accion:"audio",pantallas:[id("01")],volumen:50},null)).status,401);
 e.tv.auto=false;
 let d=await (await e.post({accion:"audio",pantallas:[id("01")],volumen:80})).json();
 assert.equal(e.tv.enviadas.at(-1).cmd,"muralat-vol-80");
 assert.equal(d.audio[id("01")].estado,"enviado");
 assert.notEqual(d.audio[id("01")].volumen,80);
 const o=e.tv.enviadas.at(-1);
 e.tv.acuses[o.action].status="executed";
 const c=await cookie("persona","arquitecto");
 const leer=async()=>(await (await onRequestGet({request:new Request(URLB+"?audio=1",{headers:{Cookie:c}}),env:e.env,fetchImpl:e.tv.fetch,ahora:e.reloj.t})).json()).audio;
 let a=await leer();
 assert.equal(a[id("01")].volumen,80);assert.equal(a[id("01")].estado,"ok");
 assert.equal(a[id("05")].volumen,90);
 e.tv.auto=true;
 await e.post({accion:"audio",pantallas:[id("01")],sonido:false});
 await e.post({accion:"audio",pantallas:[id("01")],sonido:true});
 a=await leer();
 assert.equal(a[id("01")].volumen,80);assert.equal(a[id("01")].sonido,true);
 assert.equal(JSON.parse(e.kv.get("win95:xpaceos-audio:planeta:"+id("01"))).volumen,80);
});
