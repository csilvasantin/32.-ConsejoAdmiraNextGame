import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as webhook from "./functions/api/telegram/icqgram.js";
import * as sync from "./functions/api/telegram/icqgram-sync.js";
import { sincronizarTelegram } from "./telegram-icqgram-lib.mjs";
import { perfilConsejo, respuestaEdad, esPreguntaEdad, PERFILES_CONSEJO } from "./consejo-perfiles-lib.mjs";
import { fichaDe } from "./consejo-sillas-lib.mjs";
import { systemPrompt } from "./consejo-ask-lib.mjs";
const SECRETO = "s".repeat(64), CRON = "c".repeat(64), CARLOS = 111111;
const TOKEN = "999999:token-falso-solo-para-pruebas";
const ACT = { id: -1001, type: "supergroup", title: "Consejo · Actuales" };
const LEY = { id: -1002, type: "group", title: "Consejo · Leyendas" };
function entorno() {
  const m = new Map();
  let writes = 0;
  const metadata = new Map();
  const store = {
    get: async (k) => m.has(k) ? m.get(k) : null,
    put: async (k, v, opts) => { writes++; m.set(k, String(v)); metadata.set(k, opts && opts.metadata); },
    delete: async (k) => { m.delete(k); metadata.delete(k); },
    list: async ({ prefix = "" } = {}) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name, metadata: metadata.get(name) })), list_complete: true }),
  };
  const env = { RECORTE_KV: store, ICQGRAM_TELEGRAM_BOT_TOKEN: TOKEN, ICQGRAM_TELEGRAM_WEBHOOK_SECRET: SECRETO, ICQGRAM_TELEGRAM_USER_ID: String(CARLOS), ICQGRAM_TELEGRAM_CRON_SECRET: CRON, ADMIRA_TELEGRAM_PANEL_KEY: "k".repeat(30), CONSUMOS_LECTURAS_TOKEN: "m".repeat(40) };
  const estado = { env, m, enviados: [], encargos: new Map(), miembros: new Map(), fallarEnvio: false, update: 100, mid: 500, get writes() { return writes; } };
  estado.f = async (url, opts = {}) => {
    const u = String(url), body = opts.body ? (opts.body instanceof FormData ? null : JSON.parse(opts.body)) : null;
    const json = (d, status = 200) => new Response(JSON.stringify(d), { status });
    if (u.startsWith("https://api.telegram.org/bot" + TOKEN + "/")) {
      const metodo = u.split("/").pop();
      if (metodo === "getChatMemberCount") return json({ ok: true, result: estado.miembros.get(String(body.chat_id)) || 2 });
      if (metodo === "getChatMember") {
        return json({ ok: true, result: { status: "member" } });
      }
      if (metodo === "sendPhoto") {
        if (estado.fallarEnvio) return json({ ok: false, error_code: 500 }, 500);
        const id = ++estado.mid;
        let data;
        if (opts.body instanceof FormData) {
          data = Object.fromEntries([...opts.body.entries()].filter(([k]) => k !== "photo"));
          if (data.reply_parameters) data.reply_parameters = JSON.parse(data.reply_parameters);
          if (data.caption_entities) data.caption_entities = JSON.parse(data.caption_entities);
          data.foto = opts.body.get("photo").type;
        } else {
          data = { ...body, cache: true };
        }
        const file_id = "archivo-" + data.caption.split(":")[0];
        estado.enviados.push({ ...data, text: data.caption, message_id: id });
        return json({ ok: true, result: { message_id: id, photo: [{ file_id }] } });
      }
      if (metodo === "sendMessage") {
        if (estado.fallarEnvio && !/^(Enviado|Mensaje en cola)/.test(body.text)) return json({ ok: false, error_code: 500 }, 500);
        const id = ++estado.mid;
        estado.enviados.push({ ...body, message_id: id });
        return json({ ok: true, result: { message_id: id } });
      }
    }
    if (u === "https://bot.yokup.com/api/bot-inbox" && opts.method === "POST") {
      const id = 1000 + estado.encargos.size;
      estado.encargos.set(id, { id, ...body, status: "pending" });
      return json({ ok: true, id });
    }
    if (u.startsWith("https://bot.yokup.com/api/bot-inbox/")) {
      const item = estado.encargos.get(Number(u.split("/").pop()));
      return item ? json({ item }) : json({}, 404);
    }
    if (u.includes("/consejero/mensajes")) return json({ ok: true, mensajes: [] });
    return json({ ok: true });
  };
  estado.send = async (text, { from = CARLOS, chat = null, secret = SECRETO, extra = {}, update_id, context, header = true } = {}) => {
    const id = update_id || ++estado.update;
    const c = chat || { id: from, type: "private" };
    const headers = { "content-type": "application/json" };
    if (header) headers["X-Telegram-Bot-Api-Secret-Token"] = secret;
    const request = new Request("https://www.admira.live/api/telegram/icqgram", {
      method: "POST", headers,
      body: JSON.stringify({ update_id: id, message: { message_id: id + 1000, from: { id: from, is_bot: false }, chat: c, text, ...extra } }),
    });
    return webhook.onRequest({ request, env, fetchImpl: estado.f, context });
  };
  estado.sync = (token = CRON) => sync.onRequest({ request: new Request("https://www.admira.live/api/telegram/icqgram-sync", { method: "POST", headers: { authorization: "Bearer " + token } }), env, fetchImpl: estado.f });
  estado.libera = () => {
    for (const k of ["icqgram:sala:v1", "icqgram:sala:deepagents:v1"]) {
      if (!m.has(k)) continue;
      const d = JSON.parse(m.get(k));
      for (const t of d.temas) t.ts = new Date(Date.now() - 30000).toISOString();
      m.set(k, JSON.stringify(d));
    }
  };
  estado.doc = (k = "icqgram:sala:v1") => JSON.parse(m.get(k) || '{"temas":[],"respuestas":[]}');
  return estado;
}

