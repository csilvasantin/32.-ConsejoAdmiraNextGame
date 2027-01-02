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
  assert.equal(normalizarPersona("ive"), "ive"); // hilo 1:1 propio desde el 02-01-2027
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
  assert.match(html, /\{id:'c-ive',persona:'ive',name:'Jony Ive',cuenta:'actuales'\}/);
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
  assert.equal(destinatarios("ambos").length, 9);
  assert.deepEqual(destinatarios("actuales").map((c) => c.inbox), ["Musk", "Huang", "Murati", "Lasseter", "Ive"]);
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
  assert.equal(pd.entregados, 5);
  const destinos = llamadas.filter((c) => c.url.includes("bot-inbox")).map((c) => c.body.target_persona).sort();
  assert.deepEqual(destinos, ["Huang", "Ive", "Lasseter", "Murati", "Musk"]);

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

  // Desde el 28-12-2026 Jony Ive sí está en la sala: «ive» le encarga solo a él.
  const { e: e3, f: f3 } = entornoSala();
  const ive = await sala.onRequestPost({ request: postSala({ texto: "Jony, ¿qué opinas?", destino: "ive", msg_id: "sala-ive-1" }), env: e3, fetchImpl: f3 });
  assert.equal(ive.status, 201);
  assert.equal((await ive.json()).tema.para, "Jony Ive");
  const malo = await sala.onRequestPost({ request: postSala({ texto: "x", destino: "nadie", msg_id: "sala-nadie-1" }), env: e2, fetchImpl: f2 });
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
  assert.deepEqual(posts.map((c) => c.body.target_persona).sort(), ["Disney", "Huang", "Ive", "Jobs", "Lasseter", "Lucas", "Murati", "Musk", "Wozniak"]);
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
  assert.equal(d.entregados, 4);
  assert.equal(d.total, 5);
  const ent = d.tema && d.tema.entregas ? d.tema.entregas.find((x) => x.persona === "lasseter") : null;
  if (ent) { assert.equal(ent.entrega, "error"); assert.match(ent.detalle, /Cypher/); }
});

// ── Carlos, 28-12-2026: Jony Ive en Actuales, DeepAgents con botón propio (fuera de «Todos») y aviso del PR fuera de la sala ──
import { BANDOS, respuestaDeEncargo, limpiarAvisoPublicacion, maquinaDeepAgent, MAX_SYNC_SALA, textoEncargoSala, bandoDePersona } from "./icqgram-sala-lib.mjs";

const AHORA_S = Math.floor(Date.now() / 1000);
function entornoDeep(presencia) {
  const base = entornoSala();
  const f = async (url, opts = {}) => {
    if (String(url).includes("/api/presence")) {
      base.llamadas.push({ url: String(url), body: null });
      if (presencia === "falla") return new Response("no", { status: 503 });
      return new Response(JSON.stringify({ ok: true, presence: presencia || [] }), { status: 200 });
    }
    return base.f(url, opts);
  };
  return { ...base, f };
}

test("sala: Jony Ive está en Actuales y en Todos; Todos son los 9 consejeros y ningún DeepAgent", () => {
  assert.ok(BANDOS.actuales.some((c) => c.persona === "ive"));
  assert.deepEqual(destinatarios("todos").map((c) => c.inbox), ["Jobs", "Wozniak", "Disney", "Lucas", "Musk", "Huang", "Murati", "Lasseter", "Ive"]);
  assert.deepEqual(destinatarios("ambos").map((c) => c.inbox), destinatarios("todos").map((c) => c.inbox));
  for (const d of ["neo", "trinity", "morfeo", "oraculo"]) assert.ok(!destinatarios("todos").some((c) => c.persona === d), d + " no va en Todos");
  assert.equal(bandoDePersona("ive"), "actuales");
});

