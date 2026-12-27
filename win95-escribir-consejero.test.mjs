import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONSEJEROS_ESCRIBIR, consejeroPorId, validarEscritura, cuerpoInbox, etiquetaMaquina, gruposEscribir,
} from "./win95-escribir-consejero-lib.mjs";
import { onRequestPost } from "./functions/api/win95/escribir-consejero.js";
import * as adjunto from "./functions/api/chat/adjunto.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");

function memKV() {
  const m = new Map();
  return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); }, m };
}

async function sesionPersona() {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-escribir-consejero-0123456789ab";
  const cookie = COOKIE + "=" + (await emitir(firma, "persona", "carlos")).valor;
  return { firma, cookie };
}

function fetchFalso(registro, { inboxOk = true } = {}) {
  return async (url, init = {}) => {
    const u = String(url);
    registro.push({ url: u, init });
    if (u.includes("googleapis") || u.includes("oauth2")) return new Response("{}", { status: 401 });
    if (u === "https://bot.yokup.com/api/bot-inbox" && init.method === "POST") {
      if (!inboxOk) return new Response(JSON.stringify({ ok: false }), { status: 500 });
      return new Response(JSON.stringify({ ok: true, id: 7901, etiqueta: "#7901.11.29" }), { status: 200 });
    }
    if (u.includes("/consejero/despertar") && init.method === "POST") {
      return new Response(JSON.stringify({ ok: true, despertado: true, codigo: 200 }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  };
}

test("el censo de Win95: Leyendas Jobs, Woz, Disney, Lucas; Actuales Elon, Jensen, Mira, Lasseter, Jony", () => {
  assert.equal(CONSEJEROS_ESCRIBIR.length, 9);
  assert.deepEqual(CONSEJEROS_ESCRIBIR.filter((c) => c.grupo === "leyendas").map((c) => c.corto), ["Jobs", "Woz", "Disney", "Lucas"]);
  assert.deepEqual(CONSEJEROS_ESCRIBIR.filter((c) => c.grupo === "actuales").map((c) => c.corto), ["Elon", "Jensen", "Mira", "Lasseter", "Jony"]);
  assert.equal(consejeroPorId("Elon"), consejeroPorId("musk"));
  assert.equal(consejeroPorId("elon musk").inbox, "Musk");
  assert.equal(consejeroPorId("Mira").inbox, "Murati");
  assert.equal(consejeroPorId("John Lasseter").inbox, "Lasseter");
  assert.equal(consejeroPorId("Jony Ive").inbox, "Ive");
  assert.equal(consejeroPorId("jony").inbox, "Ive");
  assert.equal(consejeroPorId("Ive").inbox, "Ive");
  assert.equal(consejeroPorId("Jobs").tieneChat, true);
  assert.equal(consejeroPorId("murati").tieneChat, true); // 27-12-2026: Mira ya tiene hilo
  assert.equal(consejeroPorId("ive").tieneChat, false);
  const g = gruposEscribir();
  assert.equal(g.leyendas.length, 4);
  assert.equal(g.actuales.length, 5);
});

test("validarEscritura: consejero y ordenador de la lista, texto 1–1500, anota el Mac", () => {
  assert.equal(validarEscritura({ persona: "jobs", texto: "hola", maquina: "xbox" }).ok, false);
  assert.equal(validarEscritura({ persona: "porat", texto: "hola desde el lab", maquina: "macstudio" }).ok, false);
  assert.equal(validarEscritura({ persona: "jony", texto: "hola desde el lab", maquina: "macstudio" }).ok, true);
  assert.equal(validarEscritura({ persona: "jony", texto: "hola desde el lab", maquina: "macstudio" }).consejero.persona, "ive");
  assert.equal(validarEscritura({ persona: "elon", texto: "", maquina: "macmini" }).ok, false);
  assert.equal(validarEscritura({ persona: "elon", texto: "x".repeat(1501), maquina: "macstudio" }).ok, false);
  const v = validarEscritura({ persona: "Elon", texto: "  Hola Elon, prueba.  ", maquina: "MacStudio", msg_id: "verag-elon-1" });
  assert.equal(v.ok, true);
  assert.equal(v.consejero.persona, "musk");
  assert.equal(v.maquina, "macstudio");
  assert.equal(v.equipo, "MacStudio");
  assert.equal(v.texto, "Hola Elon, prueba.");
  assert.equal(etiquetaMaquina("macmini"), "MacMini");
});

test("cuerpoInbox: llega a grokbot, anota el ordenador y no lleva secretos", () => {
  const v = validarEscritura({ persona: "elon", texto: "Prueba t1238u desde MacMini", maquina: "macmini", msg_id: "verag-t1238u-elon" });
  const b = cuerpoInbox({ consejero: v.consejero, texto: v.texto, equipo: v.equipo, autor: { corto: "Carlos", completo: "Carlos Silva" }, msgId: v.msgId });
  assert.equal(b.target_persona, "Musk");
  assert.equal(b.target_machine, "grokbot");
  assert.equal(b.materialize_mission, false);
  assert.equal(b.from, "Admira.live · Ordenadores y agentes · MacMini/musk");
  assert.match(b.text, /Ordenadores y agentes \(MacMini\)/);
  assert.match(b.text, /Prueba t1238u desde MacMini/);
  assert.equal(b.mensaje.desde, "MacMini");
  assert.doesNotMatch(JSON.stringify(b), /ADMIRA_TELEGRAM_PANEL_KEY|Bearer |token=/i);
});

test("API: sin sesión 401; otro origen 403; nada sale al buzón", async () => {
  const reg = [];
  const a = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/escribir-consejero", { method: "POST", body: JSON.stringify({ persona: "musk", texto: "hola", maquina: "macstudio" }) }), env: { ADMIRA_TELEGRAM_PANEL_KEY: "k-test" }, fetchImpl: fetchFalso(reg) });
  assert.equal(a.status, 401);
  const b = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/escribir-consejero", { method: "POST", headers: { Origin: "https://evil.example.com" }, body: "{}" }), env: {}, fetchImpl: fetchFalso(reg) });
  assert.equal(b.status, 403);
  assert.equal(reg.filter((r) => r.url.includes("bot-inbox")).length, 0);
});

test("API con sesión: envía a Elon, anota el Mac Studio, no filtra la llave, es idempotente", async () => {
  const { firma, cookie } = await sesionPersona();
  const reg = [];
  const env = { PUERTA_FIRMA: firma, ADMIRA_TELEGRAM_PANEL_KEY: "k-test", CHAT_KV: memKV() };
  const headers = { cookie, Origin: "https://www.admira.live", "content-type": "application/json" };
  const body = { persona: "elon", texto: "x".repeat(1500), maquina: "macstudio", msg_id: "verag-t1238u-elon-1" };
  const p = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/escribir-consejero", { method: "POST", headers, body: JSON.stringify(body) }), env, fetchImpl: fetchFalso(reg) });
  const j = await p.json();
  assert.equal(p.status, 201, JSON.stringify(j));
  assert.equal(j.ok, true);
  assert.equal(j.persona, "musk");
  assert.equal(j.nombre, "Elon Musk");
  assert.equal(j.equipo, "MacStudio");
  assert.equal(j.encargo, 7901);
  const post = reg.find((r) => r.url.includes("bot-inbox") && r.init.method === "POST");
  const inbox = JSON.parse(post.init.body);
  assert.ok(inbox.text.includes(body.texto));
  assert.equal(inbox.target_persona, "Musk");
  assert.equal(inbox.target_machine, "grokbot");
  assert.match(inbox.from, /MacStudio/);
  assert.equal(JSON.stringify(j).includes("k-test"), false);
  assert.equal(JSON.stringify(inbox).includes("k-test"), false);
  const desp = reg.find((r) => r.url.includes("/consejero/despertar"));
  assert.ok(desp);
  assert.equal(JSON.parse(desp.init.body).persona, "Musk");
  const dup = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/escribir-consejero", { method: "POST", headers, body: JSON.stringify(body) }), env, fetchImpl: fetchFalso(reg) });
  const dj = await dup.json();
  assert.equal(dj.duplicado, true);
  assert.equal(reg.filter((r) => r.url.includes("bot-inbox") && r.init.method === "POST").length, 1);
});

test("API: Mira e Ive (sin hilo de chat) también llegan a su bandeja", async () => {
  const { firma, cookie } = await sesionPersona();
  const headers = { cookie, Origin: "https://www.admira.live", "content-type": "application/json" };
  const reg = [];
  const env = { PUERTA_FIRMA: firma, ADMIRA_TELEGRAM_PANEL_KEY: "k-test", CHAT_KV: memKV() };
  const p = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/escribir-consejero", { method: "POST", headers, body: JSON.stringify({ persona: "mira", texto: "Hola Mira, prueba de bandeja.", maquina: "macmini", msg_id: "verag-mira-1" }) }), env, fetchImpl: fetchFalso(reg) });
  const j = await p.json();
  assert.equal(p.status, 201, JSON.stringify(j));
  assert.equal(JSON.parse(reg.find((r) => r.url.includes("bot-inbox")).init.body).target_persona, "Murati");
  const regIve = [];
  const envIve = { PUERTA_FIRMA: firma, ADMIRA_TELEGRAM_PANEL_KEY: "k-test", CHAT_KV: memKV() };
  const ive = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/escribir-consejero", { method: "POST", headers, body: JSON.stringify({ persona: "jony", texto: "Hola Jony, prueba de bandeja.", maquina: "macstudio", msg_id: "verag-jony-1" }) }), env: envIve, fetchImpl: fetchFalso(regIve) });
  const ji = await ive.json();
  assert.equal(ive.status, 201, JSON.stringify(ji));
  assert.equal(JSON.parse(regIve.find((r) => r.url.includes("bot-inbox")).init.body).target_persona, "Ive");
});

test("Bandeja: desplegable Escribir a… en la fila de Grok Bot, compositor y misma vía de bandeja", () => {
  assert.match(html, /verAgFilaGrok/);
  assert.match(html, /Escribir a/);
  assert.match(html, /id="verAgMsg"/);
  assert.match(html, /\/api\/win95\/escribir-consejero/);
  assert.match(html, /Steve Jobs/);
  assert.match(html, /Elon Musk/);
  assert.match(html, /Mira Murati/);
  assert.match(html, /John Lasseter/);
  assert.match(html, /Jony Ive/);
  assert.match(html, /Leyendas/);
  assert.match(html, /Actuales/);
  assert.match(html, /da igual qué cuenta de Grok Bot/);
  assert.match(html, /Abrir Grok Bot/);
  assert.doesNotMatch(html, /ADMIRA_TELEGRAM_PANEL_KEY|bot\.yokup\.com\/api\/bot-inbox|CHAT_HILO_TOKEN/);
  assert.match(html, /credentials:'same-origin'/);
});

test("cuerpoInbox y API: las imágenes van en el mensaje y en el texto, sin URL pública sin login", async () => {
  const v0 = validarEscritura({ persona: "elon", texto: "", maquina: "macstudio" });
  assert.equal(v0.ok, false);
  const v1 = validarEscritura({ persona: "elon", texto: "", maquina: "macstudio", _nImagenes: 1 });
  assert.equal(v1.ok, true);
  assert.equal(v1.texto, "🖼 Imagen adjunta");
  const { firma, cookie } = await sesionPersona();
  const env = { PUERTA_FIRMA: firma, ADMIRA_TELEGRAM_PANEL_KEY: "k-test", CHAT_KV: memKV(), RECORTE_KV: memKV(), CONSUMOS_LECTURAS_TOKEN: "tok-test" };
  env.CHAT_KV = env.RECORTE_KV;
  const post = await adjunto.onRequestPost({
    request: new Request("https://www.admira.live/api/chat/adjunto", { method: "POST", headers: { "content-type": "image/png", authorization: "Bearer tok-test" }, body: new Uint8Array([1, 2, 3]) }),
    env,
  });
  assert.equal(post.status, 201);
  const { url } = await post.json();
  const cuerpo = cuerpoInbox({ consejero: v1.consejero, texto: v1.texto, equipo: "MacStudio", autor: { corto: "Carlos", completo: "Carlos Silva" }, msgId: "verag-img-1", imagenes: [url] });
  assert.match(cuerpo.text, /Imágenes adjuntas/);
  assert.match(cuerpo.text, /api\/chat\/adjunto\?id=/);
  assert.deepEqual(cuerpo.mensaje.imagenes, [url]);
  const reg = [];
  const headers = { cookie, Origin: "https://www.admira.live", "content-type": "application/json" };
  const p = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/escribir-consejero", { method: "POST", headers, body: JSON.stringify({ persona: "elon", texto: "Mira esta captura.", maquina: "macstudio", msg_id: "verag-img-elon-1", imagenes: [url] }) }), env, fetchImpl: fetchFalso(reg) });
  const j = await p.json();
  assert.equal(p.status, 201, JSON.stringify(j));
  const inbox = JSON.parse(reg.find((r) => r.url.includes("bot-inbox")).init.body);
  assert.deepEqual(inbox.mensaje.imagenes, [url]);
  assert.match(inbox.text, /Mira esta captura/);
  const ev = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/escribir-consejero", { method: "POST", headers, body: JSON.stringify({ persona: "elon", texto: "x", maquina: "macstudio", msg_id: "verag-img-bad", imagenes: ["https://evil.example/api/chat/adjunto?id=" + "aa".repeat(16)] }) }), env, fetchImpl: fetchFalso(reg) });
  assert.equal(ev.status, 400);
  assert.match(html, /verAgEncAdj|verAgPegarImagenes/);
  assert.match(html, /Ctrl\/Cmd\+V/);
  assert.match(html, /\/api\/chat\/adjunto/);
});

