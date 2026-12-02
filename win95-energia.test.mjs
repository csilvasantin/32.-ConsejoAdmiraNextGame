import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PCS_ENERGIA, KEY_ENERGIA, normalizarPc, normalizarOrden, hashPin, pinValido, pinConfigurado,
  estadoVacio, registrarFallo, MODOS_ENERGIA, ACCIONES_ENERGIA, capturaPendiente, resumenPublico, bloqueado, colaEjecutor, encolar, aplicarResultado, caducarPendientes, MAX_FALLOS,
  energiaEsEncendido, energiaEsApagado, puedeEncender, puedeApagar, motivoAccionEnergia, filtrarPcsAccionEnergia, grupoPuedeAccionEnergia,
} from "./win95-energia-lib.mjs";
import { onRequestGet, onRequestPost, onRequestPut } from "./functions/api/win95/energia.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const T0 = Date.parse("2026-12-02T10:30:00Z");
const PIN_PRUEBA = "7391"; // inventado para los tests; el real vive solo como hash en Cloudflare

function kvMem() {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); } };
}
async function sesion(tipo = "persona") {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-win95-energia-0123456789abcdef";
  return { firma, cookie: `${COOKIE}=${(await emitir(firma, tipo, "arquitecto")).valor}` };
}
const SECRETO = "e".repeat(32) + "-ejecutor-energia-planeta";
let HASH = null;
async function envBase(kv, firma, extra = {}) {
  HASH = HASH || await hashPin(PIN_PRUEBA, { iter: 1000 });
  return { CHAT_KV: kv, CONSUMOS_KV: kvMem(), PUERTA_FIRMA: firma, WIN95_ENERGIA_SECRET: SECRETO, WIN95_ENERGIA_PIN_HASH: HASH, ...extra };
}
const URLB = "https://admira.live/api/win95/energia";
const post = (cookie, body, extraH = {}) => new Request(URLB, { method: "POST", headers: { Cookie: cookie, Origin: "https://admira.live", "Content-Type": "application/json", ...extraH }, body: JSON.stringify(body) });
const ejecutor = (path, body) => new Request(URLB + (path || ""), body ? { method: "POST", headers: { Authorization: "Bearer " + SECRETO, "Content-Type": "application/json" }, body: JSON.stringify(body) } : { headers: { Authorization: "Bearer " + SECRETO } });

test("lista cerrada: solo AdmiraNeXT01..05; nunca Macs ni portátiles", () => {
  assert.deepEqual(PCS_ENERGIA, ["admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05"]);
  assert.equal(normalizarPc("AdmiraNeXT04"), "admiranext04");
  assert.equal(normalizarPc("04"), "admiranext04");
  assert.equal(normalizarPc(4), "admiranext04");
  for (const x of ["macstudio", "MacMini", "mbp16", "mbp14", "admiranext06", "admiranext00", "06", "dgx", "", null, "admiranext04;rm"]) assert.equal(normalizarPc(x), null, String(x));
  assert.equal(normalizarOrden({ accion: "encender", pcs: ["04", "macstudio"] }).ok, false);
  assert.equal(normalizarOrden({ accion: "reiniciar", pcs: ["04"] }).ok, false);
  assert.equal(normalizarOrden({ accion: "apagar", pcs: ["04"] }).ok, false, "apagar sin confirmar");
  const o = normalizarOrden({ accion: "apagar", pcs: ["05", "04", "4"], confirmar: true, simulado: false });
  assert.deepEqual(o.pcs, ["admiranext04", "admiranext05"]);
  assert.equal(o.simulado, true, "sin modo real, siempre simulación");
  assert.equal(normalizarOrden({ accion: "encender", pcs: ["04"], simulado: false }, { real: true }).simulado, false);
  assert.equal(normalizarOrden({ accion: "encender", pcs: ["04"] }, { real: true }).simulado, false, "con modo real, por defecto es real");
  assert.equal(normalizarOrden({ accion: "encender", pcs: ["04"], simulado: true }, { real: true }).simulado, true);
});

