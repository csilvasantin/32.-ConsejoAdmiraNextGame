import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PLAZO_MS, OBJETIVO_DIA, PREFIJO_AUTO, nuevaTanda, vencida, envioAuto, cerrarTanda, vetadas, docVacio, misionManualEnVentana,
  diaMadrid, normalizarConfig, resumenTanda, cuentaAtras, keyDoc,
} from "./win95-contador-lib.mjs";
import { sugerenciasPara, SECCIONES_DEFECTO, seccionPorId } from "./win95-sugerencias-lib.mjs";
import { desdeEncargo, MARCA_ARQ, textoMision, destinoArq } from "./win95-arquitecto-lib.mjs";
import { tick } from "./functions/_win95-contador.js";
import { onRequestGet as getSug } from "./functions/api/win95/sugerencias.js";
import { onRequestPost as postArq } from "./functions/api/win95/arquitecto.js";
import { onRequestGet as getCnt, onRequestPost as postCnt } from "./functions/api/win95/contador.js";
import { onRequestPost as postTick } from "./functions/api/win95/contador/tick.js";

// Contador de 1 hora de las sugerencias de misión (Carlos t1220u, 29-11-2026 13:03 Madrid).
const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const T0 = Date.parse("2026-11-29T12:10:00Z"); // 13:10 Madrid
const LLAVE_TICK = "llave-del-cron-de-prueba-0123456789abcdefXYZ";

