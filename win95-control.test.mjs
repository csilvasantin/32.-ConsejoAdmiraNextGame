import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APP_DE, SESION_TMUX, APPS_PROHIBIDAS, CONTROL_URL, KEY_CONTROL, GROK_BOT, esGrokBot,
  appDePersona, sesionDe, normalizarComando, encolarComando, colaDe,
  aplicarResultado, aplicarLatido, estadoVacio, caducarPendientes, bolaProceso, procesoDe, procesoGrok, bolaGrok,
} from "./win95-control-lib.mjs";
import { construirVista } from "./win95-ver-agentes-lib.mjs";
import { configVacia } from "./win95-asignacion-lib.mjs";
import { onRequestGet, onRequestPost } from "./functions/api/win95/control.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const T0 = Date.parse("2026-11-29T18:20:00Z");

function kvMem() {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } };
}
async function sesionPersona() {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-win95-control-0123456789abcdef";
  return { firma, cookie: `${COOKIE}=${(await emitir(firma, "persona", "arquitecto")).valor}` };
}
const envBase = (kv, firma, extra = {}) => ({ CHAT_KV: kv, CONSUMOS_KV: kvMem(), ADMIRA_TELEGRAM_PANEL_KEY: "k-test", PUERTA_FIRMA: firma, WIN95_CONTROL_SECRET: "s".repeat(32) + "control-secret-win95-abrir-cerrar", ...extra });

test("mapeo fijo: Trinity/Oráculo = Codex; Neo/Morfeo = Claude; sesiones exactas", () => {
  assert.equal(appDePersona("Trinity"), "codex");
  assert.equal(appDePersona("Oráculo"), "codex");
  assert.equal(appDePersona("Oraculo"), "codex");
  assert.equal(appDePersona("Neo"), "claude");
  assert.equal(appDePersona("Morfeo"), "claude");
  assert.equal(sesionDe("Trinity", "macstudio"), "trinity");
  assert.equal(sesionDe("Neo", "MacStudio"), "neo-encargos");
  assert.equal(sesionDe("Oráculo", "MacMini"), "oraculo");
  assert.equal(sesionDe("Morfeo", "macmini"), "morfeo");
  assert.equal(SESION_TMUX["neo@macstudio"], "neo-encargos");
  assert.ok(APPS_PROHIBIDAS.includes("Grok Bot"));
  assert.ok(APPS_PROHIBIDAS.includes("Firefox"));
  assert.ok(APPS_PROHIBIDAS.includes("Google Chrome"));
  assert.equal(APP_DE.trinity, "codex");
  assert.equal(GROK_BOT.app, "Grok Bot");
  assert.equal(GROK_BOT.bundle, "com.anysphere.sand");
  assert.equal(esGrokBot("Grok Bot"), true);
});

test("Grok Bot se encola por ordenador, solo como app, y el latido pinta la bola", () => {
  const bad = normalizarComando({ accion: "abrir", persona: "GrokBot", maquina: "macmini", entrega: "cli" });
  assert.equal(bad.ok, false);
  const n = normalizarComando({ accion: "abrir", persona: "Grok Bot", maquina: "MacMini" }, T0);
  assert.equal(n.ok, true);
  assert.equal(n.comando.persona, "GrokBot");
  assert.equal(n.comando.app, "grokbot");
  assert.equal(n.comando.entrega, "desktop");
  assert.equal(n.comando.sesion, "");
  const e0 = encolarComando(estadoVacio(), { accion: "cerrar", persona: "GrokBot", maquina: "macmini", entrega: "desktop" }, T0);
  // Lo ve cualquier vigilante de ese Mac, no solo uno de los 4 agentes.
  const { pendientes } = colaDe(e0.estado, "Morfeo", "macmini", T0);
  assert.equal(pendientes.length, 1);
  assert.equal(pendientes[0].nombre, "Grok Bot");
  const l = aplicarLatido(e0.estado, { persona: "Morfeo", maquina: "macmini", cli: true, desktop: false, grokbot: true }, T0 + 1000);
  assert.equal(procesoGrok(l.estado.latidos, "macmini").grokbot, "abierto");
  assert.equal(bolaGrok(procesoGrok(l.estado.latidos, "macmini")), "verde");
  const l2 = aplicarLatido(l.estado, { tipo: "latido", persona: "GrokBot", maquina: "macmini", grokbot: false }, T0 + 2000);
  assert.equal(procesoGrok(l2.estado.latidos, "macmini").grokbot, "cerrado");
  assert.equal(bolaGrok(procesoGrok(l2.estado.latidos, "macmini")), "rojo");
});

test("normalizarComando rechaza acción, agente u ordenador inválidos", () => {
  assert.equal(normalizarComando({ accion: "rm", persona: "Morfeo", maquina: "macmini" }).ok, false);
  assert.equal(normalizarComando({ accion: "abrir", persona: "Smith", maquina: "macmini" }).ok, false);
  assert.equal(normalizarComando({ accion: "cerrar", persona: "Morfeo", maquina: "pc-cocina" }).ok, false);
  const n = normalizarComando({ accion: "abrir", persona: "Morfeo", maquina: "MacMini", entrega: "desktop" }, T0);
  assert.equal(n.ok, true);
  assert.equal(n.comando.accion, "abrir");
  assert.equal(n.comando.persona, "Morfeo");
  assert.equal(n.comando.maquina, "macmini");
  assert.equal(n.comando.entrega, "desktop");
  assert.equal(n.comando.app, "claude");
  assert.equal(n.comando.sesion, "morfeo");
  assert.equal(n.comando.estado, "pendiente");
  assert.equal(n.comando.computerName, "MacMini");
});