test("sala: el destino DeepAgents encarga solo a Neo, Trinity, Morfeo y Oráculo, en su máquina y sin grokbot ni despertar", async () => {
  assert.deepEqual(destinatarios("deepagents").map((c) => c.inbox), ["Neo", "Trinity", "Morfeo", "Oraculo"]);
  const presencia = [
    { persona: "Neo", machine: "MacStudio", updated: AHORA_S - 40000 },          // viejo: no cuenta
    { persona: "NeoMBP14", machine: "MacBookProNegro14", updated: AHORA_S - 120 }, // alias de Neo, fresco
    { persona: "Trinity", machine: "AdmiraNeXT01", updated: AHORA_S - 60 },
    { persona: "Morfeo", machine: "MacMini", updated: AHORA_S - 10 },
  ];
  const { e, f, llamadas } = entornoDeep(presencia);
  const p = await sala.onRequestPost({ request: postSala({ texto: "DeepAgents, ¿qué tal?", destino: "deepagents", msg_id: "sala-deep-1" }), env: e, fetchImpl: f });
  const pd = await p.json();
  assert.equal(p.status, 201, JSON.stringify(pd));
  assert.equal(pd.total, 4);
  assert.equal(pd.tema.para, "DeepAgents");
  const posts = llamadas.filter((c) => c.url.includes("bot-inbox") && c.body);
  const por = Object.fromEntries(posts.map((c) => [c.body.target_persona, c.body]));
  assert.deepEqual(Object.keys(por).sort(), ["Morfeo", "Neo", "Oraculo", "Trinity"]);
  assert.equal(por.Neo.target_machine, "macbookpronegro14");
  assert.equal(por.Trinity.target_machine, "admiranext01");
  assert.equal(por.Morfeo.target_machine, "macmini");
  assert.equal(por.Oraculo.target_machine, "macmini", "sin latido fresco: su casa");
  for (const b of Object.values(por)) {
    assert.equal(b.grokbot, undefined, b.target_persona);
    assert.notEqual(b.target_machine, "grokbot");
    assert.equal(b.materialize_mission, false);
    assert.match(b.text, /\(DeepAgent\)/);
    assert.match(b.text, /publica=false/);
  }
  assert.equal(llamadas.filter((c) => c.url.includes("/consejero/despertar")).length, 0, "los DeepAgents no se despiertan por webhook de consejero");
});

test("sala: un DeepAgent en concreto; si la presencia falla, va a su equipo de casa; Todos no les encarga", async () => {
  const { e, f, llamadas } = entornoDeep("falla");
  const p = await sala.onRequestPost({ request: postSala({ texto: "Neo, ¿nos cuentas?", destino: "neo", msg_id: "sala-neo-1" }), env: e, fetchImpl: f });
  const pd = await p.json();
  assert.equal(p.status, 201, JSON.stringify(pd));
  assert.equal(pd.total, 1);
  assert.equal(pd.tema.para, "Neo");
  const posts = llamadas.filter((c) => c.url.includes("bot-inbox") && c.body);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].body.target_persona, "Neo");
  assert.equal(posts[0].body.target_machine, "macstudio");
  assert.equal(posts[0].body.grokbot, undefined);

  const t = entornoDeep([]);
  const p2 = await sala.onRequestPost({ request: postSala({ texto: "Todos los consejeros", destino: "ambos", msg_id: "sala-todos-deep" }), env: t.e, fetchImpl: t.f });
  assert.equal((await p2.json()).total, 9);
  const todos = t.llamadas.filter((c) => c.url.includes("bot-inbox") && c.body);
  assert.ok(todos.every((c) => c.body.grokbot === true && c.body.target_machine === "grokbot"));
  assert.ok(!todos.some((c) => ["Neo", "Trinity", "Morfeo", "Oraculo"].includes(c.body.target_persona)));
  assert.ok(todos.some((c) => c.body.target_persona === "Ive"));
  assert.equal(t.llamadas.filter((c) => c.url.includes("/api/presence")).length, 0, "Todos no consulta la presencia de la flota");
  assert.equal(t.llamadas.filter((c) => c.url.includes("/consejero/despertar")).length, 9);

  assert.equal(maquinaDeepAgent("trinity", [], Date.now()), "macstudio");
  assert.equal(MAX_SYNC_SALA, 24);
  assert.equal(textoEncargoSala({ texto: "hola", destino: "ive", id: "x" }, BANDOS.actuales.find((c) => c.persona === "ive")).includes("(Actuales)"), true);
});

test("sala: la respuesta de un DeepAgent que cierra su encargo aparece en la sala como DeepAgent", async () => {
  const { e, f, inbox } = entornoDeep([]);
  await sala.onRequestPost({ request: postSala({ texto: "Oráculo, ¿hora?", destino: "oraculo", msg_id: "sala-ora-1" }), env: e, fetchImpl: f });
  const doc = JSON.parse(await e.RECORTE_KV.get("icqgram:sala:v1"));
  const enc = doc.temas[0].entregas[0].encargo;
  inbox[String(enc)] = { id: enc, status: "done", note: "En Madrid son las 11:10.", done_at: new Date().toISOString() };
  const g = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  const r = g.mensajes.find((m) => m.tipo === "respuesta");
  assert.ok(r, JSON.stringify(g.mensajes));
  assert.equal(r.de, "Oráculo");
  assert.equal(r.de_bando, "deepagents");
});