test("PIN: hash PBKDF2, compara bien y no acepta vacíos ni otros", async () => {
  const h = await hashPin(PIN_PRUEBA, { iter: 1000 });
  assert.ok(pinConfigurado(h));
  assert.ok(!h.includes(PIN_PRUEBA));
  assert.equal(await pinValido(PIN_PRUEBA, h), true);
  for (const x of ["7392", "", null, "739", "73911", " 7391"]) assert.equal(await pinValido(x, h), false, String(x));
  assert.equal(await pinValido(PIN_PRUEBA, ""), false);
  assert.equal(await pinValido(PIN_PRUEBA, "pbkdf2$999999$x$y"), false);
});

test("límite de intentos: 5 fallos bloquean 15 min", () => {
  let e = estadoVacio();
  for (let i = 0; i < MAX_FALLOS - 1; i++) e = registrarFallo(e, T0 + i);
  assert.equal(bloqueado(e, T0 + 10), false);
  e = registrarFallo(e, T0 + 10);
  assert.equal(bloqueado(e, T0 + 11), true);
  assert.equal(bloqueado(e, T0 + 15 * 60 * 1000 + 11), false);
});

test("cola: recoge una vez, solo códigos; resultado limpia IP/MAC/usuario; caduca a los 10 min", () => {
  const { estado } = encolar(estadoVacio(), { accion: "encender", pcs: ["admiranext04"], simulado: true }, "sesión persona", T0);
  const c1 = colaEjecutor(estado, T0 + 1);
  assert.deepEqual(c1.pendientes.map((p) => p.pcs), [["04"]]);
  assert.equal(colaEjecutor(c1.estado, T0 + 2).pendientes.length, 0);
  const id = c1.pendientes[0].id;
  const r = aplicarResultado(c1.estado, { id, ok: true, simulado: true, pcs: { "04": { ok: true, detalle: "ssh u@192.168.1.4 aa:bb:cc:dd:ee:ff ok" }, macstudio: { ok: true } } }, T0 + 3);
  assert.equal(r.ok, true);
  const txt = JSON.stringify(r.orden);
  assert.ok(!/192\.168|aa:bb|u@/.test(txt), txt);
  assert.ok(!txt.includes("macstudio"));
  const { estado: e2 } = encolar(estadoVacio(), { accion: "apagar", pcs: ["admiranext03"], simulado: true }, "x", T0);
  assert.equal(caducarPendientes(e2, T0 + 11 * 60 * 1000).ordenes[0].estado, "caducada");
});

test("endpoint: sin sesión 401; GET con sesión no filtra el hash", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesion();
  const env = await envBase(kv, firma);
  const sin = await onRequestPost({ request: post("", { accion: "encender", pcs: ["04"], pin: PIN_PRUEBA }), env, ahora: T0 });
  assert.equal(sin.status, 401);
  const g = await onRequestGet({ request: new Request(URLB, { headers: { Cookie: cookie } }), env, ahora: T0 });
  const gj = await g.json();
  assert.equal(gj.ok, true);
  assert.equal(gj.pinConfigurado, true);
  assert.equal(gj.modo, "simulacion");
  assert.equal(gj.pcs.length, 5);
  assert.ok(!JSON.stringify(gj).includes("pbkdf2"));
  const noLogin = await onRequestGet({ request: new Request(URLB), env, ahora: T0 });
  assert.equal(noLogin.status, 401);
  const colaSin = await onRequestGet({ request: new Request(URLB + "?cola=1"), env, ahora: T0 });
  assert.equal(colaSin.status, 401);
});

test("endpoint: sesión de solo lectura y origen ajeno no encolan", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesion("kiosco");
  const env = await envBase(kv, firma);
  const r = await onRequestPost({ request: post(cookie, { accion: "encender", pcs: ["04"], pin: PIN_PRUEBA }), env, ahora: T0 });
  assert.equal(r.status, 403);
  const p = await sesion();
  const env2 = await envBase(kvMem(), p.firma);
  const o = await onRequestPost({ request: post(p.cookie, { accion: "encender", pcs: ["04"], pin: PIN_PRUEBA }, { Origin: "https://malo.example" }), env: env2, ahora: T0 });
  assert.equal(o.status, 403);
});

