import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PERSONAS, normalizarPersona, NOMBRES, PERSONA_INBOX } from "./chat-hilo-lib.mjs";
import * as hilo from "./functions/api/chat/hilo.js";
import * as saludApi from "./functions/api/chat/salud.js";
import * as sala from "./functions/api/chat/sala-comun.js";
import { juntar, lineaBandeja, bandoDe, destinatarios, validarTema } from "./icqgram-sala-lib.mjs";

function kvFalso() {
  const m = new Map();
  return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); }, m };
}
const TOKEN = "t".repeat(40);
const env = () => ({ RECORTE_KV: kvFalso(), CONSUMOS_LECTURAS_TOKEN: TOKEN, ADMIRA_TELEGRAM_PANEL_KEY: "k".repeat(30) });
const H = { "X-Council-Token": TOKEN };

test("murati y lasseter tienen hilo igual que los otros seis", async () => {
  for (const p of ["jobs", "wozniak", "disney", "lucas", "musk", "huang", "murati", "lasseter"]) assert.ok(PERSONAS.includes(p), p);
  assert.equal(normalizarPersona("Murati"), "murati");
  assert.equal(normalizarPersona("lasseter"), "lasseter");
  assert.equal(normalizarPersona("ive"), null);
  assert.equal(NOMBRES.murati, "Mira Murati");
  assert.equal(PERSONA_INBOX.lasseter, "Lasseter");
  const e = env();
  for (const p of ["murati", "lasseter"]) {
    const w = await hilo.onRequestPost({ request: new Request("https://www.admira.live/api/chat/hilo", { method: "POST", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify({ persona: p, rol: p, origen: "rutina", texto: "hola", msg_id: "resp-" + p }) }), env: e });
    assert.equal(w.status, 201, p);
    const g = await hilo.onRequestGet({ request: new Request("https://www.admira.live/api/chat/hilo?persona=" + p, { headers: H }), env: e, fetchImpl: async () => new Response("{}", { status: 404 }) });
    const d = await g.json();
    assert.equal(g.status, 200);
    assert.equal(d.turnos.length, 1);
    const s = await saludApi.onRequestGet({ request: new Request("https://www.admira.live/api/chat/salud?persona=" + p), env: e });
    const sd = await s.json();
    assert.equal(s.status, 200);
    assert.equal(sd.persona, p);
    assert.equal(sd.turnos, 1);
  }
  // los seis hilos de siempre siguen igual
  const j = await hilo.onRequestGet({ request: new Request("https://www.admira.live/api/chat/hilo?persona=jobs", { headers: H }), env: e, fetchImpl: async () => new Response("{}", { status: 404 }) });
  assert.equal((await j.json()).turnos.length, 0);
});

test("ICQGram: Murati y Lasseter sin sinChat, Ive sigue sin línea; sala común arriba", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /\{id:'c-murati',persona:'murati',name:'Mira Murati',cuenta:'actuales'\}/);
  assert.match(html, /\{id:'c-lasseter',persona:'lasseter',name:'John Lasseter',cuenta:'actuales'\}/);
  assert.match(html, /\{id:'c-ive',persona:'ive',name:'Jony Ive',cuenta:'actuales',sinChat:true\}/);
  assert.match(html, /Sala común/);
  assert.match(html, /Leyendas ↔ Actuales/);
  assert.match(html, /\/api\/chat\/sala-comun/);
  assert.match(html, /insertAdjacentHTML\('afterbegin',salaGrp\(\)\)/);
});

test("sala: solo mensajes consejero ↔ consejero, con bando, en orden cronológico junto a los temas de Carlos", () => {
  assert.equal(bandoDe("Jobs"), "leyendas");
  assert.equal(bandoDe("Elon Musk"), "actuales");
  assert.equal(lineaBandeja({ id: "a", de: "Neo", de_tipo: "agente", para: "Jobs", texto: "x", hora: "2026-12-01T10:00:00Z" }), null);
  const l = lineaBandeja({ id: "b", de: "Jobs", para: "Musk", texto: "hola Elon", hora: "2026-12-01T10:00:00Z" });
  assert.equal(l.de_bando, "leyendas");
  assert.equal(l.para_bando, "actuales");
  assert.equal(l.entre_bandos, true);
  assert.equal(l.hora, "1/12 11:00");
  const out = juntar(
    [{ id: "c", de: "Huang", para: "Disney", texto: "después", hora: "2026-12-03T10:00:00Z" }, { id: "b", de: "Jobs", para: "Musk", texto: "antes", hora: "2026-12-01T10:00:00Z" }],
    [{ id: "t1", texto: "tema", destino: "ambos", ts: "2026-12-02T10:00:00Z" }],
  );
  assert.deepEqual(out.map((x) => x.texto), ["antes", "tema", "después"]);
  assert.equal(out[1].para, "Todos"); assert.equal(out[1].de, "Carlos Silva");
  assert.equal(destinatarios("ambos").length, 8);
  assert.deepEqual(destinatarios("actuales").map((c) => c.inbox), ["Musk", "Huang", "Murati", "Lasseter"]);
  assert.equal(destinatarios("nadie").length, 0);
  assert.match(validarTema({ texto: "", msg_id: "abcd" }).error, /texto/);
  assert.match(validarTema({ texto: "x", destino: "otro", msg_id: "abcd" }).error, /destino/);
});