test("sala: el aviso de la guardia de publicación no sale en el mensaje del consejero", async () => {
  const aviso = " · Para marcar el encargo como hecho hace falta la URL del PR ya mergeado (por ejemplo https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/639) y el sello vivo de /version.json que incluye ese commit (el de Inicio → Ayuda, p. ej. v.30.11.2026.r385.11:25). Queda como «terminado sin publicar» (en rojo en la Bandeja y en ICQGram) hasta que esté en la versión en vivo. Si este encargo no publica código, cierra con publica=false y una nota.";
  assert.equal(limpiarAvisoPublicacion("Soy Walt Disney. Nací el 5 de diciembre de 1901, en Chicago." + aviso), "Soy Walt Disney. Nací el 5 de diciembre de 1901, en Chicago.");
  assert.equal(limpiarAvisoPublicacion("Hola · quedamos luego"), "Hola · quedamos luego");
  const r = respuestaDeEncargo("disney", "t1", { id: 8466, status: "terminado_sin_publicar", note: "Soy Walt Disney. Nací el 5 de diciembre de 1901, en Chicago." + aviso });
  assert.equal(r.texto, "Soy Walt Disney. Nací el 5 de diciembre de 1901, en Chicago.");

  const { e, f, inbox } = entornoSala();
  await sala.onRequestPost({ request: postSala({ texto: "¿Cuándo naciste?", destino: "disney", msg_id: "sala-disney-aviso" }), env: e, fetchImpl: f });
  const doc = JSON.parse(await e.RECORTE_KV.get("icqgram:sala:v1"));
  const enc = doc.temas[0].entregas[0].encargo;
  inbox[String(enc)] = { id: enc, status: "terminado_sin_publicar", note: "Soy Walt Disney. Nací el 5 de diciembre de 1901, en Chicago." + aviso, done_at: new Date().toISOString() };
  const g = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  const resp = g.mensajes.find((m) => m.tipo === "respuesta");
  assert.equal(resp.texto, "Soy Walt Disney. Nací el 5 de diciembre de 1901, en Chicago.");
  // Una respuesta ya guardada antes del arreglo también se limpia al leerla.
  const guardado = JSON.parse(await e.RECORTE_KV.get("icqgram:sala:v1"));
  guardado.respuestas[0].texto += aviso;
  await e.RECORTE_KV.put("icqgram:sala:v1", JSON.stringify(guardado));
  const g2 = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  assert.equal(g2.mensajes.find((m) => m.tipo === "respuesta").texto, "Soy Walt Disney. Nací el 5 de diciembre de 1901, en Chicago.");
});

test("ICQGram: botón DeepAgents y Jony Ive + DeepAgents en «Uno en concreto…»", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.ok(html.includes("(salaEsDeep()?[['deepagents','Todos']]:[['ambos','Todos'],['leyendas','Leyendas'],['actuales','Actuales']])"));
  for (const o of ["['ive','Jony Ive']", "['neo','Neo']", "['trinity','Trinity']", "['morfeo','Morfeo']", "['oraculo','Oráculo']"]) assert.ok(html.includes(o), o);
  assert.match(html, /b==='deepagents'\?'DeepAgent'/);
});

// ── Carlos (t1403u, 28-12-2026): «Leyenda 1/4», «Actual 2/5» en las respuestas a envíos de grupo ──
const CLAVE_SALA_T = "icqgram:sala:v1";
async function cerrarTodos(e, inbox, temaIdx, notas = {}) {
  const doc = JSON.parse(await e.RECORTE_KV.get(CLAVE_SALA_T));
  const base = Date.parse("2026-12-28T10:40:00Z");
  doc.temas[temaIdx].entregas.forEach((x, i) => {
    const orden = notas[x.persona] ?? i;
    inbox[String(x.encargo)] = { id: x.encargo, status: "done", note: "Respuesta de " + x.persona, done_at: new Date(base + orden * 1000).toISOString() };
  });
}
const marcas = (g) => g.mensajes.filter((m) => m.tipo === "respuesta").map((m) => m.de + ":" + (m.bando_pos ? m.bando_pos + "/" + m.bando_total : "-"));