test("endpoint: PIN malo cuenta intentos y bloquea; el bueno tampoco pasa durante el bloqueo", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesion();
  const env = await envBase(kv, firma);
  for (let i = 0; i < 4; i++) {
    const r = await onRequestPost({ request: post(cookie, { accion: "encender", pcs: ["04"], pin: "8642" }), env, ahora: T0 + i });
    assert.equal(r.status, 403);
    assert.equal((await r.json()).intentosRestantes, 4 - i);
  }
  const quinto = await onRequestPost({ request: post(cookie, { accion: "encender", pcs: ["04"], pin: "8642" }), env, ahora: T0 + 5 });
  assert.equal(quinto.status, 429);
  const bueno = await onRequestPost({ request: post(cookie, { accion: "encender", pcs: ["04"], pin: PIN_PRUEBA }), env, ahora: T0 + 6 });
  assert.equal(bueno.status, 429);
  const e = JSON.parse(kv.m.get(KEY_ENERGIA));
  assert.equal(e.ordenes.length, 0);
  assert.ok(e.registro.every((x) => !JSON.stringify(x).includes("8642")), "el PIN tecleado no se registra");
});

test("endpoint: ciclo completo en simulación con registro de quién y cuándo", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesion();
  const env = await envBase(kv, firma);
  const r = await onRequestPost({ request: post(cookie, { accion: "apagar", pcs: ["AdmiraNeXT04"], pin: PIN_PRUEBA, confirmar: true, simulado: false }), env, ahora: T0 });
  const j = await r.json();
  assert.equal(r.status, 200, JSON.stringify(j));
  assert.equal(j.orden.simulado, true);
  assert.match(j.aviso, /simulación/);
  const cola = await (await onRequestGet({ request: ejecutor("?cola=1"), env, ahora: T0 + 1000 })).json();
  assert.equal(cola.pendientes.length, 1);
  assert.deepEqual(cola.pendientes[0].pcs, ["04"]);
  assert.equal(cola.pendientes[0].simulado, true);
  const res = await onRequestPost({ request: ejecutor("", { tipo: "resultado", id: cola.pendientes[0].id, ok: true, simulado: true, pcs: { "04": { ok: true, detalle: "simulado" } } }), env, ahora: T0 + 2000 });
  assert.equal(res.status, 200);
  await onRequestPost({ request: ejecutor("", { tipo: "latido", pcs: { "01": { on: false }, "04": { on: true, ip: "10.0.0.4" } } }), env, ahora: T0 + 3000 });
  const g = await (await onRequestGet({ request: new Request(URLB, { headers: { Cookie: cookie } }), env, ahora: T0 + 4000 })).json();
  assert.equal(g.ordenes[0].estado, "hecha");
  assert.equal(g.ordenes[0].simulado, true);
  assert.equal(g.pcs.find((p) => p.id === "admiranext04").energia, "encendido");
  assert.equal(g.pcs.find((p) => p.id === "admiranext01").energia, "apagado");
  assert.equal(g.ejecutor.vivo, true);
  assert.ok(!JSON.stringify(g).includes("10.0.0.4"));
  const reg = JSON.parse(kv.m.get(KEY_ENERGIA)).registro;
  assert.ok(reg.some((x) => x.tipo === "orden" && x.quien === "sesión persona" && x.t === T0));
  assert.ok(!JSON.stringify(reg).includes(PIN_PRUEBA));
});

test("endpoint: el modo real solo con WIN95_ENERGIA_REAL=1; por defecto la orden es real", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesion();
  const env = await envBase(kv, firma, { WIN95_ENERGIA_REAL: "1" });
  const j = await (await onRequestPost({ request: post(cookie, { accion: "encender", pcs: ["04"], pin: PIN_PRUEBA }), env, ahora: T0 })).json();
  assert.equal(j.orden.simulado, false, "sin casilla de simulación, la orden es real");
  assert.equal(j.aviso, undefined);
  const cola = await (await onRequestGet({ request: ejecutor("?cola=1"), env, ahora: T0 + 1000 })).json();
  assert.equal(cola.modo, "real");
  assert.equal(cola.pendientes.length, 1);
  assert.equal(cola.pendientes[0].simulado, false);
  const sim = await (await onRequestPost({ request: post(cookie, { accion: "apagar", pcs: ["02"], pin: PIN_PRUEBA, confirmar: true, simulado: true }), env, ahora: T0 + 2000 })).json();
  assert.equal(sim.orden.simulado, true);
});