test("sala: privada sin sesión; GET junta bandeja y temas; POST entrega encargos al bando elegido", async () => {
  const e = env();
  const bandeja = { ok: true, mensajes: [
    { id: "m1", de: "Jobs", para: "Musk", texto: "hola desde leyendas", hora: "2026-12-01T10:00:00Z" },
    { id: "m2", de: "Trinity", de_tipo: "agente", para: "Murati", texto: "agente", hora: "2026-12-01T11:00:00Z" },
    { id: "m3", de: "Lasseter", para: "Disney", texto: "hola desde actuales", hora: "2026-12-01T12:00:00Z" },
  ] };
  const llamadas = [];
  const f = async (url, opts = {}) => {
    llamadas.push({ url: String(url), body: opts.body ? JSON.parse(opts.body) : null });
    if (String(url).includes("/consejero/mensajes")) return new Response(JSON.stringify(bandeja), { status: 200 });
    if (String(url).includes("bot-inbox")) return new Response(JSON.stringify({ ok: true, id: 1000 + llamadas.length }), { status: 200 });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  const sin = await sala.onRequestGet({ request: new Request("https://www.admira.live/api/chat/sala-comun"), env: e, fetchImpl: f });
  assert.equal(sin.status, 401);

  const p = await sala.onRequestPost({ request: new Request("https://www.admira.live/api/chat/sala-comun", { method: "POST", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify({ texto: "Tema común", destino: "actuales", msg_id: "sala-0001", canal: "win95" }) }), env: e, fetchImpl: f });
  const pd = await p.json();
  assert.equal(p.status, 201, JSON.stringify(pd));
  assert.equal(pd.entregados, 4);
  const destinos = llamadas.filter((c) => c.url.includes("bot-inbox")).map((c) => c.body.target_persona).sort();
  assert.deepEqual(destinos, ["Huang", "Lasseter", "Murati", "Musk"]);

  const dup = await sala.onRequestPost({ request: new Request("https://www.admira.live/api/chat/sala-comun", { method: "POST", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify({ texto: "Tema común", destino: "actuales", msg_id: "sala-0001" }) }), env: e, fetchImpl: f });
  assert.equal((await dup.json()).duplicado, true);

  const g = await sala.onRequestGet({ request: new Request("https://www.admira.live/api/chat/sala-comun", { headers: H }), env: e, fetchImpl: f });
  const gd = await g.json();
  assert.equal(g.status, 200);
  assert.deepEqual(gd.mensajes.map((m) => m.texto), ["hola desde leyendas", "hola desde actuales", "Tema común"]);
  assert.equal(gd.mensajes[2].tipo, "carlos");
  assert.equal(gd.mensajes[2].para, "Actuales");
});

function entornoSala() {
  const e = env();
  const bandeja = { ok: true, mensajes: [] };
  const inbox = {};
  const llamadas = [];
  const f = async (url, opts = {}) => {
    const u = String(url);
    llamadas.push({ url: u, body: opts.body ? JSON.parse(opts.body) : null });
    if (u.includes("/consejero/mensajes")) return new Response(JSON.stringify(bandeja), { status: 200 });
    const m = u.match(/bot-inbox\/(\d+)$/);
    if (m) { const it = inbox[m[1]]; return it ? new Response(JSON.stringify({ ok: true, item: it }), { status: 200 }) : new Response("{}", { status: 404 }); }
    if (u.includes("bot-inbox")) return new Response(JSON.stringify({ ok: true, id: 5000 + llamadas.filter((c) => c.url.endsWith("bot-inbox") || c.url.includes("bot-inbox")).length }), { status: 200 });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  return { e, f, llamadas, inbox };
}
const postSala = (body, headers = H) => new Request("https://www.admira.live/api/chat/sala-comun", { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) });
const getSala = (headers = H) => new Request("https://www.admira.live/api/chat/sala-comun", { headers });

test("sala: destino un consejero concreto solo le encarga y despierta a él; la línea dice Carlos Silva → nombre", async () => {
  const { e, f, llamadas } = entornoSala();
  const p = await sala.onRequestPost({ request: postSala({ texto: "Elon, ¿qué opinas?", destino: "musk", msg_id: "sala-musk-1", canal: "win95" }), env: e, fetchImpl: f });
  const pd = await p.json();
  assert.equal(p.status, 201, JSON.stringify(pd));
  assert.equal(pd.total, 1);
  assert.equal(pd.tema.de, "Carlos Silva");
  assert.equal(pd.tema.para, "Elon Musk");
  const inboxPosts = llamadas.filter((c) => c.url.includes("bot-inbox") && c.body);
  assert.deepEqual(inboxPosts.map((c) => c.body.target_persona), ["Musk"]);
  assert.match(inboxPosts[0].body.text, /grupo «Leyendas ↔ Actuales» de ICQGram con Carlos Silva/);
  assert.match(inboxPosts[0].body.text, /encargo_responder/);
  const despertares = llamadas.filter((c) => c.url.includes("/consejero/despertar"));
  assert.deepEqual(despertares.map((c) => c.body.persona), ["Musk"]);

  const { e: e2, f: f2, llamadas: l2 } = entornoSala();
  const p2 = await sala.onRequestPost({ request: postSala({ texto: "Leyendas, revisad esto", destino: "leyendas", msg_id: "sala-ley-1" }), env: e2, fetchImpl: f2 });
  assert.equal((await p2.json()).total, 4);
  assert.deepEqual(l2.filter((c) => c.url.includes("bot-inbox") && c.body).map((c) => c.body.target_persona).sort(), ["Disney", "Jobs", "Lucas", "Wozniak"]);

  const malo = await sala.onRequestPost({ request: postSala({ texto: "x", destino: "ive", msg_id: "sala-ive-1" }), env: e2, fetchImpl: f2 });
  assert.equal(malo.status, 400);
});

test("sala: respuesta directa de un consejero solo con token de máquina y aparece en orden", async () => {
  const { e, f } = entornoSala();
  await sala.onRequestPost({ request: postSala({ texto: "Tema para todos", destino: "ambos", msg_id: "sala-todos-1" }), env: e, fetchImpl: f });
  const sinToken = await sala.onRequestPost({ request: postSala({ tipo: "respuesta", persona: "jobs", texto: "hola", responde_a: "sala-todos-1" }, {}), env: e, fetchImpl: f });
  assert.equal(sinToken.status, 401);
  const r = await sala.onRequestPost({ request: postSala({ tipo: "respuesta", persona: "Mira Murati", texto: "De acuerdo, Carlos.", responde_a: "sala-todos-1", msg_id: "resp-mira-1" }), env: e, fetchImpl: f });
  const rd = await r.json();
  assert.equal(r.status, 201, JSON.stringify(rd));
  assert.equal(rd.respuesta.tipo, "respuesta");
  assert.equal(rd.respuesta.de, "Mira Murati");
  assert.equal(rd.respuesta.de_bando, "actuales");
  const dup = await sala.onRequestPost({ request: postSala({ tipo: "respuesta", persona: "murati", texto: "De acuerdo, Carlos.", responde_a: "sala-todos-1", msg_id: "resp-mira-1" }), env: e, fetchImpl: f });
  assert.equal((await dup.json()).duplicado, true);
  const g = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  assert.deepEqual(g.mensajes.map((m) => m.tipo), ["carlos", "respuesta"]);
  assert.equal(g.mensajes[1].responde_a, "c:sala-todos-1");
});

test("sala: la respuesta con la que un consejero cierra su encargo en bot-inbox se copia sola a la sala", async () => {
  const { e, f, inbox } = entornoSala();
  const p = await sala.onRequestPost({ request: postSala({ texto: "Jobs, ¿seguimos?", destino: "jobs", msg_id: "sala-jobs-1" }), env: e, fetchImpl: f });
  assert.equal(p.status, 201);
  const doc = JSON.parse(await e.RECORTE_KV.get("icqgram:sala:v1"));
  const enc = doc.temas[0].entregas[0].encargo;
  assert.ok(enc > 0);
  let g = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  assert.deepEqual(g.mensajes.map((m) => m.tipo), ["carlos"], "sin cerrar, todavía no hay respuesta");
  inbox[String(enc)] = { id: enc, status: "done", note: "Sí, Carlos, seguimos.", done_at: new Date().toISOString() };
  g = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  assert.deepEqual(g.mensajes.map((m) => m.tipo), ["carlos", "respuesta"]);
  assert.equal(g.mensajes[1].de, "Steve Jobs");
  assert.equal(g.mensajes[1].de_bando, "leyendas");
  assert.equal(g.mensajes[1].texto, "Sí, Carlos, seguimos.");
  assert.equal(g.mensajes[1].via, "bot-inbox");
  g = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  assert.equal(g.mensajes.filter((m) => m.tipo === "respuesta").length, 1, "no se duplica");
});

test("ICQGram: selector «Uno en concreto…», firma Carlos Silva y refresco rápido tras enviar", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /Uno en concreto…/);
  assert.match(html, /\['ambos','Todos'\]/);
  assert.match(html, /Carlos Silva → /);
  assert.match(html, /rapido\?1500:7000/);
});

