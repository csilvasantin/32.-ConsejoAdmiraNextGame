import { validarPlanIA, interpretarConIA } from "./win95-foldphones-ia-lib.mjs";
import { fpDetectarNavegador } from "./win95-foldphones-navegador-lib.mjs";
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




test("detección del navegador por dispositivo y pantalla completa", () => {
  const android = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36";
  assert.equal(fpDetectarNavegador({ ua: android, ancho: 752, alto: 835 }), "samsung-fold");
  assert.equal(fpDetectarNavegador({ ua: android, ancho: 360, alto: 840 }), "samsung-fold");
  assert.equal(fpDetectarNavegador({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari/604.1 retroComputer95/1.1" }), "iphone-duo-fisico");
  assert.equal(fpDetectarNavegador({ ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 retroComputer95/1.1" }), "iphone-duo-fisico");
  assert.equal(fpDetectarNavegador({ ua: android + " SM-F976B", ancho: 752, alto: 835 }), "samsung-fold");
  assert.equal(fpDetectarNavegador({ ua: android, model: "SM-F946B", ancho: 752, alto: 835 }), null);
  assert.equal(fpDetectarNavegador({ ua: android, ancho: 412, alto: 915 }), null);
  assert.equal(fpDetectarNavegador({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", ancho: 440, alto: 956 }), "iphone-duo-fisico");
  assert.equal(fpDetectarNavegador({ ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", ancho: 1920, alto: 1080 }), null);
  assert.equal(fpDetectarNavegador({ ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)", ancho: 1024, alto: 1366 }), null);
});

test("el navegador autenticado aparece conectado, recoge instrucciones y caduca", async () => {
  const m = new Map();
  const e = { PUERTA_FIRMA: secret, RECORTE_KV: {
    async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; },
    async get(k) { return m.get(k) ?? null; }, async put(k, v) { m.set(k, v); }
  } };
  const base = "https://www.admira.live", cliente = crypto.randomUUID();
  online = false;
  const post = async (b, auth = true) => {
    const r = await api.onRequestPost({ request: new Request(base + "/api/win95/foldphones", {
      method: "POST", headers: { ...(auth ? { cookie } : {}), Origin: base, "Content-Type": "application/json" }, body: JSON.stringify(b)
    }), env: e, fetchImpl: fake });
    return { status: r.status, d: await r.json() };
  };
  const get = async () => (await api.onRequestGet({ request: new Request(base + "/api/win95/foldphones", { headers: { cookie } }), env: e, fetchImpl: fake })).json();
  const hb = { navegador: "latido", equipo: "samsung-fold", cliente };
  assert.equal((await post(hb, false)).status, 401);
  assert.equal(m.size, 0);
  assert.equal((await post(hb)).status, 200);
  let d = await get();
  assert.equal(d.dispositivos["samsung-fold"].conectado, true);
  assert.equal(d.dispositivos["iphone-duo-fisico"].conectado, false);
  const o = (await post({ equipo: "samsung-fold", accion: "instruccion", valor: "Hola <mundo>" })).d.orden;
  assert.equal(o.soportada, true);
  const recogidas = (await post({ ...hb, navegador: "recoger" })).d.ordenes;
  assert.deepEqual(recogidas.map(x => [x.id, x.accion, x.valor]), [[o.id, "mensaje", "Hola <mundo>"]]);
  assert.equal((await post({ ...hb, navegador: "acuse", id: o.id, estado: "entregada" })).status, 200);
  assert.equal((await get()).ordenes[0].estado, "entregada");
  assert.equal((await post({ ...hb, cliente: crypto.randomUUID(), navegador: "acuse", id: o.id, estado: "ejecutada" })).status, 409);
  assert.equal((await post({ ...hb, navegador: "acuse", id: o.id, estado: "ejecutada" })).status, 200);
  d = await get();
  assert.equal(d.ordenes[0].estado, "ejecutada");
  assert.ok(!JSON.stringify(d).includes(cliente));
  assert.ok(!JSON.stringify(d).includes("receptor"));

  const ahora = Date.now;
  try {
    Date.now = () => ahora() + 95000;
    d = await get();
    assert.equal(d.dispositivos["samsung-fold"].conectado, false);
    assert.ok(d.dispositivos["samsung-fold"].ultimaSenal);
  } finally { Date.now = ahora; }
});
test("la IA interpreta instrucciones de texto libre con Grok y valida contra lista blanca", async () => {
  assert.deepEqual(validarPlanIA({ accion: "abrir_app", valor: "amp", resumen: "Abrir Winamp" }), {
    accion: "abrir_app", valor: "amp", resumen: "Abrir Winamp"
  });
  assert.equal(validarPlanIA({ accion: "abrir_app", valor: "eval_malicioso" }), null);
  assert.equal(validarPlanIA({ accion: "url", valor: "javascript:alert(1)" }), null);

  let llamadas = 0;
  const fakeGrok = async (url, op) => {
    llamadas++;
    const body = JSON.parse(op.body);
    if (llamadas === 1) return new Response("busy", { status: 503 });
    assert.equal(body.model, "grok-4.20-0309-non-reasoning");
    return Response.json({
      choices: [{ message: { content: JSON.stringify({ accion: "abrir_app", valor: "amp", resumen: "Abrir Winamp" }) } }]
    });
  };
  const plan = await interpretarConIA("ponme el winamp", { env: { XAI_API_KEY: "test-key" }, fetchImpl: fakeGrok });
  assert.equal(plan.modelo, "grok-4.20-0309-non-reasoning");
  assert.equal(plan.accion, "abrir_app");
  assert.equal(plan.valor, "amp");

  // Flujo completo en /api/win95/foldphones con XAI_API_KEY
  const m = new Map();
  const e = {
    PUERTA_FIRMA: secret,
    XAI_API_KEY: "test-key",
    RECORTE_KV: {
      async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; },
      async get(k) { return m.get(k) ?? null; },
      async put(k, v) { m.set(k, v); }
    }
  };
  const base = "https://www.admira.live", cliente = crypto.randomUUID();
  const fIA = async (url, op) => {
    if (String(url).startsWith("https://api.x.ai/")) {
      return Response.json({
        choices: [{ message: { content: JSON.stringify({ accion: "abrir_app", valor: "amp", resumen: "Abrir Winamp" }) } }]
      });
    }
    return fake(url, op);
  };
  const post = async (b) => {
    const r = await api.onRequestPost({
      request: new Request(base + "/api/win95/foldphones", {
        method: "POST", headers: { cookie, Origin: base, "Content-Type": "application/json" }, body: JSON.stringify(b)
      }),
      env: e, fetchImpl: fIA
    });
    return { status: r.status, d: await r.json() };
  };
  await post({ navegador: "latido", equipo: "samsung-fold", cliente, pantalla: "752x835" });
  const rOrd = await post({ equipo: "samsung-fold", accion: "instruccion", valor: "Ábreme Winamp por favor" });
  assert.equal(rOrd.status, 202);
  assert.equal(rOrd.d.orden.ia.modelo, "grok-4.6");
  assert.equal(rOrd.d.orden.ia.accion, "abrir_app");
  assert.equal(rOrd.d.orden.ia.valor, "amp");
  const rec = await post({ navegador: "recoger", equipo: "samsung-fold", cliente });
  assert.equal(rec.d.ordenes[0].accion, "abrir_app");
  assert.equal(rec.d.ordenes[0].valor, "amp");
  await post({ navegador: "acuse", equipo: "samsung-fold", cliente, id: rOrd.d.orden.id, estado: "ejecutada" });
  const g = await (await api.onRequestGet({ request: new Request(base + "/api/win95/foldphones", { headers: { cookie } }), env: e, fetchImpl: fIA })).json();
  assert.match(g.ordenes[0].motivo, /IA \(grok-4\.6\): Abrir Winamp/);
  assert.equal(g.ordenes[0].estado, "ejecutada");
});