test("sala: en «Todos» cada respuesta lleva su puesto dentro de su bando (Leyenda x/4, Actual x/5)", async () => {
  const { e, f, inbox } = entornoSala();
  await sala.onRequestPost({ request: postSala({ texto: "donde nacisteis?", destino: "ambos", msg_id: "sala-pos-todos" }), env: e, fetchImpl: f });
  // Orden de respuesta: Jobs, Musk, Disney, Ive, Wozniak, Lasseter, Lucas, Huang, Murati
  await cerrarTodos(e, inbox, 0, { jobs: 0, musk: 1, disney: 2, ive: 3, wozniak: 4, lasseter: 5, lucas: 6, huang: 7, murati: 8 });
  const g = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  assert.deepEqual(marcas(g), ["Steve Jobs:1/4", "Elon Musk:1/5", "Walt Disney:2/4", "Jony Ive:2/5", "Steve Wozniak:3/4", "John Lasseter:3/5", "George Lucas:4/4", "Jensen Huang:4/5", "Mira Murati:5/5"]);
});

test("sala: en «DeepAgents» las respuestas van x/4, y en «Uno en concreto…» no hay x/n", async () => {
  const d = entornoDeep([]);
  await sala.onRequestPost({ request: postSala({ texto: "DeepAgents, hola", destino: "deepagents", msg_id: "sala-pos-deep" }), env: d.e, fetchImpl: d.f });
  await cerrarTodos(d.e, d.inbox, 0, { trinity: 0, neo: 1, oraculo: 2, morfeo: 3 });
  const gd = await (await sala.onRequestGet({ request: getSala(), env: d.e, fetchImpl: d.f })).json();
  assert.deepEqual(marcas(gd), ["Trinity:1/4", "Neo:2/4", "Oráculo:3/4", "Morfeo:4/4"]);

  const u = entornoSala();
  await sala.onRequestPost({ request: postSala({ texto: "Elon, ¿qué opinas?", destino: "musk", msg_id: "sala-pos-uno" }), env: u.e, fetchImpl: u.f });
  await cerrarTodos(u.e, u.inbox, 0);
  const gu = await (await sala.onRequestGet({ request: getSala(), env: u.e, fetchImpl: u.f })).json();
  assert.deepEqual(marcas(gu), ["Elon Musk:-"]);
});

test("sala: el puesto por bando también sale en mensajes antiguos guardados sin entregas", async () => {
  const { e, f } = entornoSala();
  await e.RECORTE_KV.put(CLAVE_SALA_T, JSON.stringify({
    temas: [{ id: "viejo-1", texto: "hola", destino: "ambos", ts: "2026-12-27T20:00:00Z" }, { id: "viejo-2", texto: "hola", destino: "jobs", ts: "2026-12-27T20:10:00Z" }],
    respuestas: [
      { id: "rv1", persona: "jobs", texto: "a", responde_a: "viejo-1", ts: "2026-12-27T20:01:00Z" },
      { id: "rv2", persona: "musk", texto: "b", responde_a: "viejo-1", ts: "2026-12-27T20:02:00Z" },
      { id: "rv3", persona: "lucas", texto: "c", responde_a: "viejo-1", ts: "2026-12-27T20:03:00Z" },
      { id: "rv4", persona: "jobs", texto: "d", responde_a: "viejo-2", ts: "2026-12-27T20:11:00Z" },
    ],
  }));
  const g = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  assert.deepEqual(marcas(g), ["Steve Jobs:1/4", "Elon Musk:1/5", "George Lucas:2/4", "Steve Jobs:-"]);
});

test("ICQGram: salaAdd pinta «(Leyenda 1/4)» / «(Actual 2/5)» cuando hay puesto de bando", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.ok(html.includes("who.textContent=m.de+' ('+salaBando(m.de_bando)+(m.bando_pos&&m.bando_total>1?' '+m.bando_pos+'/'+m.bando_total:'')+'):';"));
});