import { estadoPuente } from "./telegram-icqgram-estado.mjs";

function r2falso() {
  const m = new Map();
  let n = 0;
  const tick = () => new Promise((r) => setImmediate(r));
  return {
    m,
    async get(k) { await tick(); const o=m.get(k); return o ? { etag:o.etag, text:async()=>o.v } : null; },
    async put(k,v,opts={}) {
      await tick();
      const old=m.get(k), c=opts.onlyIf;
      if(c instanceof Headers) {
        if(c.get("If-None-Match")==="*" && old) return null;
      } else if(c && c.etagMatches && (!old || old.etag!==c.etagMatches)) return null;
      const o={v:String(v),etag:String(++n),customMetadata:opts.customMetadata||{}};
      m.set(k,o);
      return {etag:o.etag};
    },
    async delete(k){await tick();m.delete(k);},
    async list({prefix="",cursor}={}) {
      await tick();
      const keys=[...m.keys()].filter(k=>k.startsWith(prefix)).sort();
      const start=Number(cursor||0), page=keys.slice(start,start+7);
      return {objects:page.map(key=>({key,customMetadata:m.get(key).customMetadata})),truncated:start+7<keys.length,cursor:String(start+7)};
    }
  };
}
function conR2() {
 const e=entorno();
 e.r2=r2falso();
 e.env.OJOS_R2=e.r2;
 e.env.ICQGRAM_TEST_SIN_ESPERA=true;
 return e;
}
function separar(e) {
 // Otro aislado comparte almacenamiento, pero no la cola en memoria.
 const kv2={...e.env.RECORTE_KV};
 const otro={...e.env,RECORTE_KV:kv2};
 return otro;
}
function actualizarEdad(e,ms=120000) {
 const d=e.doc();
 for(const t of d.temas)t.ts=new Date(Date.now()-ms).toISOString();
 e.m.set("icqgram:sala:v1",JSON.stringify(d));
}
const retratos=(e)=>e.enviados.filter(x=>x.foto||x.cache);