test("cola, resultado y latido actualizan el estado; la bola sigue el proceso", () => {
  const a = encolarComando(estadoVacio(), { accion: "cerrar", persona: "Morfeo", maquina: "macmini", entrega: "cli" }, T0);
  assert.equal(a.ok, true);
  const { pendientes } = colaDe(a.estado, "Morfeo", "macmini", T0);
  assert.equal(pendientes.length, 1);
  assert.equal(pendientes[0].sesion, "morfeo");
  const r = aplicarResultado(a.estado, { id: a.comando.id, estado: "hecho", cli: "cerrado", desktop: "abierto", detalle: "sesión tmux morfeo cerrada" }, T0 + 1000);
  assert.equal(r.ok, true);
  assert.equal(r.comando.estado, "hecho");
  const l = aplicarLatido(r.estado, { persona: "Morfeo", maquina: "macmini", cli: false, desktop: true }, T0 + 2000);
  const v = construirVista({ asignacion: configVacia(), bandejas: {}, ahora: T0, latidos: l.estado.latidos });
  const mor = v.agentes.find((x) => x.nombre === "Morfeo");
  assert.equal(mor.proceso.cli, "cerrado");
  assert.equal(mor.proceso.desktop, "abierto");
  assert.equal(mor.puedeAbrir, true);
  assert.equal(mor.puedeCerrar, true);
  assert.equal(mor.app, "claude");
  assert.equal(mor.bola, "rojo"); // asignado a CLI y la CLI está cerrada
  assert.equal(bolaProceso(mor.proceso, "cli"), "rojo");
  assert.equal(bolaProceso(mor.proceso, "desktop"), "verde");
});

test("un pendiente caduca a los 10 minutos", () => {
  const a = encolarComando(estadoVacio(), { accion: "abrir", persona: "Trinity", maquina: "macstudio" }, T0);
  const e = caducarPendientes(a.estado, T0 + 11 * 60 * 1000);
  assert.equal(e.comandos[0].estado, "caducado");
});

test("API: sin sesión 401; POST crea; Cerrar sin confirmar 400; cola con llave", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesionPersona();
  const env = envBase(kv, firma);
  const secret = env.WIN95_CONTROL_SECRET;
  const noAuth = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/control"), env, ahora: T0 });
  assert.equal(noAuth.status, 401);
  const hdr = { cookie, origin: "https://www.admira.live", "content-type": "application/json" };
  const mal = await onRequestPost({
    request: new Request("https://www.admira.live/api/win95/control", { method: "POST", headers: hdr, body: JSON.stringify({ accion: "cerrar", persona: "Morfeo", maquina: "macmini", entrega: "cli" }) }),
    env, ahora: T0,
  });
  assert.equal(mal.status, 400);
  const jmal = await mal.json();
  assert.match(jmal.error || "", /confirmación/i);
  const ok = await onRequestPost({
    request: new Request("https://www.admira.live/api/win95/control", { method: "POST", headers: hdr, body: JSON.stringify({ accion: "cerrar", persona: "Morfeo", maquina: "macmini", entrega: "cli", confirmar: true }) }),
    env, ahora: T0,
  });
  assert.equal(ok.status, 200);
  const jok = await ok.json();
  assert.equal(jok.ok, true);
  assert.equal(jok.comando.sesion, "morfeo");
  assert.equal(jok.comando.estado, "pendiente");
  const colaNo = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/control?cola=1&persona=Morfeo&maquina=macmini"), env, ahora: T0 });
  assert.equal(colaNo.status, 401);
  const cola = await onRequestGet({
    request: new Request("https://www.admira.live/api/win95/control?cola=1&persona=Morfeo&maquina=macmini", { headers: { authorization: "Bearer " + secret } }),
    env, ahora: T0,
  });
  assert.equal(cola.status, 200);
  const jc = await cola.json();
  assert.equal(jc.pendientes.length, 1);
  assert.equal(jc.pendientes[0].id, jok.comando.id);
  const res = await onRequestPost({
    request: new Request("https://www.admira.live/api/win95/control", { method: "POST", headers: { authorization: "Bearer " + secret, "content-type": "application/json" }, body: JSON.stringify({ tipo: "resultado", id: jok.comando.id, estado: "hecho", cli: "cerrado", desktop: "cerrado", detalle: "sesión tmux morfeo cerrada" }) }),
    env, ahora: T0 + 1000,
  });
  assert.equal(res.status, 200);
  const jr = await res.json();
  assert.equal(jr.comando.estado, "hecho");
  const txt = JSON.stringify(jr) + JSON.stringify(jc);
  assert.doesNotMatch(txt, /WIN95_CONTROL_SECRET|Bearer |s{16}/);
});

test("la Bandeja tiene Abrir y Cerrar junto a Encargar, con confirmación", () => {
  assert.match(html, /VERAG_CTRL='\/api\/win95\/control'/);
  assert.match(html, /btnabrir/);
  assert.match(html, /btncerrar/);
  assert.match(html, /function verAgAbrirControl\(/);
  assert.match(html, /confirmar:accion==='cerrar'/);
  assert.match(html, /tiene una misión en curso/);
  assert.match(html, /verAgFilaGrok/);
  assert.match(html, /se cortará la conversación en esa pantalla/);
  assert.match(html, /Grok Bot en cada ordenador/);
  assert.equal(CONTROL_URL, "/api/win95/control");
  assert.equal(KEY_CONTROL, "win95:control:v1");
  const src = readFileSync(join(raiz, "functions/api/win95/control.js"), "utf8");
  assert.match(src, /Cerrar exige confirmación/);
  assert.doesNotMatch(src, /kill -9/);
});
