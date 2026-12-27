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
  assert.equal(out[1].para, "Leyendas y Actuales");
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
