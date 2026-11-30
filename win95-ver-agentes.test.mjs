import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { configVacia, normalizarConfig, ASIGNACION_URL } from "./win95-asignacion-lib.mjs";
import {
  VER_AGENTES_URL, etiquetaEntrega, entregaDeEncargo, misionEnCurso, clasificarMisiones,
  construirAgente, construirVista, lugarConfirmable, modoControl, vivoDe, ESTADO_VIVO_ES,
  inferirGrok, abiertosDe, construirGrok,
} from "./win95-ver-agentes-lib.mjs";
import { onRequestGet as getVista } from "./functions/api/win95/ver-agentes.js";
import { KEY_ASIGNACION } from "./win95-asignacion-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const T0 = Date.parse("2026-11-29T17:16:00Z"); // 18:16 Madrid

function kvMem() {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } };
}
async function sesionPersona() {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-ver-agentes-0123456789abcdef";
  return { firma, cookie: `${COOKIE}=${(await emitir(firma, "persona", "arquitecto")).valor}` };
}
const envBase = (kv, firma) => ({ CHAT_KV: kv, CONSUMOS_KV: kvMem(), ADMIRA_TELEGRAM_PANEL_KEY: "k-test", PUERTA_FIRMA: firma });

const TEXTO_NEO = "[win95-arquitecto] (auto · 1 h sin elegir) En el WinAmp en admira.live/windows95: visualizador de espectro / osciloscopio que alterna con un clic.\n\nEntrega pedida: CLI. El vigilante de ese equipo aún puede no cambiar solo de CLI a app.";
const TEXTO_TRI = "Banderas ASCII de Japón y Portugal para comparar CLI y app de escritorio.\nEntrega pedida: app de escritorio.";