test("R2: mensajes simultáneos de Actuales y Leyendas y sincronizaciones no pierden conversaciones",async()=>{
 const e=conR2();
 const other=separar(e);
 function enviar(text,chat,id,env) {
   const request=new Request("https://www.admira.live/api/telegram/icqgram",{
     method:"POST",headers:{"X-Telegram-Bot-Api-Secret-Token":SECRETO,"content-type":"application/json"},
     body:JSON.stringify({update_id:id,message:{message_id:id+1000,from:{id:CARLOS},chat,text}})
   });
   return webhook.onRequest({request,env,fetchImpl:e.f});
 }
 await Promise.all([
   enviar("Primera pregunta",ACT,201,e.env),
   enviar("Segunda pregunta",LEY,202,other),
   enviar("Segunda pregunta",LEY,202,other),
   sincronizarTelegram(separar(e),e.f)
 ]);
 await e.sync();
 e.libera();
 await e.sync();
 assert.deepEqual(e.doc().temas.map(t=>t.id).sort(),["tg-201","tg-202"]);
 assert.equal(e.encargos.size,9);

 // Aunque se pierda el índice de una conversación, se recupera desde la sala.
 e.r2.m.delete("_icqgram-telegram/activo:tg-202");
 for(const x of e.encargos.values()){x.status="done";x.note="Respuesta real de "+x.target_persona;}
 await Promise.all([e.sync(),sincronizarTelegram(separar(e),e.f),e.sync()]);
 await e.sync();
 assert.equal(retratos(e).length,9);
 assert.equal(retratos(e).filter(x=>String(x.chat_id)===String(LEY.id)).length,4);
 const cola=await estadoPuente(e.env).list("cola:");
 assert.equal(cola.length,0);
});

test("R2: la respuesta real tardía se envía una vez con retrato después de la automática",async()=>{
 const e=conR2();
 await e.send("/a Musk hola",{chat:ACT});
 actualizarEdad(e);
 await sincronizarTelegram(e.env,e.f,async()=>({content:"Respuesta provisional."}));
 assert.equal(retratos(e).length,1);
 const x=[...e.encargos.values()][0];
 x.status="done";x.note="Tengo 55 años: nací el 28 de junio de 1971.";
 await Promise.all([e.sync(),sincronizarTelegram(separar(e),e.f)]);
 await e.sync();
 const out=retratos(e);
 assert.equal(out.length,2);
 assert.match(out[1].text,/Tengo 55 años/);
 assert.match(out[1].text,/Respuesta propia de Elon Musk/);
 assert.ok(out[1].foto||out[1].cache);
 assert.equal(e.doc().respuestas.length,2);
});

test("preguntas de edad reciben edades correctas en español, catalán e inglés",async()=>{
 const e=conR2();
 const hoy=new Date("2026-12-30T21:16:00Z");
 const edades={"Steve Jobs":71,"Steve Wozniak":76,"Walt Disney":125,"George Lucas":82,"Elon Musk":55,"Jensen Huang":63,"Mira Murati":38,"John Lasseter":69,"Jony Ive":59,"Warren Buffett":96,"Dieter Rams":94,"Ryan Reynolds":50};
 for(const [n,v] of Object.entries(edades))assert.equal(perfilConsejo(n,hoy).edad,v,n);
 assert.match(respuestaEdad("Steve Jobs","",hoy),/Morí con 56 años.*hoy tendría 71/);
 assert.match(respuestaEdad("Walt Disney","",hoy),/Morí con 65 años.*hoy tendría 125/);
 assert.match(respuestaEdad("Mira Murati","how old are you?",hoy),/38 years old/);
 assert.match(respuestaEdad("Jony Ive","quants anys tens?",hoy),/Tinc 59 anys/);
 assert.equal(perfilConsejo("Mira Murati",new Date("2026-12-15T12:00:00Z")).edad,37);
 assert.equal(perfilConsejo("Mira Murati",new Date("2026-12-15T23:30:00Z")).edad,38);
 assert.equal(esPreguntaEdad("¿Cuántos años tiene Admira?"),false);
 assert.equal(esPreguntaEdad("¿Qué lanzamos esta semana?"),false);
 await e.send("¿Cuántos años tenéis cada uno?",{chat:ACT});
 actualizarEdad(e);
 await sincronizarTelegram(e.env,e.f,async()=>{throw new Error("No debe llamar al modelo");});
 const out=retratos(e);
 assert.equal(out.length,5);
 for(const [n,v] of [["Elon Musk",55],["Jensen Huang",63],["Mira Murati",38],["John Lasseter",69],["Jony Ive",59]]) {
   const esperado=perfilConsejo(n).edad;
   const x=out.find(o=>o.text.startsWith(n+":"));
   assert.ok(x,n);
   assert.match(x.text,new RegExp("Tengo "+esperado+" años"));
   assert.match(x.text,/Respuesta automática de admira.live/);
 }
 const ficha=fichaDe("murati","coetaneos");
 const prompt=systemPrompt(ficha);
 assert.match(prompt,/1988/);
 assert.match(prompt,/Thinking Machines Lab/);
 assert.match(prompt,/COO/);
 const h=readFileSync(new URL("./consejero.html",import.meta.url),"utf8");
 for(const p of Object.values(PERFILES_CONSEJO))for(const b of p.bio)assert.ok(h.includes(JSON.stringify(b).slice(1,-1)),b);
});