test("sala: si el consejero contestó en su hilo 1:1 o cerró «terminado_sin_publicar», la respuesta también entra en el grupo", async () => {
  const { e, f, inbox } = entornoSala();
  await sala.onRequestPost({ request: postSala({ texto: "¿Qué hora es?", destino: "ambos", msg_id: "sala-hora-1" }), env: e, fetchImpl: f });
  const doc = JSON.parse(await e.RECORTE_KV.get("icqgram:sala:v1"));
  const enc = Object.fromEntries(doc.temas[0].entregas.map((x) => [x.persona, x.encargo]));
  await e.RECORTE_KV.put("chat:hilo:v1:jobs", JSON.stringify({ persona: "jobs", turnos: [{ id: "enc-" + enc.jobs + "-resp", rol: "jobs", origen: "rutina", texto: "Son las 21:35 en Madrid, Carlos.", ts: new Date().toISOString() }] }));
  inbox[String(enc.jobs)] = { id: enc.jobs, status: "terminado_sin_publicar" };
  inbox[String(enc.disney)] = { id: enc.disney, status: "terminado_sin_publicar", note: "Buenas noches, Carlos." };
  const g = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  const resp = g.mensajes.filter((m) => m.tipo === "respuesta");
  assert.deepEqual(resp.map((m) => [m.de, m.texto, m.via]).sort(), [["Steve Jobs", "Son las 21:35 en Madrid, Carlos.", "hilo"], ["Walt Disney", "Buenas noches, Carlos.", "bot-inbox"]].sort());
  const g2 = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  assert.equal(g2.mensajes.filter((m) => m.tipo === "respuesta").length, 2, "no se duplica");
});