function red(bandejas = {}, detalle = {}) {
  const f = async (url, o = {}) => {
    const u = String(url);
    if (u.includes("/api/public/inbox")) {
      const persona = new URL(u).searchParams.get("persona");
      return new Response(JSON.stringify({ items: bandejas[persona] || [] }), { status: 200 });
    }
    if (u.includes("/api/bot-inbox/")) {
      const id = Number(u.split("/").pop());
      const item = detalle[id];
      if (!item) return new Response("{}", { status: 404 });
      return new Response(JSON.stringify({ ok: true, item }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  };
  return { f };
}

test("entrega del encargo: solo si consta; no se inventa", () => {
  assert.equal(etiquetaEntrega("cli"), "CLI");
  assert.equal(etiquetaEntrega("desktop"), "app de escritorio");
  assert.equal(entregaDeEncargo({ text: TEXTO_NEO }), "cli");
  assert.equal(entregaDeEncargo({ texto: TEXTO_TRI }), "desktop");
  assert.equal(entregaDeEncargo({ text: "Haz banderas ASCII de Italia" }), null);
  assert.equal(entregaDeEncargo({ entrega: "desktop" }), "desktop");
});

test("misionEnCurso: in_progress gana; pending y blocked no cuentan como en ejecución", () => {
  const items = [
    { id: 1, status: "pending", text: "Pendiente vieja", ts: "2026-11-29T10:00:00Z" },
    { id: 2, status: "blocked", text: "Bloqueada", ts: "2026-11-29T11:00:00Z", ack_at: "2026-11-29T11:05:00Z" },
    { id: 3, status: "ack", text: "Aceptada", ts: "2026-11-29T16:00:00Z", ack_at: "2026-11-29T16:01:00Z", target_machine: "macmini" },
    { id: 4, status: "in_progress", text: TEXTO_NEO, ts: "2026-11-29T17:15:00Z", ack_at: "2026-11-29T17:16:00Z", in_progress_at: "2026-11-29T17:16:30Z", target_machine: "macstudio" },
  ];
  const m = misionEnCurso(items);
  assert.equal(m.encargo, 4);
  assert.equal(m.estado, "in_progress");
  assert.equal(m.maquina, "macstudio");
  assert.equal(m.entrega, "cli");
  assert.equal(m.inicioMs, Date.parse("2026-11-29T17:16:30Z"));
  assert.equal(misionEnCurso(items.slice(0, 3)).encargo, 3);
  assert.equal(misionEnCurso(items.slice(0, 2)), null);
});

test("vista por defecto: asignado (no confirmado), libre o desactivado, portátiles vacíos", () => {
  const v = construirVista({ asignacion: configVacia(), bandejas: {}, ahora: T0 });
  const por = Object.fromEntries(v.agentes.map((a) => [a.nombre, a]));
  assert.equal(por.Trinity.estado, "libre");
  assert.equal(por.Trinity.asignado.equipo, "MacStudio");
  assert.equal(por.Trinity.asignado.entrega, "cli");
  assert.equal(por.Trinity.certezaLugar, "asignado");
  assert.equal(por.Trinity.certezaEntrega, "asignado");
  assert.equal(por.Trinity.confirmado, null);
  assert.equal(por.Trinity.mision, null);
  assert.equal(por.Neo.asignado.equipo, "MacStudio");
  assert.equal(por.Oráculo.asignado.equipo, "MacMini");
  assert.equal(por.Morfeo.asignado.equipo, "MacMini");
  assert.equal(por.Trinity.desactivado, false);
  const studio = v.ordenadores.find((o) => o.id === "macstudio");
  const mini = v.ordenadores.find((o) => o.id === "macmini");
  const p14 = v.ordenadores.find((o) => o.id === "mbp14");
  const p16 = v.ordenadores.find((o) => o.id === "mbp16");
  assert.equal(studio.activo, true);
  assert.deepEqual(studio.agentes.map((a) => a.nombre), ["Trinity", "Neo"]);
  assert.deepEqual(mini.agentes.map((a) => a.nombre), ["Oráculo", "Morfeo"]);
  assert.equal(p14.activo, false);
  assert.equal(p14.agentes.length, 0);
  assert.equal(p16.agentes.length, 0);
  assert.ok(studio.agentes.every((a) => a.aqui === "asignado"));
  assert.equal(studio.bola, "amarillo"); assert.equal(p16.bola, "amarillo");
  assert.equal(studio.vivo.estado, "sin-dato");
  assert.equal(por.Trinity.bola, "amarillo"); // asignado, sin confirmar
  assert.equal(por.Trinity.puedeEncargar, true);
  assert.equal(por.Trinity.destinoEncargo.id, "trinity-macstudio");
});

test("misión en curso: lugar y entrega confirmados; título, número y desde cuándo", () => {
  const v = construirVista({
    asignacion: configVacia(),
    ahora: T0,
    bandejas: {
      Neo: [{
        id: 7858, etiqueta: "#7858.11.29", status: "in_progress", target_machine: "macstudio",
        text: TEXTO_NEO, ts: "2026-11-29T17:15:00Z", ack_at: "2026-11-29T17:16:00Z",
        in_progress_at: "2026-11-29T17:16:00Z",
      }],
      Trinity: [{ id: 1, status: "pending", text: "Otra", ts: "2026-11-29T10:00:00Z" }],
    },
  });
  const neo = v.agentes.find((a) => a.nombre === "Neo");
  assert.equal(neo.estado, "en_curso");
  assert.equal(neo.estado_es, "en curso");
  assert.equal(neo.certezaLugar, "confirmado");
  assert.equal(neo.certezaEntrega, "confirmado");
  assert.equal(neo.confirmado.equipo, "MacStudio");
  assert.equal(neo.confirmado.entrega, "cli");
  assert.equal(neo.mision.encargo, 7858);
  assert.match(neo.mision.titulo, /visualizador de espectro/i);
  assert.equal(neo.mision.desde, "29-11-2026 18:16");
  assert.equal(v.agentes.find((a) => a.nombre === "Trinity").estado, "libre");
  const studioNeo = v.ordenadores.find((o) => o.id === "macstudio").agentes.find((a) => a.nombre === "Neo");
  assert.equal(studioNeo.aqui, "confirmado");
  assert.equal(neo.bola, "verde");
  assert.equal(v.agentes.find((a) => a.nombre === "Trinity").bola, "amarillo");
});

test("si el encargo confirma otro ordenador (encendido y con el agente activo), se ve ahí como confirmado y en el asignado también", () => {
  const cfg = normalizarConfig({
    ordenadores: { mbp14: { activo: true } },
    asignaciones: { "trinity-mbp14": { activo: true, entrega: "desktop" } },
  });
  const v = construirVista({
    asignacion: cfg,
    ahora: T0,
    bandejas: {
      Trinity: [{
        id: 7900, status: "in_progress", target_machine: "macbookpronegro14",
        text: TEXTO_TRI, ack_at: "2026-11-29T17:00:00Z", in_progress_at: "2026-11-29T17:00:00Z",
        ts: "2026-11-29T16:50:00Z",
      }],
    },
  });
  const tri = v.agentes.find((a) => a.nombre === "Trinity");
  assert.equal(tri.asignado.equipo, "MacStudio");
  assert.equal(tri.confirmado.equipo, "MacBookPro14");
  assert.equal(tri.certezaLugar, "confirmado");
  assert.equal(tri.certezaEntrega, "confirmado");
  assert.equal(tri.confirmado.entrega, "desktop");
  const ids = Object.fromEntries(v.ordenadores.map((o) => [o.id, o.agentes.map((a) => a.nombre + ":" + a.aqui)]));
  assert.ok(ids.macstudio.includes("Trinity:asignado"));
  assert.ok(ids.mbp14.includes("Trinity:confirmado"));
});

test("agente u ordenador apagado se marca desactivado; sin inventar misión", () => {
  const cfg = normalizarConfig({
    ordenadores: { macmini: { activo: false } },
    asignaciones: { "neo-macstudio": { activo: false, entrega: "cli" } },
  });
  const v = construirVista({ asignacion: cfg, bandejas: {}, ahora: T0 });
  const neo = v.agentes.find((a) => a.nombre === "Neo");
  const mor = v.agentes.find((a) => a.nombre === "Morfeo");
  assert.equal(neo.desactivado, true);
  assert.equal(neo.estado, "desactivado");
  assert.equal(neo.certezaLugar, null);
  assert.equal(mor.desactivado, true);
  assert.equal(v.ordenadores.find((o) => o.id === "macmini").activo, false);
  assert.ok(v.ordenadores.find((o) => o.id === "macmini").agentes.some((a) => a.nombre === "Morfeo" && a.estado === "desactivado"));
});

test("GET /api/win95/ver-agentes exige login y no inventa estados", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesionPersona();
  const env = envBase(kv, firma);
  const bandejas = {
    Neo: [{
      id: 7858, etiqueta: "#7858.11.29", status: "in_progress", target_persona: "Neo",
      target_machine: "macstudio", text: "espectro corto", ts: "2026-11-29T17:15:00Z", ack_at: "2026-11-29T17:16:00Z",
    }],
  };
  const detalle = {
    7858: {
      id: 7858, status: "in_progress", target_persona: "Neo", target_machine: "macstudio",
      text: TEXTO_NEO, ack_at: "2026-11-29T17:16:00Z", in_progress_at: "2026-11-29T17:16:00Z",
    },
  };
  const { f } = red(bandejas, detalle);
  assert.equal((await getVista({ request: new Request("https://www.admira.live" + VER_AGENTES_URL), env, fetchImpl: f })).status, 401);
  const r = await getVista({
    request: new Request("https://www.admira.live" + VER_AGENTES_URL, { headers: { cookie } }),
    env, fetchImpl: f, ahora: T0,
  });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.ok, true);
  const neo = j.agentes.find((a) => a.nombre === "Neo");
  assert.equal(neo.mision.encargo, 7858);
  assert.equal(neo.certezaEntrega, "confirmado");
  assert.equal(neo.mision.entrega, "cli");
  assert.equal(JSON.stringify(j).includes("espectro corto") || JSON.stringify(j).includes(TEXTO_NEO.split("\n")[2]), false);
  assert.equal(j.agentes.find((a) => a.nombre === "Trinity").estado, "libre");
  // 503 sin almacén
  const env2 = { ...env, CHAT_KV: null, CONSUMOS_KV: kvMem() };
  // CONSUMOS_KV still provides store via fallback? kvAsignacion uses CHAT_KV || RECORTE_KV || CONSUMOS_KV
  // wipe all
  const env3 = { PUERTA_FIRMA: firma };
  assert.equal((await getVista({ request: new Request("https://www.admira.live" + VER_AGENTES_URL, { headers: { cookie } }), env: env3, fetchImpl: f })).status, 503);
});

test("un in_progress de más de 24 h no es la misión actual: se marca «encargo antiguo sin cerrar»", () => {
  const v = construirVista({
    asignacion: configVacia(),
    ahora: T0,
    bandejas: {
      Neo: [
        { id: 7621, status: "in_progress", target_machine: "macstudio", text: "Retoma de #7612 (Screen sync AdmiraNeXT01–05), sesión nueva. Cuando los cuatro estén listos.", ts: "2026-11-19T07:30:00Z", ack_at: "2026-11-19T07:36:00Z", in_progress_at: "2026-11-19T07:36:00Z" },
        { id: 7858, status: "in_progress", target_machine: "macstudio", text: TEXTO_NEO, ts: "2026-11-29T17:15:00Z", ack_at: "2026-11-29T17:16:00Z", in_progress_at: "2026-11-29T17:16:00Z" },
      ],
    },
  });
  const neo = v.agentes.find((a) => a.nombre === "Neo");
  assert.equal(neo.mision.encargo, 7858);
  assert.equal(neo.estado, "en_curso");
  assert.equal(neo.antiguos.length, 1);
  assert.equal(neo.antiguos[0].encargo, 7621);
  assert.equal(neo.antiguos[0].estado_es, "encargo antiguo sin cerrar");
  const soloViejo = construirVista({
    asignacion: configVacia(),
    ahora: T0,
    bandejas: { Neo: [{ id: 7621, status: "in_progress", target_machine: "macstudio", text: "Screen sync antiguo", ts: "2026-11-19T07:30:00Z", ack_at: "2026-11-19T07:36:00Z" }] },
  }).agentes.find((a) => a.nombre === "Neo");
  assert.equal(soloViejo.estado, "libre");
  assert.equal(soloViejo.confirmado, null);
  assert.equal(soloViejo.mision, null);
  assert.equal(soloViejo.antiguos[0].encargo, 7621);
  assert.equal(soloViejo.bola, "amarillo");
});

test("confirmado no coloca a un agente en un ordenador apagado (Trinity en el MBP16)", () => {
  const v = construirVista({
    asignacion: configVacia(), // mbp16 apagado, Trinity no está activa ahí
    ahora: T0,
    bandejas: {
      Trinity: [{
        id: 7855, status: "in_progress", target_machine: "macbookpro16",
        text: "En Admira Media Player: lista lateral. Entrega pedida: CLI.",
        ts: "2026-11-29T17:00:00Z", ack_at: "2026-11-29T17:01:00Z", in_progress_at: "2026-11-29T17:01:00Z",
      }],
    },
  });
  const tri = v.agentes.find((a) => a.nombre === "Trinity");
  assert.equal(tri.asignado.equipo, "MacStudio");
  assert.equal(tri.confirmado, null);
  assert.equal(tri.certezaLugar, "asignado");
  assert.equal(tri.estado, "libre");
  assert.equal(tri.bola, "amarillo");
  assert.match(tri.avisoLugar, /ordenador apagado/);
  assert.equal(tri.mision.encargo, 7855); // se ve el dato, pero no como confirmado en el portátil
  const p16 = v.ordenadores.find((o) => o.id === "mbp16");
  assert.equal(p16.activo, false);
  assert.equal(p16.bola, "amarillo");
  assert.equal(p16.vivo.estado, "sin-dato");
  assert.equal(p16.agentes.some((a) => a.nombre === "Trinity"), false);
  assert.ok(lugarConfirmable(configVacia(), "Trinity", "macbookpro16").ok === false);
});

test("las bolas del ordenador pintan el latido en vivo, no la asignación de Herramientas", () => {
  const cfg = normalizarConfig({ asignaciones: { "neo-macstudio": { activo: false, entrega: "cli" } } });
  const v = construirVista({ asignacion: cfg, bandejas: {}, ahora: T0 });
  assert.equal(v.ordenadores.find((o) => o.id === "macstudio").activo, true);
  assert.equal(v.ordenadores.find((o) => o.id === "macstudio").bola, "amarillo");
  assert.equal(v.ordenadores.find((o) => o.id === "macstudio").bola_es, "sin datos");
  assert.equal(v.ordenadores.find((o) => o.id === "mbp14").activo, false);
  assert.equal(v.ordenadores.find((o) => o.id === "mbp14").bola, "amarillo");
  assert.equal(v.agentes.find((a) => a.nombre === "Trinity").bola, "amarillo");
  assert.equal(v.agentes.find((a) => a.nombre === "Neo").bola, "rojo");
  assert.equal(v.agentes.find((a) => a.nombre === "Neo").puedeEncargar, false);
});

test("cada ordenador tiene una fila de Grok Bot; la bola sigue el latido", () => {
  const v0 = construirVista({ asignacion: configVacia(), bandejas: {}, ahora: T0 });
  for (const o of v0.ordenadores) {
    assert.ok(o.grokbot, o.id);
    assert.equal(o.grokbot.nombre, "Grok Bot");
    assert.equal(o.grokbot.bola, "amarillo");
    assert.equal(o.grokbot.puedeAbrir, true);
    assert.equal(o.grokbot.puedeCerrar, true);
    assert.equal(o.grokbot.destinoEncargo.entrega, "desktop");
  }
  const v1 = construirVista({
    asignacion: configVacia(), bandejas: {}, ahora: T0,
    latidos: { "grokbot@macmini": { persona: "GrokBot", maquina: "macmini", grokbot: "abierto", ts: T0 } },
  });
  assert.equal(v1.ordenadores.find((o) => o.id === "macmini").grokbot.bola, "verde");
  assert.equal(v1.ordenadores.find((o) => o.id === "macstudio").grokbot.bola, "amarillo");
});

test("Bandeja: menú Ver abre Ordenadores y agentes; el diálogo es sencillo y se puede actualizar", () => {
  assert.match(html, /data-ml-menu="ver"/);
  assert.match(html, /\{l:'Ordenadores y agentes\.\.\.',fn:openVerAg\}/);
  assert.match(html, /id="veragw"/);
  assert.match(html, /Ordenadores y agentes/);
  assert.match(html, /api\/win95\/ver-agentes/);
  assert.match(html, /id="verAgAct"/);
  assert.match(html, /function verAgPintar\(/);
  assert.match(html, /confirmado|asignado/);
  assert.match(html, /sin misión en curso/);
  assert.match(html, /Encargar/);
  assert.match(html, /function verAgAjustar\(/);
  assert.match(html, /verbola/);
  assert.match(html, /win95-verag-plegado/);
  assert.match(html, /encargo antiguo sin cerrar/);
  assert.match(html, /verAgEncEnt/);
  assert.match(html, /#veragw #verAgList\{[^}]*min-height:0/);
  assert.match(html, /#veragw #verAgList\{[^}]*overflow:auto/);
  assert.match(html, /#veragw\.dlg \.body\{[^}]*min-height:0/);
  assert.match(html, /#veragw\.dlg \.body\{[^}]*overflow:hidden/);
  assert.match(html, /id="verAgAyuda"/);
  assert.match(html, /verag-foot/);
  assert.match(html, /data-max="veragw"/);
  assert.match(html, /w\.style\.display='flex'/);
  assert.doesNotMatch(html, /cursor:\s*none/);
  assert.match(html, /latido /);
  assert.match(html, /hora de Madrid/);
  assert.match(html, /agentesVivos/);
  assert.match(html, /verAgFilaAbierto/);
  assert.match(html, /Nada abierto ahora en este equipo/);
  assert.match(html, /lo que está realmente abierto/);
  assert.doesNotMatch(html, /Ningún agente asignado ni confirmado aquí/);
  assert.match(html, /vigilantes aún pueden no cambiar solos/);
  assert.match(html, /btnabrir/);
  assert.match(html, /btncerrar/);
  assert.match(html, /function verAgAbrirControl\(/);
  assert.match(html, /verAgCtrlEnt/);
  assert.match(html, /Cerrar pide confirmación/);
  assert.match(html, /api\/win95\/control/);
  assert.match(html, /verAgFilaGrok/);
  assert.match(html, /se cortará la conversación en esa pantalla/);
});

test("la vista no reutiliza el endpoint de asignación para pintar misiones", () => {
  assert.notEqual(VER_AGENTES_URL, ASIGNACION_URL);
  assert.match(readFileSync(join(raiz, "functions/api/win95/ver-agentes.js"), "utf8"), /construirVista/);
  assert.match(readFileSync(join(raiz, "functions/api/win95/ver-agentes.js"), "utf8"), /construirFlota/);
});

test("AdmiraNeXT01–05 salen como los pilares, en Planeta, y los MBP en línea aunque la asignación esté apagada", () => {
  const T = Date.parse("2026-11-30T11:42:00Z"); // 12:42 Madrid
  const flota = {
    ok: true,
    equipos: [
      { id: "macstudio", estado: "en-linea", haceS: 2, agentes: ["Neo"], fuentes: ["latido de presencia"] },
      { id: "mbp14", estado: "en-linea", haceS: 2, agentes: ["Neo", "Trinity"], fuentes: ["latido de presencia", "registro de la flota"] },
      { id: "mbp16", estado: "en-linea", haceS: 4, agentes: ["Oráculo"], fuentes: ["registro de la flota"] },
      { id: "admiranext03", estado: "sin-dato", haceS: null, agentes: [], fuentes: [] },
    ],
  };
  const v = construirVista({ asignacion: configVacia(), bandejas: {}, ahora: T, flota });
  const ids = v.ordenadores.map((o) => o.id);
  assert.deepEqual(ids.slice(0, 4), ["macstudio", "macmini", "mbp14", "mbp16"]);
  assert.deepEqual(ids.slice(4), ["admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05"]);
  const p03 = v.ordenadores.find((o) => o.id === "admiranext03");
  assert.equal(p03.etiqueta, "AdmiraNeXT03");
  assert.equal(p03.ubicacion, "Planeta");
  assert.equal(p03.activo, false);
  assert.equal(p03.asignacion_es, "sin asignación de misiones");
  assert.equal(p03.bola, "amarillo");
  assert.equal(p03.vivo.estado, "sin-dato");
  const p14 = v.ordenadores.find((o) => o.id === "mbp14");
  assert.equal(p14.activo, false, "la asignación del MBP14 sigue apagada por defecto");
  assert.equal(p14.bola, "verde");
  assert.equal(p14.bola_es, "en línea");
  assert.equal(p14.vivo.estado, "en-linea");
  assert.equal(p14.vivo.hora, "30-11-2026 12:41");
  assert.deepEqual(p14.agentesVivos, ["Neo", "Trinity"]);
  const p16 = v.ordenadores.find((o) => o.id === "mbp16");
  assert.equal(p16.bola, "verde");
  assert.equal(p16.ubicacion, "portátil");
  const studio = v.ordenadores.find((o) => o.id === "macstudio");
  assert.equal(studio.ubicacion, "Lab AdmiraNeXT");
  assert.equal(studio.bola, "verde");
  const mini = v.ordenadores.find((o) => o.id === "macmini");
  assert.equal(mini.bola, "amarillo");
  assert.equal(vivoDe(flota, "mbp14", T).estado_es, ESTADO_VIVO_ES["en-linea"]);
});

test("un MBP fuera de línea se pinta en rojo aunque se le asigne una misión", () => {
  const T = Date.parse("2026-11-30T11:42:00Z");
  const v = construirVista({
    asignacion: normalizarConfig({ ordenadores: { mbp14: { activo: true } } }),
    bandejas: {},
    ahora: T,
    flota: { ok: true, equipos: [{ id: "mbp14", estado: "fuera", haceS: 3600, agentes: [], ultimosAgentes: ["Neo"], fuentes: ["registro de la flota"] }] },
  });
  const p14 = v.ordenadores.find((o) => o.id === "mbp14");
  assert.equal(p14.activo, true);
  assert.equal(p14.bola, "rojo");
  assert.equal(p14.bola_es, "fuera de línea");
  assert.equal(p14.vivo.hora, "30-11-2026 11:42");
});

test("el compositor de Encargar puede anular la entrega CLI / app en el POST del Arquitecto", () => {
  const src = readFileSync(join(raiz, "functions/api/win95/arquitecto.js"), "utf8");
  assert.match(src, /if \(ent === "cli" \|\| ent === "desktop"\) v\.destino\.entrega = ent;/);
});

test("en un AdmiraNeXT se ve lo abierto de verdad (Claude, Codex, Grok Bot y la sesión) aunque no haya asignación", () => {
  const T = Date.parse("2026-11-30T13:00:00Z"); // 14:00 Madrid
  assert.equal(inferirGrok({ grokbot: "desconocido" }, { runtimes: [{ runtime: "Grok Bot", superficie: "desktop" }] }), "abierto");
  assert.equal(inferirGrok({}, { runtimes: [{ runtime: "Claude", superficie: "desktop" }] }), "cerrado");
  assert.equal(inferirGrok({}, { agentes: ["Neo"] }), "desconocido");
  const flota = {
    ok: true,
    equipos: [{
      id: "admiranext05", estado: "en-linea", haceS: 5,
      agentes: ["Morfeo"],
      runtimes: [
        { runtime: "Claude", superficie: "desktop" },
        { runtime: "Codex", superficie: "desktop" },
        { runtime: "Grok Bot", superficie: "desktop" },
      ],
      fuentes: ["latido de presencia", "registro de la flota"],
    }],
  };
  const v = construirVista({
    asignacion: configVacia(),
    bandejas: {},
    ahora: T,
    flota,
    latidos: { "morfeo@admiranext05": { persona: "Morfeo", maquina: "admiranext05", cli: "cerrado", desktop: "abierto", ts: T } },
  });
  const p05 = v.ordenadores.find((o) => o.id === "admiranext05");
  assert.equal(p05.bola, "verde");
  assert.equal(p05.activo, false);
  assert.deepEqual(p05.agentes.map((a) => a.nombre + ":" + a.aqui), ["Morfeo:abierto"]);
  assert.equal(p05.agentes[0].proceso.desktop, "abierto");
  assert.deepEqual(p05.abiertos.map((a) => a.nombre + ":" + a.entrega), ["Claude:desktop", "Codex:desktop"]);
  assert.ok(p05.ahoraAbierto.includes("Claude (app de escritorio)"));
  assert.ok(p05.ahoraAbierto.includes("Codex (app de escritorio)"));
  assert.ok(p05.ahoraAbierto.includes("Morfeo") || p05.ahoraAbierto.some((s) => s.startsWith("Morfeo")));
  assert.equal(p05.grokbot.proceso.grokbot, "abierto");
  assert.equal(p05.grokbot.estado_es, "app abierta");
  const p03 = v.ordenadores.find((o) => o.id === "admiranext03");
  assert.deepEqual(p03.abiertos, []);
  assert.equal(p03.grokbot.proceso.grokbot, "desconocido");
  assert.deepEqual(abiertosDe({ runtimes: [{ runtime: "Grok Bot", superficie: "desktop" }] }), []);
  assert.equal(construirGrok("admiranext05", {}, { runtimes: [{ runtime: "Grok Bot", superficie: "desktop" }] }).proceso.grokbot, "abierto");
});

test("Cerrar usa la app si está abierta y el CLI no (el caso de Neo en el Mac Studio)", () => {
  assert.equal(modoControl({ cli: "cerrado", desktop: "abierto" }, "cli", "cerrar"), "desktop");
  assert.equal(modoControl({ cli: "abierto", desktop: "cerrado" }, "desktop", "cerrar"), "cli");
  assert.equal(modoControl({ cli: "abierto", desktop: "abierto" }, "cli", "cerrar"), "cli");
  assert.equal(modoControl({ cli: "cerrado", desktop: "cerrado" }, "cli", "cerrar"), "cli");
  assert.equal(modoControl({ cli: "cerrado", desktop: "abierto" }, "cli", "abrir"), "cli");
  assert.equal(modoControl({ cli: "abierto", desktop: "cerrado" }, "cli", "abrir"), "desktop");
  assert.match(html, /function verAgModoControl/);
  assert.match(html, /if\(desk&&!cli\) return 'desktop'/);
  assert.match(html, /La app de .+ seguirá abierta/);
});
