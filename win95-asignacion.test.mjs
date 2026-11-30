import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ASIGNACION_URL, KEY_ASIGNACION, ORDENADORES, AGENTES, ASIGNACIONES_DEFECTO, ENTREGA_DEFECTO,
  configVacia, normalizarConfig, destinosDefecto, destinosPosibles, destinoPorId, destinoId,
  permitidoLanzar, rutaDePersona, destinosVigentes, resumenAsignacion, asignacionDe, etiquetaDestinoAsig,
  MINUTOS_DEFECTO, temporizadorActivo, minutoDe, siguienteSlot, etiquetaMinuto,
} from "./win95-asignacion-lib.mjs";
import { DESTINOS_ARQ, destinoArq, textoMision, validarEnvio } from "./win95-arquitecto-lib.mjs";
import { tick } from "./functions/_win95-contador.js";
import { onRequestGet as getAsig, onRequestPost as postAsig } from "./functions/api/win95/asignacion.js";
import { onRequestPost as postArq } from "./functions/api/win95/arquitecto.js";
import { PLAZO_MS, keyDoc } from "./win95-contador-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const T0 = Date.parse("2026-11-29T15:45:00Z"); // 16:45 Madrid

function kvMem() {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } };
}
async function sesionPersona() {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-asignacion-0123456789abcdef";
  return { firma, cookie: `${COOKIE}=${(await emitir(firma, "persona", "arquitecto")).valor}` };
}
function red() {
  const enviados = [];
  let n = 9300;
  const f = async (url, o = {}) => {
    const u = String(url);
    if (u.includes("/api/public/inbox")) return new Response(JSON.stringify({ items: [] }), { status: 200 });
    if (u.endsWith("/api/bot-inbox") && o.method === "POST") {
      const b = JSON.parse(o.body); n += 1; enviados.push({ id: n, ...b });
      return new Response(JSON.stringify({ ok: true, id: n, etiqueta: "#" + n }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  };
  return { f, enviados };
}
const envBase = (kv, firma) => ({ CHAT_KV: kv, CONSUMOS_KV: kvMem(), ADMIRA_TELEGRAM_PANEL_KEY: "k-test", PUERTA_FIRMA: firma });

test("por defecto: MacStudio (Trinity+Neo) y MacMini (Oráculo+Morfeo) encendidos, portátiles apagados, entrega CLI", () => {
  assert.deepEqual(ORDENADORES.map((o) => o.etiqueta), ["MacStudio", "MacMini", "MacBookPro14", "MacBookPro16", "AdmiraNeXT01", "AdmiraNeXT02", "AdmiraNeXT03", "AdmiraNeXT04", "AdmiraNeXT05"]);
  assert.deepEqual(ORDENADORES.filter((o) => o.activoDefecto).map((o) => o.id), ["macstudio", "macmini"]);
  assert.equal(ORDENADORES.find((o) => o.id === "mbp14").maquina, "macbookpronegro14");
  assert.equal(ORDENADORES.find((o) => o.id === "mbp16").maquina, "macbookpro16");
  assert.equal(ORDENADORES.find((o) => o.id === "admiranext03").ubicacion, "Planeta");
  assert.equal(ORDENADORES.find((o) => o.id === "macstudio").ubicacion, "Lab AdmiraNeXT");
  assert.ok(ORDENADORES.filter((o) => o.id.startsWith("admiranext")).every((o) => o.ubicacion === "Planeta" && o.activoDefecto === false));
  assert.equal(ENTREGA_DEFECTO, "cli");
  const c = configVacia();
  assert.equal(c.ordenadores.macstudio.activo, true);
  assert.equal(c.ordenadores.macmini.activo, true);
  assert.equal(c.ordenadores.mbp14.activo, false);
  assert.equal(c.ordenadores.mbp16.activo, false);
  assert.equal(c.ordenadores.admiranext01.activo, false);
  assert.equal(c.ordenadores.admiranext05.activo, false);
  assert.equal(asignacionDe(c, "trinity", "macstudio").vigente, true);
  assert.equal(asignacionDe(c, "neo", "macstudio").vigente, true);
  assert.equal(asignacionDe(c, "oraculo", "macmini").vigente, true);
  assert.equal(asignacionDe(c, "morfeo", "macmini").vigente, true);
  assert.equal(asignacionDe(c, "trinity", "macmini").vigente, false);
  assert.equal(asignacionDe(c, "trinity", "mbp14").vigente, false);
  assert.equal(asignacionDe(c, "neo", "mbp16").entrega, "cli");
  const vig = destinosVigentes(c).map((d) => d.id);
  assert.deepEqual(vig, ["trinity-macstudio", "neo-macstudio", "morfeo-macmini", "oraculo-macmini"]);
  assert.deepEqual(destinosDefecto().map((d) => d.id), DESTINOS_ARQ.map((d) => d.id));
  assert.equal(destinosPosibles().length, ORDENADORES.length * AGENTES.length);
  assert.equal(destinosPosibles().length, 36);
  assert.equal(destinoArq("trinity-mbp14").maquina, "macbookpronegro14");
  assert.equal(destinoArq("oraculo-mbp16").equipo, "MacBookPro16");
  assert.equal(permitidoLanzar(c, "Trinity", "macstudio"), true);
  assert.equal(permitidoLanzar(c, "Trinity", "macbookpronegro14"), false);
});


test("temporizador: Trinity :00, Neo :15, Oráculo :30, Morfeo :45; minutos editables y se puede apagar", () => {
  assert.deepEqual(MINUTOS_DEFECTO, { Trinity: 0, Neo: 15, Oraculo: 30, Morfeo: 45 });
  const c = configVacia();
  assert.equal(temporizadorActivo(c), true);
  assert.equal(minutoDe(c, "Trinity"), 0);
  assert.equal(minutoDe(c, "Neo"), 15);
  assert.equal(minutoDe(c, "Oraculo"), 30);
  assert.equal(minutoDe(c, "Morfeo"), 45);
  assert.equal(etiquetaMinuto(5), ":05");
  // 16:45 Madrid (T0) → siguiente :00 es 17:00, :15 es 17:15, :45 es 17:45 (no 16:45: el slot actual ya pasó o es ahora, es estrictamente después)
  const t0 = Date.parse("2026-11-29T15:45:00Z"); // 16:45 Madrid
  const h = (ms) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms));
  assert.equal(h(siguienteSlot(0, t0)), "17:00");
  assert.equal(h(siguienteSlot(15, t0)), "17:15");
  assert.equal(h(siguienteSlot(30, t0)), "17:30");
  assert.equal(h(siguienteSlot(45, t0)), "17:45");
  assert.equal(h(siguienteSlot(45, t0 - 1000)), "16:45"); // 16:44:59 → este :45
  assert.equal(h(siguienteSlot(0, Date.parse("2026-11-29T12:10:00Z"))), "14:00"); // 13:10 Madrid
  assert.equal(h(siguienteSlot(0, Date.parse("2026-11-29T13:00:00Z"))), "15:00"); // 14:00 en punto → la siguiente hora
  assert.equal(h(siguienteSlot(0, Date.parse("2026-11-29T22:50:00Z"))), "00:00"); // 23:50 → medianoche
  const apagado = normalizarConfig({ temporizador: { activo: false, minutos: { Trinity: 10, neo: 20 } } });
  assert.equal(temporizadorActivo(apagado), false);
  assert.equal(minutoDe(apagado, "Trinity"), 10);
  assert.equal(minutoDe(apagado, "Neo"), 20);
  assert.equal(minutoDe(apagado, "Morfeo"), 45);
  assert.equal(h(siguienteSlot(10, t0)), "17:10");
});

test("se puede apagar un ordenador o un agente, y reasignar un DeepAgent a un portátil con app de escritorio", () => {
  const c = normalizarConfig({
    ordenadores: { macstudio: { activo: false }, mbp14: { activo: true } },
    asignaciones: [
      { ordenador: "macstudio", agente: "trinity", activo: false },
      { destino: "trinity-mbp14", activo: true, entrega: "desktop" },
      { equipo: "MacBookPro16", persona: "Neo", activo: true, entrega: "CLI" },
    ],
  });
  assert.equal(c.ordenadores.macstudio.activo, false);
  assert.equal(c.ordenadores.mbp14.activo, true);
  assert.equal(c.ordenadores.mbp16.activo, false, "MBP16 sigue apagado: Neo no queda vigente ahí");
  assert.equal(permitidoLanzar(c, "Trinity", "macstudio"), false);
  assert.equal(permitidoLanzar(c, "Trinity", "macbookpronegro14"), true);
  assert.equal(asignacionDe(c, "trinity", "mbp14").entrega, "desktop");
  const ruta = rutaDePersona(c, "Trinity");
  assert.equal(ruta.id, "trinity-mbp14");
  assert.equal(ruta.entrega, "desktop");
  // MacStudio apagado y MBP16 (donde se marcó a Neo) también apagado: Neo no tiene ruta.
  assert.equal(rutaDePersona(c, "Neo"), null);
  assert.match(etiquetaDestinoAsig(ruta), /Trinity · MacBookPro14 · app de escritorio/);
});

test("rutaDePersona prefiere el equipo por defecto si sigue vigente", () => {
  const c = normalizarConfig({
    ordenadores: { mbp14: { activo: true } },
    asignaciones: { "trinity-mbp14": { activo: true, entrega: "cli" } },
  });
  assert.equal(rutaDePersona(c, "Trinity").id, "trinity-macstudio", "Studio sigue activo y Trinity sigue asignada ahí");
  const c2 = normalizarConfig({
    ordenadores: { macstudio: false, mbp14: { activo: true } },
    asignaciones: { "trinity-mbp14": { activo: true, entrega: "desktop" } },
  });
  assert.equal(rutaDePersona(c2, "Trinity").id, "trinity-mbp14");
});

test("texto de la misión refleja CLI o app de escritorio", () => {
  const cli = textoMision({ destino: destinoPorId("trinity-macstudio"), accion: "Haz una bandera ASCII", ahora: T0 });
  assert.match(cli, /ventana de Terminal/);
  assert.match(cli, /Entrega pedida: CLI/);
  const desk = textoMision({ destino: { ...destinoPorId("trinity-mbp14"), entrega: "desktop" }, accion: "Haz una bandera ASCII", ahora: T0 });
  assert.match(desk, /app de escritorio \(no en la CLI\)/);
  assert.match(desk, /Entrega pedida: app de escritorio/);
  assert.ok(validarEnvio({ para: "neo-mbp16", accion: "Prueba en el MBP16", msg_id: "x1" }).ok);
});

test("GET/POST /api/win95/asignacion exige login, guarda y restaura predeterminados", async () => {
  const { firma, cookie } = await sesionPersona();
  const kv = kvMem();
  const env = envBase(kv, firma);
  const headers = { cookie, Origin: "https://www.admira.live", "content-type": "application/json" };
  const get = (h = { cookie }) => getAsig({ request: new Request("https://www.admira.live" + ASIGNACION_URL, { headers: h }), env });
  assert.equal((await getAsig({ request: new Request("https://www.admira.live" + ASIGNACION_URL), env })).status, 401);
  const a = await (await get()).json();
  assert.equal(a.ok, true);
  assert.deepEqual(a.ordenadores.map((o) => [o.etiqueta, o.activo]), [["MacStudio", true], ["MacMini", true], ["MacBookPro14", false], ["MacBookPro16", false], ["AdmiraNeXT01", false], ["AdmiraNeXT02", false], ["AdmiraNeXT03", false], ["AdmiraNeXT04", false], ["AdmiraNeXT05", false]]);
  assert.equal(a.destinos.length, 4);
  assert.equal(a.temporizador.activo, true);
  assert.deepEqual(a.temporizador.minutos, { Trinity: 0, Neo: 15, Oraculo: 30, Morfeo: 45 });
  assert.deepEqual(a.temporizador.agentes.map((x) => [x.nombre, x.minuto]), [["Trinity", 0], ["Neo", 15], ["Oráculo", 30], ["Morfeo", 45]]);
  assert.match(a.nota, /vigilantes aún no cambian/);
  const r = await postAsig({
    request: new Request("https://www.admira.live" + ASIGNACION_URL, {
      method: "POST", headers,
      body: JSON.stringify({ ordenadores: { macstudio: { activo: false }, mbp14: { activo: true } }, asignaciones: { "trinity-mbp14": { activo: true, entrega: "desktop" } } }),
    }),
    env,
  });
  const j = await r.json();
  assert.equal(j.ok, true);
  assert.equal(j.ordenadores.find((o) => o.id === "macstudio").activo, false);
  assert.equal(j.ordenadores.find((o) => o.id === "mbp14").activo, true);
  const tri = j.ordenadores.find((o) => o.id === "mbp14").agentes.find((a) => a.id === "trinity");
  assert.equal(tri.activo, true); assert.equal(tri.entrega, "desktop"); assert.equal(tri.vigente, true);
  assert.ok(j.destinos.some((d) => d.id === "trinity-mbp14"));
  assert.ok(kv.m.has(KEY_ASIGNACION));
  const tm = await (await postAsig({
    request: new Request("https://www.admira.live" + ASIGNACION_URL, {
      method: "POST", headers,
      body: JSON.stringify({ temporizador: { activo: false, minutos: { Trinity: 5, Neo: 20, Oraculo: 35, Morfeo: 50 } } }),
    }),
    env,
  })).json();
  assert.equal(tm.temporizador.activo, false);
  assert.deepEqual(tm.temporizador.minutos, { Trinity: 5, Neo: 20, Oraculo: 35, Morfeo: 50 });
  const rest = await (await postAsig({
    request: new Request("https://www.admira.live" + ASIGNACION_URL, { method: "POST", headers, body: JSON.stringify({ restaurar: true }) }),
    env,
  })).json();
  assert.equal(rest.restaurado, true);
  assert.equal(rest.ordenadores.find((o) => o.id === "macstudio").activo, true);
  assert.equal(rest.ordenadores.find((o) => o.id === "mbp14").activo, false);
  assert.equal(rest.temporizador.activo, true);
  assert.deepEqual(rest.temporizador.minutos, { Trinity: 0, Neo: 15, Oraculo: 30, Morfeo: 45 });
  assert.equal((await postAsig({
    request: new Request("https://www.admira.live" + ASIGNACION_URL, { method: "POST", headers: { cookie, Origin: "https://otro.example", "content-type": "application/json" }, body: JSON.stringify({ restaurar: true }) }),
    env,
  })).status, 403, "POST de otro origen");
});

test("Nuevo mensaje: rechaza un destino desactivado; acepta un portátil activado", async () => {
  const { firma, cookie } = await sesionPersona();
  const kv = kvMem();
  const net = red();
  const env = envBase(kv, firma);
  const headers = { cookie, Origin: "https://www.admira.live", "content-type": "application/json" };
  await postAsig({
    request: new Request("https://www.admira.live" + ASIGNACION_URL, { method: "POST", headers, body: JSON.stringify({ ordenadores: { macstudio: { activo: false }, mbp14: { activo: true } }, asignaciones: { "trinity-mbp14": { activo: true, entrega: "desktop" } } }) }),
    env,
  });
  const no = await postArq({
    request: new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", headers, body: JSON.stringify({ para: "trinity-macstudio", accion: "Bandera ASCII de prueba en Studio", msg_id: "asig-1" }) }),
    env, fetchImpl: net.f,
  });
  assert.equal(no.status, 403);
  assert.match((await no.json()).error, /desactivado/);
  assert.equal(net.enviados.length, 0);
  const si = await postArq({
    request: new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", headers, body: JSON.stringify({ para: "trinity-mbp14", accion: "Bandera ASCII de prueba en el MBP14", msg_id: "asig-2" }) }),
    env, fetchImpl: net.f,
  });
  const j = await si.json();
  assert.equal(si.status, 201);
  assert.equal(j.entrega, "desktop");
  assert.equal(net.enviados.length, 1);
  assert.equal(net.enviados[0].target_machine, "macbookpronegro14");
  assert.match(net.enviados[0].text, /app de escritorio/);
});

test("cron: no lanza a un agente desactivado; si Studio está apagado y Trinity está en el MBP14, va allí", async () => {
  const { firma, cookie } = await sesionPersona();
  const kv = kvMem();
  const net = red();
  const env = envBase(kv, firma);
  const headers = { cookie, Origin: "https://www.admira.live", "content-type": "application/json" };
  await tick({ env, f: net.f, ahora: T0 });
  await postAsig({
    request: new Request("https://www.admira.live" + ASIGNACION_URL, {
      method: "POST", headers,
      body: JSON.stringify({
        ordenadores: { macstudio: { activo: false }, macmini: { activo: true }, mbp14: { activo: true } },
        asignaciones: { "trinity-macstudio": { activo: false }, "trinity-mbp14": { activo: true, entrega: "cli" }, "neo-macstudio": { activo: true } },
      }),
    }),
    env,
  });
  const r = await tick({ env, f: net.f, ahora: T0 + PLAZO_MS + 30e3 });
  const fila = Object.fromEntries(r.agentes.map((a) => [a.agente, a]));
  assert.equal(fila.Neo.accion, "omitida", "Neo solo tenía Studio, que está apagado");
  assert.equal(fila.Trinity.accion, "autolanzada");
  assert.equal(fila.Morfeo.accion, "autolanzada");
  assert.equal(fila["Oráculo"].accion, "autolanzada");
  const tri = net.enviados.find((e) => e.target_persona === "Trinity");
  assert.equal(tri.target_machine, "macbookpronegro14");
  assert.equal(net.enviados.some((e) => e.target_persona === "Neo"), false);
});

test("cron: con el temporizador apagado no se lanza ninguna misión sola", async () => {
  const { firma, cookie } = await sesionPersona();
  const kv = kvMem();
  const net = red();
  const env = envBase(kv, firma);
  const headers = { cookie, Origin: "https://www.admira.live", "content-type": "application/json" };
  await tick({ env, f: net.f, ahora: T0 });
  await postAsig({
    request: new Request("https://www.admira.live" + ASIGNACION_URL, { method: "POST", headers, body: JSON.stringify({ temporizador: { activo: false } }) }),
    env,
  });
  const r = await tick({ env, f: net.f, ahora: T0 + PLAZO_MS + 30e3 });
  assert.ok(r.agentes.every((a) => a.accion === "temporizador_apagado"));
  assert.equal(net.enviados.length, 0);
});

test("Bandeja: menú Herramientas, diálogo de asignación y entrega CLI / app de escritorio", () => {
  assert.match(html, /id="ml-menubar"/);
  assert.match(html, /data-ml-menu="herramientas"/);
  assert.match(html, /<u>H<\/u>erramientas/);
  assert.match(html, /id="asigw"/);
  assert.match(html, /Asignar ordenador y agente/);
  assert.match(html, /function openAsig\(/);
  assert.match(html, /function wireMailMenus\(/);
  assert.match(html, /MacBookPro14/);
  assert.match(html, /AdmiraNeXT01 a 05 de Planeta/);
  assert.match(html, /estado en vivo/);
  assert.doesNotMatch(html, /cursor:\s*none/);
  assert.match(html, /MacBookPro16/);
  assert.match(html, /app de escritorio/);
  assert.match(html, /ASIG_URL/);
  assert.match(html, /api\/win95\/asignacion/);
  assert.match(html, /Temporizador horario/);
  assert.match(html, /Trinity a las :00/);
  assert.match(html, /asig-min/);
  assert.match(html, /asigTmOn/);
  // El menú de la Bandeja sigue teniendo las seis entradas de siempre.
  assert.match(html, /id="ml-menubar">[\s\S]*?<u>A<\/u>rchivo[\s\S]*?<u>E<\/u>dición[\s\S]*?<u>V<\/u>er[\s\S]*?<u>H<\/u>erramientas[\s\S]*?<u>R<\/u>edactar[\s\S]*?Ay<u>u<\/u>da/);
});