function kvMem() {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } };
}
async function sesionPersona() {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-contador-0123456789abcdef";
  return { firma, cookie: `${COOKIE}=${(await emitir(firma, "persona", "arquitecto")).valor}` };
}
/** Red simulada: bandeja pública por persona + buzón de encargos que apunta lo que recibe. */
function red({ bandejas = {}, falloBuzon = null } = {}) {
  const enviados = [];
  let n = 9100;
  const f = async (url, o = {}) => {
    const u = String(url);
    if (u.includes("/api/public/inbox")) {
      const p = new URL(u).searchParams.get("persona");
      return new Response(JSON.stringify({ items: bandejas[p] || [] }), { status: 200 });
    }
    if (u.endsWith("/api/bot-inbox") && o.method === "POST") {
      if (falloBuzon === "red") throw new Error("timeout");
      if (falloBuzon === "500") return new Response("{}", { status: 500 });
      const b = JSON.parse(o.body); n += 1; enviados.push({ id: n, ...b });
      return new Response(JSON.stringify({ ok: true, id: n, etiqueta: "#" + n }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  };
  return { f, enviados };
}
const envBase = (kv, firma) => ({ CHAT_KV: kv, CONSUMOS_KV: kvMem(), ADMIRA_TELEGRAM_PANEL_KEY: "k-test", PUERTA_FIRMA: firma, WIN95_TICK_SECRET: LLAVE_TICK });

test("secciones del día (t1219u): Trinity Media Player, Neo WinAmp, Oráculo Netscape, Morfeo interfaz y Bandeja", () => {
  assert.deepEqual(SECCIONES_DEFECTO, { Trinity: "amp", Neo: "winamp", Oraculo: "netscape", Morfeo: "interfaz" });
  const r = sugerenciasPara("trinity-macstudio", { seccion: "amp", foco: { proyecto: "Ojos Remotos" } });
  assert.equal(r.proyecto, "Admira Media Player"); assert.equal(r.fuente, "seccion"); assert.equal(r.orden, "valor");
  assert.equal(r.sugerencias[0].id, "prop-amp-1"); assert.match(r.sugerencias[0].titulo, /Escala/);
  const m = sugerenciasPara("morfeo-macmini", { seccion: seccionPorId("interfaz") });
  assert.match(m.sugerencias[0].titulo, /4 subcarpetas/);
});

test("la 1 es siempre la de más valor: orden descendente, encargos vivos de la sección por encima del catálogo bajo", () => {
  const encargos = [{ id: 7801, text: "Arreglar el WinAmp: la lista se vacía al recargar", status: "in_progress", ts: new Date(T0 - 3600e3).toISOString() }];
  const r = sugerenciasPara("neo-macstudio", { seccion: "winamp", encargos, ahora: T0 });
  const v = r.sugerencias.map((s) => s.valor);
  assert.deepEqual([...v].sort((a, b) => b - a), v);
  assert.equal(r.sugerencias[0].id, "prop-winamp-1"); // 95
  assert.equal(r.sugerencias[1].id, "prop-winamp-2"); // 90
  assert.equal(r.sugerencias[2].id, "enc-7801");      // 88 (en curso)
});

test("sin repetir lo ya lanzado; con el catálogo agotado salen rondas de la sección (unas 24 al día)", () => {
  const fuera = [1, 2, 3, 4, 5, 6].map((i) => "prop-netscape-" + i);
  const r = sugerenciasPara("oraculo-macmini", { seccion: "netscape", excluir: fuera, ronda: 5 });
  assert.deepEqual(r.sugerencias.map((s) => s.id), ["ronda-netscape-6", "ronda-netscape-7", "ronda-netscape-8"]);
  assert.match(r.sugerencias[0].accion, /Netscape Navigator/);
});

test("tanda: dura 1 hora, la misión sola es la sugerencia 1 con la marca y el origen", () => {
  const sug = sugerenciasPara("oraculo-macmini", { seccion: "netscape" });
  const t = nuevaTanda(sug, T0);
  assert.equal(t.vence - t.creada, PLAZO_MS); assert.equal(PLAZO_MS, 3600000); assert.equal(OBJETIVO_DIA, 24);
  assert.equal(vencida(t, T0 + PLAZO_MS - 1), false); assert.equal(vencida(t, T0 + PLAZO_MS), true);
  const e = envioAuto(t, T0 + PLAZO_MS);
  assert.equal(e.destino.maquina, "macmini"); assert.equal(e.destino.persona, "Oraculo");
  assert.ok(e.accion.startsWith(PREFIJO_AUTO + " " + sug.sugerencias[0].accion.slice(0, 30)));
  assert.match(e.origen, /nadie eligió en 1 h/); assert.match(e.origen, /la de más valor según los consejeros/); assert.deepEqual(e.ids, ["prop-netscape-1"]);
  const txt = textoMision({ destino: e.destino, accion: e.accion, autor: e.autor, ahora: T0, origen: e.origen });
  assert.ok(txt.startsWith(MARCA_ARQ + " " + PREFIJO_AUTO));
});

test("cerrar: cuenta del día, vetos y comprobación cruzada de misiones a mano", () => {
  const t = nuevaTanda(sugerenciasPara("neo-macstudio", { seccion: "winamp" }), T0);
  let d = { ...docVacio(), actual: t };
  d = cerrarTanda(d, { modo: "autolanzada", encargo: 9200, ids: ["prop-winamp-1"], ahora: T0 + PLAZO_MS });
  assert.equal(d.actual.estado, "autolanzada"); assert.equal(d.hoy.n, 1); assert.equal(d.hoy.auto, 1); assert.equal(d.hoy.dia, diaMadrid(T0));
  assert.ok(vetadas(d, T0 + PLAZO_MS + 1).has("prop-winamp-1"));
  const items = [
    { id: 9200, text: MARCA_ARQ + " " + PREFIJO_AUTO + " WinAmp…", ts: new Date(T0 + 10e3).toISOString() },
    { id: 9201, text: MARCA_ARQ + " Haz esto a mano", ts: new Date(T0 - 60e3).toISOString() },
  ];
  assert.equal(misionManualEnVentana(items, t), null);
  items.push({ id: 9202, text: MARCA_ARQ + " Elegida por Carlos", ts: new Date(T0 + 20 * 60e3).toISOString() });
  assert.deepEqual(misionManualEnVentana(items, t), { id: 9202, ts: T0 + 20 * 60e3 });
  assert.equal(misionManualEnVentana(items, t, { excluir: [9202] }), null);
  const res = resumenTanda(t, d, T0 + 15 * 60e3);
  assert.equal(res.restanteMs, 45 * 60e3); assert.equal(res.hoy.objetivo, 24);
  assert.equal(cuentaAtras(45 * 60e3), "45:00"); assert.equal(cuentaAtras(3600e3), "1:00:00");
  assert.deepEqual(normalizarConfig({ pausa: true, secciones: { oraculo: "winamp", Neo: "<x>" } }, ["winamp"]).secciones, { Oraculo: "winamp" });
});

test("GET sugerencias: crea la tanda con cuenta atrás y la mantiene congelada durante la hora", async () => {
  const { firma, cookie } = await sesionPersona();
  const kv = kvMem(); const { f } = red();
  const env = envBase(kv, firma);
  const req = () => new Request("https://www.admira.live/api/win95/sugerencias?para=trinity-macstudio", { headers: { cookie } });
  const a = await (await getSug({ request: req(), env, fetchImpl: f, ahora: T0 })).json();
  assert.equal(a.ok, true); assert.equal(a.proyecto, "Admira Media Player"); assert.equal(a.orden, "valor");
  // T0 es 13:10 Madrid: Trinity vence a las :00 siguientes (14:00), no 1 h después de abrir.
  assert.equal(a.tanda.restanteMs, 50 * 60e3); assert.equal(a.tanda.horaVence, "14:00"); assert.equal(a.tanda.estado, "abierta");
  const b = await (await getSug({ request: req(), env, fetchImpl: f, ahora: T0 + 20 * 60e3 })).json();
  assert.equal(b.tanda.id, a.tanda.id); assert.equal(b.tanda.restanteMs, 30 * 60e3);
  assert.deepEqual(b.sugerencias.map((s) => s.id), a.sugerencias.map((s) => s.id));
  assert.equal((await getSug({ request: new Request("https://www.admira.live/api/win95/sugerencias?para=trinity-macstudio"), env, fetchImpl: async () => new Response("{}", { status: 401 }) })).status, 401);
});

test("cron: lanza sola la 1 en el minuto de cada DeepAgent (Trinity :00, Neo :15, Oráculo :30, Morfeo :45), una sola vez, y abre la siguiente", async () => {
  const kv = kvMem(); const { f, enviados } = red();
  const env = envBase(kv, "x".repeat(40));
  // T0 = 13:10 Madrid. Slots de esta hora: Neo 13:15, Oráculo 13:30, Morfeo 13:45, Trinity 14:00.
  const r0 = await tick({ env, f, ahora: T0 });
  assert.equal(r0.agentes.length, 4); assert.equal(enviados.length, 0);
  assert.ok(r0.agentes.every((a) => a.nueva && a.estado === "abierta"));
  await tick({ env, f, ahora: T0 + 4 * 60e3 }); // 13:14
  assert.equal(enviados.length, 0, "antes del primer slot no se lanza nada");
  const tNeo = T0 + 5 * 60e3 + 30e3; // 13:15:30
  await tick({ env, f, ahora: tNeo });
  assert.equal(enviados.length, 1); assert.equal(enviados[0].target_persona, "Neo");
  const tOra = T0 + 20 * 60e3 + 30e3; // 13:30:30
  await tick({ env, f, ahora: tOra });
  const tMor = T0 + 35 * 60e3 + 30e3; // 13:45:30
  await tick({ env, f, ahora: tMor });
  const tTrinity = T0 + 50 * 60e3 + 30e3; // 14:00:30
  const r1 = await tick({ env, f, ahora: tTrinity });
  assert.equal(enviados.length, 4);
  const por = Object.fromEntries(enviados.map((e) => [e.target_persona, e]));
  assert.equal(por.Trinity.target_machine, "macstudio"); assert.equal(por.Neo.target_machine, "macstudio");
  assert.equal(por.Morfeo.target_machine, "macmini"); assert.equal(por.Oraculo.target_machine, "macmini");
  for (const e of enviados) { assert.ok(e.text.startsWith(MARCA_ARQ + " " + PREFIJO_AUTO)); assert.match(e.from, /Contador 1 h/); }
  assert.match(por.Trinity.text, /Escala/); assert.match(por.Neo.text, /Windowshade/); assert.match(por.Oraculo.text, /Cmd\/Ctrl\+F/); assert.match(por.Morfeo.text, /4 subcarpetas/);
  assert.match(por.Trinity.text, /minuto :00/);
  // Sin duplicados: otro tic en el mismo minuto no relanza.
  await tick({ env, f, ahora: tTrinity + 10e3 });
  assert.equal(enviados.length, 4);
  // La siguiente tanda de Neo (abierta a las 13:15) ya no trae la 1 lanzada y vence a las 14:15.
  const doc = JSON.parse(kv.m.get(keyDoc("Neo")));
  assert.equal(doc.actual.sugerencias[0].id, "prop-winamp-2"); assert.equal(doc.hoy.n, 1); assert.equal(doc.hoy.auto, 1);
  // 24 horas de slots de Neo (:15) → 24 misiones.
  for (let h = 1; h < 24; h++) await tick({ env, f, ahora: tNeo + h * PLAZO_MS });
  assert.equal(enviados.filter((e) => e.target_persona === "Neo").length, 24);
});

test("cron: si Carlos eligió (o mandó a mano) dentro de la hora no lanza nada; si la red falla no reintenta a ciegas", async () => {
  const { firma, cookie } = await sesionPersona();
  const kv = kvMem(); const net = red();
  const env = envBase(kv, firma);
  await tick({ env, f: net.f, ahora: T0 });
  // Elección en «Nuevo mensaje» → la tanda de Neo queda elegida.
  const cuerpo = { para: "neo-macstudio", accion: "WinAmp: modo Windowshade, el player se reduce a una franja", msg_id: "t-cnt-1", sugerencias: [{ id: "prop-winamp-1", tipo: "propuesta", ref: "propuesta" }], tanda: "x" };
  const r = await postArq({ request: new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", headers: { cookie, Origin: "https://www.admira.live", "content-type": "application/json" }, body: JSON.stringify(cuerpo) }), env, fetchImpl: net.f });
  const j = await r.json();
  assert.equal(r.status, 201); assert.equal(j.tanda.estado, "elegida");
  assert.equal(net.enviados.length, 1);
  // Morfeo: misión a mano visible en su bandeja dentro de la hora (la elección no llegó a KV).
  const net2 = red({ bandejas: { Morfeo: [{ id: 9555, text: MARCA_ARQ + " Algo que Carlos mandó a mano", ts: new Date(T0 + 30 * 60e3).toISOString() }] }, falloBuzon: "red" });
  // 14:45:05 Madrid: ya han pasado los 4 slots de esta hora; Morfeo (el último) también está vencido.
  const r2 = await tick({ env, f: net2.f, ahora: T0 + 95 * 60e3 + 5e3 });
  const fila = Object.fromEntries(r2.agentes.map((a) => [a.agente, a]));
  assert.equal(fila.Morfeo.accion, "detectada");
  assert.equal(fila.Neo.accion, undefined, "la de Neo ya estaba elegida: no se lanza");
  assert.equal(fila.Trinity.accion, "sin_confirmar"); assert.equal(fila["Oráculo"].accion, "sin_confirmar");
  assert.equal(net2.enviados.length, 0);
  const net3 = red();
  await tick({ env, f: net3.f, ahora: T0 + 95 * 60e3 + 70e3 });
  assert.equal(net3.enviados.length, 0, "lo sin confirmar no se relanza: empieza otra hora");
});

test("cron: buzón que rechaza (500) reintenta como mucho 3 veces; en pausa no se lanza nada", async () => {
  const kv = kvMem();
  const env = envBase(kv, "x".repeat(40));
  await tick({ env, f: red().f, ahora: T0 });
  const malo = red({ falloBuzon: "500" });
  const tDue = T0 + 95 * 60e3 + 5e3; // 14:45:05: los 4 slots de esta hora ya han pasado
  const a = await tick({ env, f: malo.f, ahora: tDue });
  assert.ok(a.agentes.every((x) => x.accion === "reintenta"));
  await tick({ env, f: malo.f, ahora: tDue + 60e3 });
  const c = await tick({ env, f: malo.f, ahora: tDue + 120e3 });
  assert.ok(c.agentes.every((x) => x.accion === "fallida"));
  const kv2 = kvMem(); const env2 = envBase(kv2, "x".repeat(40));
  await tick({ env: env2, f: red().f, ahora: T0 });
  await kv2.put("win95:contador:config:v1", JSON.stringify({ pausa: true }));
  const n = red();
  const p = await tick({ env: env2, f: n.f, ahora: T0 + 2 * PLAZO_MS });
  assert.equal(p.pausa, true); assert.equal(n.enviados.length, 0);
});

test("/api/win95/contador: detrás del login; Pausar/Reanudar y secciones configurables", async () => {
  const { firma, cookie } = await sesionPersona();
  const kv = kvMem(); const env = envBase(kv, firma); const { f } = red();
  assert.equal((await getCnt({ request: new Request("https://www.admira.live/api/win95/contador"), env, fetchImpl: async () => new Response("{}", { status: 401 }) })).status, 401);
  const post = (b, origen = "https://www.admira.live") => postCnt({ request: new Request("https://www.admira.live/api/win95/contador", { method: "POST", headers: { cookie, Origin: origen, "content-type": "application/json" }, body: JSON.stringify(b) }), env, fetchImpl: f });
  assert.equal((await post({ pausa: true }, "https://evil.example")).status, 403);
  const p = await (await post({ pausa: true, secciones: { Oraculo: "winamp" } })).json();
  assert.equal(p.config.pausa, true); assert.equal(p.config.secciones.Oraculo, "winamp");
  const g = await (await getCnt({ request: new Request("https://www.admira.live/api/win95/contador", { headers: { cookie } }), env, fetchImpl: f, ahora: T0 })).json();
  assert.equal(g.pausa, true); assert.equal(g.agentes.find((a) => a.agente === "Oráculo").seccion.id, "winamp");
});

test("tick: solo con la llave del cron (sin llave, llave mala o sin configurar: 401)", async () => {
  const kv = kvMem(); const env = envBase(kv, "f".repeat(40)); const { f } = red();
  const req = (auth, ruta = "/api/win95/contador/tick", method = "POST") => new Request("https://www.admira.live" + ruta, { method, headers: auth ? { Authorization: auth } : {} });
  assert.equal((await postTick({ request: req(null), env, fetchImpl: f })).status, 401);
  assert.equal((await postTick({ request: req("Bearer " + "z".repeat(44)), env, fetchImpl: f })).status, 401);
  assert.equal((await postTick({ request: req("Bearer " + LLAVE_TICK), env: { ...env, WIN95_TICK_SECRET: "" }, fetchImpl: f })).status, 401);
  const ok = await postTick({ request: req("Bearer " + LLAVE_TICK), env, fetchImpl: f, ahora: T0 });
  assert.equal(ok.status, 200); assert.equal((await ok.json()).agentes.length, 4);
  // /api/* lo atiende cada función con su propio control (la puerta no lo abre): el tick exige su llave y nada más.
  const tickSrc = readFileSync(join(raiz, "functions/api/win95/contador/tick.js"), "utf8");
  assert.match(tickSrc, /if \(!\(await llaveTickValida\(request, env\)\)\) return json\(\{ ok: false, error: "llave" \}, 401\);/);
  assert.equal(readFileSync(join(raiz, "functions/_middleware.js"), "utf8").includes("contador"), false, "la puerta no cambia");
});

test("Bandeja: la misión lanzada sola se ve marcada (⏱) y el estado cuenta las solas", () => {
  const d = destinoArq("neo-macstudio");
  const it = { id: 9300, text: textoMision({ destino: d, accion: PREFIJO_AUTO + " WinAmp: modo Windowshade", autor: "Contador 1 h", ahora: T0 }), status: "pending", target_persona: "Neo", target_machine: "macstudio", ts: new Date(T0).toISOString() };
  const x = desdeEncargo(it);
  assert.equal(x.auto, true); assert.equal(x.accion, "WinAmp: modo Windowshade"); assert.match(x.asunto, /^⏱ Lanzada sola · WinAmp/);
  assert.equal(x.de, "Contador 1 h (Carlos Silva)"); assert.match(x.cuerpo, /Lanzada sola por el contador/);
  assert.match(html, /esc\(\(m\.auto\?'⏱ Sola · ':''\)\+\(m\.accion\|\|m\.subj\)\)/);
  assert.match(html, /lanzadas solas por el contador/);
  assert.match(html, /Se ha lanzado sola 1 misión/);
});

test("Nuevo mensaje: cuenta atrás visible, Pausar/Reanudar y la elección cierra la tanda", () => {
  assert.match(html, /<div class="arqcnt off" id="arqCnt" role="timer"/);
  assert.match(html, /function cntPintar\(\)\{/);
  assert.match(html, /si nadie elige, a las '\+t\.horaVence\+' sale sola la 1 \(la de más valor\)/);
  assert.match(html, /CNT\.timer=setInterval\(cntPintar,1000\)/);
  assert.match(html, /tanda:\(cntTanda\(\)&&cntTanda\(\)\.id\)\|\|undefined/);
  assert.match(html, /var CONTADOR_URL='\/api\/win95\/contador'/);
  assert.match(html, /cntParar\(\); \}/);
});