test("UI: Energía en Inicio → Configuración: todos o seleccionados, PIN enmascarado, confirmación, ordenable; enlace en Ordenadores y agentes", () => {
  assert.match(html, /\/api\/win95\/energia/);
  assert.match(html, /id="energiaw"/);
  assert.match(html, /item\('startSettings','Energía de AdmiraNeXT…',function\(\)\{ openEnergia\(\); \}\)/);
  assert.match(html, /id="energiaPin"[^>]*type="password"|type="password"[^>]*id="energiaPin"/);
  assert.match(html, /autocomplete="off"/);
  for (const t of ["Encender seleccionados", "Apagar seleccionados", "Encender todos", "Apagar todos", "Seleccionar todos"]) assert.ok(html.includes(t), t);
  assert.match(html, /data-energia-sel/);
  assert.match(html, /verAgEnergiaOrdenar/);
  assert.match(html, /energia-grp-h/);
  assert.match(html, /grp\('admiranext','AdmiraNeXT'/);
  assert.match(html, /id="verAgEnergiaAbrir"/);
  assert.match(html, /id="energiaToggleBar"/);
  assert.match(html, /id="energiaSim" type="checkbox">/);
  assert.doesNotMatch(html, /id="energiaSim"[^>]*checked/);
  assert.match(html, /Usar modo prueba \(simulación\)/);
  assert.match(html, /Las órdenes son REALES/);
  assert.match(html, /energiaQuiereSim/);
  assert.match(html, /Apagar de verdad/);
  assert.match(html, /simulación · no toca equipos/);
  assert.match(html, /wireGridSort\(ob,'energia-ordenes'/);
  const bloque = html.slice(html.indexOf('id="energiaw"'), html.indexOf('id="energiaw"') + 6000);
  assert.ok(!/macstudio|macmini|mbp1[46]/i.test(bloque));
});

test("modos kiosko/trabajo: lista cerrada, mismo PIN, sin confirmación; captura sin PIN y nunca simulada", () => {
  assert.deepEqual([...MODOS_ENERGIA], ["kiosko", "trabajo"]);
  assert.ok(["encender", "apagar", "kiosko", "trabajo", "captura"].every((a) => ACCIONES_ENERGIA.includes(a)));
  const k = normalizarOrden({ accion: "kiosko", pcs: ["01", "02", "03", "04", "05"] }, { real: true });
  assert.equal(k.ok, true); assert.equal(k.pcs.length, 5); assert.equal(k.simulado, false);
  assert.equal(normalizarOrden({ accion: "trabajo", pcs: ["03"], simulado: true }, { real: true }).simulado, true);
  assert.equal(normalizarOrden({ accion: "trabajo", pcs: ["macstudio"] }).ok, false);
  const c = normalizarOrden({ accion: "captura", pcs: ["02"] });
  assert.equal(c.ok, true); assert.equal(c.simulado, false); assert.equal(c.sinPin, true);
  assert.equal(normalizarOrden({ accion: "reiniciar", pcs: ["02"] }).ok, false);
});

test("endpoint: modo trabajo pide PIN, el resultado real anota el modo y la captura sube/baja con sesión", async () => {
  const kv = kvMem();
  const { firma, cookie } = await sesion();
  const env = await envBase(kv, firma, { WIN95_ENERGIA_REAL: "1" });
  const sinPin = await onRequestPost({ request: post(cookie, { accion: "trabajo", pcs: ["02"], pin: "0000" }), env, ahora: T0 });
  assert.equal(sinPin.status, 403);
  const j = await (await onRequestPost({ request: post(cookie, { accion: "trabajo", pcs: ["02"], pin: PIN_PRUEBA }), env, ahora: T0 + 1 })).json();
  assert.equal(j.ok, true); assert.equal(j.orden.accion, "trabajo"); assert.equal(j.orden.simulado, false);
  const cola = await (await onRequestGet({ request: ejecutor("?cola=1"), env, ahora: T0 + 1000 })).json();
  assert.deepEqual(cola.pendientes.map((o) => [o.accion, o.pcs.join()]), [["trabajo", "02"]]);
  const res = await onRequestPost({ request: ejecutor("", { tipo: "resultado", id: j.orden.id, ok: true, simulado: false, pcs: { "02": { ok: true, detalle: "trabajo aplicado" } } }), env, ahora: T0 + 2000 });
  assert.equal(res.status, 200);
  // Captura: pedir sin PIN, no apilar, subir con llave de máquina, bajar con sesión.
  const pide = await (await onRequestPost({ request: post(cookie, { accion: "captura", pcs: ["02"] }), env, ahora: T0 + 3000 })).json();
  assert.equal(pide.ok, true);
  const otra = await (await onRequestPost({ request: post(cookie, { accion: "captura", pcs: ["02"] }), env, ahora: T0 + 3500 })).json();
  assert.equal(otra.orden.id, pide.orden.id, "no se apilan capturas pendientes");
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
  const malo = await onRequestPut({ request: new Request(URLB + "?captura=02", { method: "PUT", headers: { Authorization: "Bearer " + SECRETO }, body: new Uint8Array([1, 2, 3]) }), env, ahora: T0 + 4000 });
  assert.equal(malo.status, 415);
  const sinLlave = await onRequestPut({ request: new Request(URLB + "?captura=02", { method: "PUT", body: jpg }), env, ahora: T0 + 4000 });
  assert.equal(sinLlave.status, 401);
  const sube = await onRequestPut({ request: new Request(URLB + "?captura=02", { method: "PUT", headers: { Authorization: "Bearer " + SECRETO }, body: jpg }), env, ahora: T0 + 4000 });
  assert.equal(sube.status, 200);
  const baja = await onRequestGet({ request: new Request(URLB + "?captura=02", { headers: { Cookie: cookie } }), env, ahora: T0 + 5000 });
  assert.equal(baja.status, 200); assert.equal(baja.headers.get("content-type"), "image/jpeg");
  assert.deepEqual([...new Uint8Array(await baja.arrayBuffer())], [...jpg]);
  const anon = await onRequestGet({ request: new Request(URLB + "?captura=02"), env, ahora: T0 + 5000 });
  assert.equal(anon.status, 401, "la captura exige sesión");
  const g = await (await onRequestGet({ request: new Request(URLB, { headers: { Cookie: cookie } }), env, ahora: T0 + 6000 })).json();
  const p02 = g.pcs.find((p) => p.id === "admiranext02");
  assert.equal(p02.modo, "trabajo"); assert.equal(p02.grupo, "doble"); assert.ok(p02.captura && p02.captura.hora);
  assert.equal(g.pcs.find((p) => p.id === "admiranext03").grupo, "ultrawide");
  assert.ok(!g.ordenes.some((o) => o.accion === "captura"), "las capturas no ensucian Últimas órdenes");
  assert.ok(!JSON.stringify(g).includes(PIN_PRUEBA));
});

test("UI: modos Kiosko/Trabajo en Acciones, Vista previa con captura real y filas sin recortar", () => {
  for (const t of ["Modo kiosko (selec.)", "Modo trabajo (selec.)", "Kiosko todos", "Trabajo todos", "Vista previa", "Actualizar vista previa"]) assert.ok(html.includes(t), t);
  assert.match(html, /energiaBtnAccion\('kiosko',p,'Kiosko'\)/); assert.match(html, /energiaBtnAccion\('trabajo',p,'Trabajo'\)/);
  assert.match(html, /id="energiaPrev"/); assert.match(html, /id="energiaPrevMon"/);
  assert.match(html, /\?captura=/); assert.match(html, /accion:'captura'/);
  assert.match(html, /#energiaw #energiaLista \.lvr\{height:26px/, "las filas ya no miden 16 px: el botón Apagar no se corta");
  assert.doesNotMatch(readFileSync(join(raiz, "fleet/windows/admiranext-modo.ps1"), "utf8").replace(/#.*$/gm, ""), /cursor\s*:\s*none|ShowCursor|BlockInput/i, "jamás se oculta el cursor ni se bloquea el ratón");
});

test("UI: ventana redimensionable, cajas arrastrables y grupos AdmiraNeXT/MBP compactados", () => {
  assert.match(html, /energiaw:\{w:400,h:280\}/);
  assert.match(html, /id="energiaLayout"/);
  assert.match(html, /id="energiaSplitV"/);
  assert.match(html, /id="energiaSplitH"/);
  assert.match(html, /vuelta95\.energia\.layout\./);
  assert.match(html, /function energiaAjustar/);
  assert.match(html, /open:\{admiranext:false,mbp:false\}/);
  assert.match(html, /ENERGIA_MBP=\['mbp14','mbp16'\]/);
  assert.match(html, /MacBookProNegro14/);
  assert.match(html, /energia-grp-h/);
  assert.match(html, /Seleccionar todos \(AdmiraNeXT\)/);
  assert.equal(normalizarPc("mbp14"), null);
  assert.equal(normalizarPc("mbp16"), null);
  assert.equal(normalizarOrden({ accion: "apagar", pcs: ["mbp16"], confirmar: true }).ok, false);
  assert.doesNotMatch(html, /data-energia="encender" data-pc="mbp/);
  assert.match(html, /energiaBtnAccion\('kiosko',p,'Kiosko'\)/);
  assert.match(html, /sin encendido ni apagado/);
});

test("feedback bidireccional: encender solo si apagado, apagar solo si encendido, nunca si desconocido", () => {
  assert.equal(puedeEncender("apagado"), true);
  assert.equal(puedeEncender("fuera"), true);
  assert.equal(puedeEncender("encendido"), false);
  assert.equal(puedeEncender("en-linea"), false);
  assert.equal(puedeEncender("desconocido"), false);
  assert.equal(puedeEncender(""), false);
  assert.equal(puedeEncender(undefined), false);
  assert.equal(puedeApagar("encendido"), true);
  assert.equal(puedeApagar("en-linea"), true);
  assert.equal(puedeApagar("apagado"), false);
  assert.equal(puedeApagar("fuera"), false);
  assert.equal(puedeApagar("desconocido"), false);
  assert.equal(puedeApagar(null), false);
  assert.equal(energiaEsEncendido("encendido"), true);
  assert.equal(energiaEsApagado("apagado"), true);
  assert.equal(motivoAccionEnergia("encender", "encendido"), "Ya está encendido");
  assert.equal(motivoAccionEnergia("apagar", "apagado"), "Ya está apagado");
  assert.equal(motivoAccionEnergia("encender", "desconocido"), "Estado desconocido: no se ofrece encender ni apagar");
  assert.equal(motivoAccionEnergia("apagar", "desconocido"), "Estado desconocido: no se ofrece encender ni apagar");
  assert.equal(motivoAccionEnergia("encender", "apagado"), "");
  assert.equal(motivoAccionEnergia("apagar", "encendido"), "");
});

test("feedback bidireccional: selección mixta filtra; Encender/Apagar todos exigen el mismo estado en los cinco", () => {
  const ids = PCS_ENERGIA;
  const mixtos = { admiranext01: "encendido", admiranext02: "encendido", admiranext03: "apagado", admiranext04: "desconocido", admiranext05: "apagado" };
  assert.deepEqual(filtrarPcsAccionEnergia("encender", ids, mixtos), ["admiranext03", "admiranext05"]);
  assert.deepEqual(filtrarPcsAccionEnergia("apagar", ids, mixtos), ["admiranext01", "admiranext02"]);
  assert.equal(grupoPuedeAccionEnergia("encender", ids, mixtos), false);
  assert.equal(grupoPuedeAccionEnergia("apagar", ids, mixtos), false);
  const todosOn = Object.fromEntries(ids.map((id) => [id, "encendido"]));
  assert.equal(grupoPuedeAccionEnergia("apagar", ids, todosOn), true);
  assert.equal(grupoPuedeAccionEnergia("encender", ids, todosOn), false);
  assert.deepEqual(filtrarPcsAccionEnergia("encender", ids, todosOn), []);
  const todosOff = Object.fromEntries(ids.map((id) => [id, "apagado"]));
  assert.equal(grupoPuedeAccionEnergia("encender", ids, todosOff), true);
  assert.equal(grupoPuedeAccionEnergia("apagar", ids, todosOff), false);
  const desconocidos = Object.fromEntries(ids.map((id) => [id, "desconocido"]));
  assert.equal(grupoPuedeAccionEnergia("encender", ids, desconocidos), false);
  assert.equal(grupoPuedeAccionEnergia("apagar", ids, desconocidos), false);
  assert.deepEqual(filtrarPcsAccionEnergia("encender", ids, desconocidos), []);
  assert.deepEqual(filtrarPcsAccionEnergia("apagar", ids, desconocidos), []);
  const unDesconocido = { ...todosOn, admiranext05: "desconocido" };
  assert.equal(grupoPuedeAccionEnergia("apagar", ids, unDesconocido), false);
  assert.deepEqual(filtrarPcsAccionEnergia("apagar", ids, unDesconocido), ["admiranext01", "admiranext02", "admiranext03", "admiranext04"]);
  assert.deepEqual(filtrarPcsAccionEnergia("kiosko", ["admiranext01", "admiranext03"], mixtos), ["admiranext01", "admiranext03"]);
  assert.equal(grupoPuedeAccionEnergia("encender", [], todosOff), false);
});

test("UI: Energía no ofrece Encender si ya está encendido ni Apagar si ya está apagado; desconocido no adivina", () => {
  assert.match(html, /function energiaPuedeEncender/);
  assert.match(html, /function energiaPuedeApagar/);
  assert.match(html, /function energiaFiltrarAccion/);
  assert.match(html, /function energiaGrupoPuede/);
  assert.match(html, /function energiaBtnAccion/);
  assert.match(html, /function energiaMotivoAccion/);
  assert.match(html, /Ya está encendido/);
  assert.match(html, /Ya está apagado/);
  assert.match(html, /Estado desconocido: no se ofrece encender ni apagar/);
  assert.match(html, /energiaEstadoEs\(e\)\{[^}]*'desconocido'/);
  assert.match(html, /id="energiaGrupoOn"[^>]*disabled/);
  assert.match(html, /id="energiaGrupoOff"[^>]*disabled/);
  assert.match(html, /gon.disabled=!puedeOnAll/);
  assert.match(html, /goff.disabled=!puedeOffAll/);
  assert.match(html, /on.disabled=!onIds.length/);
  assert.match(html, /off.disabled=!offIds.length/);
  assert.match(html, /if\(accion==='encender'\|\|accion==='apagar'\) pcs=energiaFiltrarAccion\(accion,pcs\)/);
  assert.match(html, /if\(b.disabled\) return/);
  assert.match(html, /if\(!energiaGrupoPuede\('encender',ENERGIA_PCS\)\) return/);
  assert.match(html, /if\(!energiaGrupoPuede\('apagar',ENERGIA_PCS\)\) return/);
  assert.match(html, /lvr\.prev \.btn\[disabled\]/);
  assert.match(html, /energiaFiltrarAccion\('encender',energiaSeleccion\(\)\)/);
  assert.match(html, /energiaFiltrarAccion\('apagar',energiaSeleccion\(\)\)/);
  // Los modos no se bloquean por el estado de energía en esta tanda.
  assert.match(html, /energiaBtnAccion\('kiosko',p,'Kiosko'\)/);
  assert.match(html, /if\(sk\) sk.disabled=!n; if\(st2\) st2.disabled=!n;/);
});