test("sala: cada encargo pide entrega nativa al Grok Bot del consejero (grokbot:true), para que Lasseter no acabe en Cypher · grokbotbox", async () => {
  const { e, f, llamadas } = entornoSala();
  const p = await sala.onRequestPost({ request: postSala({ texto: "Todos, decid vuestro nombre", destino: "ambos", msg_id: "sala-nativo-1" }), env: e, fetchImpl: f });
  assert.equal(p.status, 201);
  const posts = llamadas.filter((c) => c.url.includes("bot-inbox") && c.body);
  assert.deepEqual(posts.map((c) => c.body.target_persona).sort(), ["Disney", "Huang", "Jobs", "Lasseter", "Lucas", "Murati", "Musk", "Wozniak"]);
  for (const c of posts) {
    assert.equal(c.body.grokbot, true, c.body.target_persona);
    assert.equal(c.body.target_machine, "grokbot", c.body.target_persona);
  }
  const las = llamadas.filter((c) => c.url.includes("/consejero/despertar")).map((c) => c.body.persona);
  assert.ok(las.includes("Lasseter"), "se despierta a Lasseter");
  assert.ok(!las.includes("Cypher"), "nunca a Cypher");

  const { e: e2, f: f2, llamadas: l2 } = entornoSala();
  const p2 = await sala.onRequestPost({ request: postSala({ texto: "John, ¿nos cuentas?", destino: "lasseter", msg_id: "sala-nativo-las" }), env: e2, fetchImpl: f2 });
  assert.equal(p2.status, 201);
  const solo = l2.filter((c) => c.url.includes("bot-inbox") && c.body);
  assert.equal(solo.length, 1);
  assert.equal(solo[0].body.target_persona, "Lasseter");
  assert.equal(solo[0].body.grokbot, true);
});

test("sala: si el bot-inbox devuelve el encargo desviado al sustituto (Cypher), esa entrega no cuenta como entregada", async () => {
  const e = env();
  const f = async (url, opts = {}) => {
    const u = String(url);
    if (u.includes("bot-inbox") && opts.body) {
      const b = JSON.parse(opts.body);
      if (b.target_persona === "Lasseter") return new Response(JSON.stringify({ ok: true, id: 8451, grokbot: false, atiende: "Cypher · grokbotbox" }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, id: 9000 }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, mensajes: [] }), { status: 200 });
  };
  const p = await sala.onRequestPost({ request: postSala({ texto: "Actuales, hola", destino: "actuales", msg_id: "sala-desvio-1" }), env: e, fetchImpl: f });
  const d = await p.json();
  assert.equal(d.entregados, 3);
  assert.equal(d.total, 4);
  const ent = d.tema && d.tema.entregas ? d.tema.entregas.find((x) => x.persona === "lasseter") : null;
  if (ent) { assert.equal(ent.entrega, "error"); assert.match(ent.detalle, /Cypher/); }
});