// ── Carlos (t1404u, 28-12-2026): colores por bando y grupo «DeepAgents» aparte ──
test("ICQGram: colores distintos por bando en la sala común (Leyendas ámbar, Actuales verde, DeepAgents morado)", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /#icq \.im\.sala \.who\.b-leyendas\{color:#8a5a00\}/);
  assert.match(html, /#icq \.im\.sala \.who\.b-actuales\{color:#0b6b2e\}/);
  assert.match(html, /#icq \.im\.sala \.who\.b-deepagents\{color:#5b2c83\}/);
  assert.match(html, /\.im \.who\.me\{color:#0000c0\}/);
  assert.ok(html.includes("if(m.tipo!=='carlos'&&/^(leyendas|actuales|deepagents)$/.test(String(m.de_bando||''))) who.className+=' b-'+m.de_bando;"));
});

test("ICQGram: segundo grupo «DeepAgents» bajo «Leyendas ↔ Actuales», con su propia barra de destino", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /SALA_DEEP_ID='c-sala-deep'/);
  assert.match(html, /data-id="'\+SALA_DEEP_ID\+'" title="Grupo de DeepAgents/);
  assert.ok(html.includes("bub('#5b2c83')+'<span>DeepAgents</span>"));
  assert.ok(html.includes("if(id===SALA_DEEP_ID&&icqgLive()){ openSalaChat('deepagents'); return; }"));
  assert.ok(html.includes("(salaEsDeep()?[['deepagents','Todos']]:[['ambos','Todos'],['leyendas','Leyendas'],['actuales','Actuales']])"));
  // t616u (29-12-2026): el desplegable se construye desde SALA_UNO, filtrado por el bando elegido.
  assert.ok(html.includes("deepagents:[['neo','Neo'],['trinity','Trinity'],['morfeo','Morfeo'],['oraculo','Oráculo']]"));
  assert.ok(html.includes("if(salaEsDeep()) return [['deepagents',SALA_UNO.deepagents]];"));
  assert.ok(html.includes("sala:'deepagents'"));
  assert.ok(html.includes("'/api/chat/sala-comun?limite=300'+salaQuery()"));
});

test("sala DeepAgents: KV propia, «todos» = los 4 DeepAgents con x/4, uno concreto, sin tocar la sala del Consejo", async () => {
  const { e, f, inbox, llamadas } = entornoDeep([]);
  const consejoAntes = await e.RECORTE_KV.get("icqgram:sala:v1");
  const p = await sala.onRequestPost({ request: postSala({ texto: "DeepAgents, ¿qué tal?", destino: "todos", msg_id: "sala-gd-1", sala: "deepagents" }), env: e, fetchImpl: f });
  const pd = await p.json();
  assert.equal(p.status, 201, JSON.stringify(pd));
  assert.equal(pd.total, 4);
  assert.equal(pd.tema.para, "DeepAgents");
  const posts = llamadas.filter((c) => c.url.includes("bot-inbox") && c.body);
  assert.deepEqual(posts.map((c) => c.body.target_persona).sort(), ["Morfeo", "Neo", "Oraculo", "Trinity"]);
  assert.ok(posts.every((c) => c.body.grokbot === undefined && c.body.target_machine !== "grokbot"));
  assert.equal(llamadas.filter((c) => c.url.includes("/consejero/despertar")).length, 0);
  assert.equal(await e.RECORTE_KV.get("icqgram:sala:v1"), consejoAntes, "la sala del Consejo no cambia");
  const doc = JSON.parse(await e.RECORTE_KV.get("icqgram:sala:deepagents:v1"));
  assert.equal(doc.temas.length, 1);
  const base = Date.parse("2026-12-28T11:45:00Z");
  const orden = { trinity: 0, neo: 1, morfeo: 2, oraculo: 3 };
  for (const x of doc.temas[0].entregas) inbox[String(x.encargo)] = { id: x.encargo, status: "done", note: "Aquí " + x.persona, done_at: new Date(base + orden[x.persona] * 1000).toISOString() };

  const g = await (await sala.onRequestGet({ request: new Request("https://www.admira.live/api/chat/sala-comun?sala=deepagents", { headers: H }), env: e, fetchImpl: f })).json();
  assert.equal(g.sala, "DeepAgents");
  assert.equal(g.sala_id, "deepagents");
  assert.deepEqual(g.mensajes.filter((m) => m.tipo === "respuesta").map((m) => m.de + " " + m.bando_pos + "/" + m.bando_total), ["Trinity 1/4", "Neo 2/4", "Morfeo 3/4", "Oráculo 4/4"]);
  assert.ok(g.mensajes.every((m) => m.tipo !== "consejeros"), "sin bandeja entre consejeros");
  assert.equal(llamadas.filter((c) => c.url.includes("/consejero/mensajes")).length, 0);

  const gc = await (await sala.onRequestGet({ request: getSala(), env: e, fetchImpl: f })).json();
  assert.equal(gc.sala, "Leyendas ↔ Actuales");
  assert.equal(gc.mensajes.filter((m) => m.texto === "DeepAgents, ¿qué tal?").length, 0, "el tema de DeepAgents no sale en la sala del Consejo");

  const p2 = await sala.onRequestPost({ request: postSala({ texto: "Neo, ¿nos cuentas?", destino: "neo", msg_id: "sala-gd-neo", sala: "deepagents" }), env: e, fetchImpl: f });
  // Separado más de 20 s del anterior no hace falta: otra sala, pero el hueco es por sala; usamos otro entorno si 429.
  let d2 = await p2.json();
  if (p2.status === 429) {
    const otro = entornoDeep([]);
    const q = await sala.onRequestPost({ request: postSala({ texto: "Neo, ¿nos cuentas?", destino: "neo", msg_id: "sala-gd-neo", sala: "deepagents" }), env: otro.e, fetchImpl: otro.f });
    d2 = await q.json();
    assert.equal(q.status, 201, JSON.stringify(d2));
  } else assert.equal(p2.status, 201, JSON.stringify(d2));
  assert.equal(d2.total, 1);
  assert.equal(d2.tema.para, "Neo");

  const mal = await sala.onRequestPost({ request: postSala({ texto: "hola", destino: "jobs", msg_id: "sala-gd-jobs", sala: "deepagents" }), env: e, fetchImpl: f });
  assert.equal(mal.status, 400);
  const malSala = await sala.onRequestGet({ request: new Request("https://www.admira.live/api/chat/sala-comun?sala=otra", { headers: H }), env: e, fetchImpl: f });
  assert.equal(malSala.status, 400);
  const sin = await sala.onRequestGet({ request: new Request("https://www.admira.live/api/chat/sala-comun?sala=deepagents"), env: e, fetchImpl: f });
  assert.equal(sin.status, 401, "la sala DeepAgents también es privada");
});

// ── Carlos (t616u, 29-12-2026): desplegable filtrado por bando y pestañas de conversación privada ──
import { mensajesPrivadosSala } from "./icqgram-sala-lib.mjs";

test("sala: mensajesPrivadosSala solo devuelve lo privado de Carlos con ese consejero", () => {
  const ms = [
    { id: "c:1", tipo: "carlos", para_bando: "murati" },
    { id: "c:2", tipo: "carlos", para_bando: "ambos" },
    { id: "c:3", tipo: "carlos", para_bando: "actuales" },
    { id: "r:1", tipo: "respuesta", persona: "murati", responde_a: "c:1" },
    { id: "r:2", tipo: "respuesta", persona: "murati", responde_a: "c:2" },
    { id: "r:3", tipo: "respuesta", persona: "huang", responde_a: "c:1" },
    { id: "b:1", tipo: "consejeros", de: "Murati", para: "Carlos Silva" },
    { id: "b:2", tipo: "consejeros", de: "Carlos Silva", para: "Mira Murati" },
    { id: "b:3", tipo: "consejeros", de: "Jobs", para: "Murati" },
  ];
  assert.deepEqual(mensajesPrivadosSala(ms, "murati").map((m) => m.id), ["c:1", "r:1", "b:1", "b:2"]);
  assert.deepEqual(mensajesPrivadosSala(ms, "jobs").map((m) => m.id), []);
  assert.deepEqual(mensajesPrivadosSala(ms, "nadie"), []);
});

test("ICQGram: «Uno en concreto…» se filtra por Actuales/Leyendas y hay pestañas privadas", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.ok(html.includes("if(SALA.destino==='leyendas') return [['leyendas',SALA_UNO.leyendas]];"));
  assert.ok(html.includes("if(SALA.destino==='actuales') return [['actuales',SALA_UNO.actuales]];"));
  assert.ok(html.includes("return [['leyendas',SALA_UNO.leyendas],['actuales',SALA_UNO.actuales]];"));
  assert.ok(html.includes("padre=document.createElement('optgroup')"));
  assert.match(html, /<div id="salaTabs" role="tablist"/);
  assert.ok(html.includes("admira-win95-icq-sala-pestanas"));
  assert.ok(html.includes("if(pv) sendSalaPrivada(pv,qs('#icqReal').value)"));
});