test("R2: recuperar solo las cuatro respuestas de Leyendas y la tardía de Elon, sin duplicados",async()=>{
 const e=conR2();
 const t1={id:"tg-948182545",texto:"¿Cuántos años tenéis cada uno?",destino:"leyendas",ts:new Date(Date.now()-600000).toISOString(),canal:"telegram",entrega:"entregado",
 telegram:{chat_id:"-5284350860",user_id:String(CARLOS),message_id:42,privado:false},
 entregas:[["jobs",8647],["wozniak",8644],["disney",8645],["lucas",8646]].map(([persona,encargo])=>({persona,encargo,entrega:"entregado"}))};
 const t2={id:"tg-948182544",texto:"¿Cuántos años tenéis cada uno?",destino:"actuales",ts:new Date(Date.now()-640000).toISOString(),canal:"telegram",entrega:"entregado",
 telegram:{chat_id:"-5386178456",user_id:String(CARLOS),message_id:39,privado:false},
 entregas:[["musk",8638],["murati",8640]].map(([persona,encargo])=>({persona,encargo,entrega:"entregado"}))};
 const auto=["musk","murati"].map((persona,i)=>({id:"tg-"+t2.id+"-"+persona+"-respaldo",persona,texto:"No lo sé.",responde_a:t2.id,via:"cloudflare-respaldo",encargo:8638+i*2}));
 for(const [id,note] of [[8647,"71 años. · Para marcar el encargo como hecho hace falta un PR."],[8644,"76 años."],[8645,"65 años."],[8646,"82 años."],[8638,"55 años."],[8640,"38 años."]])e.encargos.set(id,{id,status:"done",note});
 await e.env.RECORTE_KV.put("icqgram:sala:v1",JSON.stringify({temas:[t2,t1],respuestas:auto}));
 await e.env.RECORTE_KV.put("icqgram:telegram:enviado:"+t2.id,JSON.stringify(Object.fromEntries(auto.map(r=>[r.persona,{id:r.id,ts:Date.now()}]))));
 await e.sync();await e.sync();
 const out=retratos(e);
 assert.equal(out.length,5,JSON.stringify(out));
 assert.equal(out.filter(x=>String(x.chat_id)==="-5284350860"&&x.reply_parameters.message_id===42).length,4);
 assert.equal(out.filter(x=>String(x.chat_id)==="-5386178456"&&x.reply_parameters.message_id===39).length,1);
 assert.ok(out.every(x=>!x.text.includes("Para marcar el encargo")));
 assert.ok(out.every(x=>!x.text.includes("38 años")));
});

test("migra la cola y las conversaciones activas de la versión anterior",async()=>{
 const e=entorno();
 await e.send("Mensaje anterior",{chat:ACT});
 const st=estadoPuente(e.env);
 const a=(await st.list("activo:"));
 const activo=await st.get(a[0].key);
 await st.delete(a[0].key);
 await st.delete("migracion");
 await e.env.RECORTE_KV.put("icqgram:telegram:activos",JSON.stringify([activo]));
 const enc=[...e.encargos.values()][0];enc.status="done";enc.note="Sigo aquí";
 await e.sync();await e.sync();
 assert.equal(e.enviados.filter(x=>x.text.includes("Sigo aquí")).length,1);
});
