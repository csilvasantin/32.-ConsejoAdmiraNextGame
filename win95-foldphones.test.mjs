import test from "node:test";
import assert from "node:assert/strict";
import * as api from "./functions/api/win95/foldphones.js";
import * as puerta from "./functions/_puerta.js";
import * as X from "./win95-xpacio-lib.mjs";
import * as D from "./win95-xpaceos-lib.mjs";
import { DEMOS } from "./win95-demos-lib.mjs";

const mem=new Map(), enviados=new Map();
let online=false, seq=0, duoAck=null, wb=true;
const store={
 async list({prefix}){return {keys:[...mem.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true};},
 async get(k){return mem.get(k)??null;},
 async put(k,v){mem.set(k,v);}
};
const secret="local-test-only-secret-for-foldphones-2027";
const env={PUERTA_FIRMA:secret,RECORTE_KV:store};
const token=(await puerta.emitir(secret,"persona","test")).valor;
const cookie=puerta.COOKIE+"="+token;
async function fake(url,op={}){
 const u=new URL(url);
 if(op.method==="POST"){
   const b=JSON.parse(op.body);seq++;
   const action=crypto.randomUUID();
   const d={ok:true,accepted:true,seq,action,cid:seq,cmd:b.cmd,screen:b.screen,status:"pending",payload:b};
   enviados.set(action,d);return Response.json(d);
 }
 if(u.pathname==="/api/twin-sync")return Response.json({now:Date.now(),state:{from:"duo",kind:"state",at:online?Date.now():Date.now()-900000,ack:duoAck,state:{on:true,source:"tv"}}});
 if(u.pathname==="/now")return Response.json({ok:true,screens:[{screen:wb?"samsung-fold":"samsung-galaxy-fold-8-mupi",online,age_s:1}]});
 if(u.pathname==="/signage/screens")return Response.json({ok:true,screens:[]});
 if(u.pathname==="/locations/cmd/ack"){const a=enviados.get(u.searchParams.get("action"));return Response.json(a&&a.status==="executed"?{seen:true,ack:a}:{seen:false});}
 if(u.pathname.includes("playlist"))return Response.json({ok:true,draft:{screen:u.searchParams.get("screen"),name:"Prueba",items:[{id:"item1",title:"Contenido de prueba 1"},{id:"item2",title:"Contenido de prueba 2"}]},auto:[],items:[{id:"item1",title:"Contenido de prueba 1"},{id:"item2",title:"Contenido de prueba 2"}]});
 if(u.pathname==="/stock/index.json")return Response.json([]);
 return Response.json({ok:false},{status:404});
}

test("FoldPhones aparece junto a Planeta con los dos móviles y conserva ambas vistas", () => {
  assert.deepEqual(X.listaXpacios({ ancho: 1280, alto: 800 }, []).slice(0, 4).map(x => x.id), ["planeta", "foldphones", "mix", "navegador"]);
  const m = new Map(), storage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
  let d = D.disposicionInicial("foldphones", { ancho: 1280, alto: 800 });
  assert.deepEqual(d.elementos.map(e => e.gemelo), ["iphone-duo-fisico", "samsung-fold"]);
  assert.equal(D.solapan(d.elementos[0], d.elementos[1]), false);
  d = D.cambiarFold(d, "fp-iphone-duo", "cerrado", null);
  D.guardarDisposicion(storage, d);
  d = D.leerDisposicion(storage, "foldphones");
  assert.deepEqual(d.elementos[0].resolucion, { ancho: 1398, alto: 2034 });
  assert.equal(d.elementos[0].estadoFold, "cerrado");
  assert.equal(D.quitar(d, "fp-iphone-duo"), d);
  assert.ok(DEMOS.some(x => x.id === "xpacio-foldphones" && x.label === "Xpacio FoldPhones"));
});

test("la cola de FoldPhones es privada, espera al móvil y solo confirma con su acuse", async () => {
  const base = "https://www.admira.live";
  const get = (auth = true) => api.onRequestGet({ request: new Request(base + "/api/win95/foldphones", { headers: auth ? { cookie } : {} }), env, fetchImpl: fake });
  const post = (body, origin = base, auth = true) => api.onRequestPost({ request: new Request(base + "/api/win95/foldphones", {
    method: "POST", headers: { ...(auth ? { cookie } : {}), Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body)
  }), env, fetchImpl: fake });
  assert.equal((await get(false)).status, 401);
  assert.equal((await post({ equipo: "samsung-fold", accion: "mute" }, base, false)).status, 401);
  assert.equal((await post({ equipo: "samsung-fold", accion: "mute" }, "https://example.com")).status, 403);

  for (const equipo of ["iphone-duo-fisico", "samsung-fold"]) {
    const r = await post({ id: crypto.randomUUID(), equipo, accion: "instruccion", valor: "silenciar" });
    assert.equal(r.status, 202);
    assert.equal((await r.json()).orden.estado, "en_cola");
  }
  assert.equal((await post({ equipo: "samsung-fold", accion: "instruccion", valor: "Muestra un saludo" })).status, 202);
  assert.equal(enviados.size, 0);

  online = true;
  let d = await (await get()).json();
  assert.equal(enviados.size, 2);
  assert.deepEqual([...enviados.values()].map(x => x.payload.action || x.cmd).sort(), ["audiooff", "mute"]);
  assert.ok(d.ordenes.every(o => o.estado === "en_cola"), "aceptar en el canal no significa ejecutar");

  for (const x of enviados.values()) { x.status = "executed"; if (x.screen === "iphone-duo") duoAck = x.seq; }
  d = await (await get()).json();
  assert.equal(d.ordenes.filter(o => o.estado === "ejecutada").length, 2);
  const libre = d.ordenes.find(o => o.texto === "Muestra un saludo");
  assert.equal(libre.soportada, false);
  assert.equal(libre.estado, "en_cola");
  assert.equal(enviados.size, 2, "no se duplican las órdenes");
  assert.equal((await post({ cancelar: libre.id })).status, 200);
});
