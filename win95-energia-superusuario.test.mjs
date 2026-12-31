import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { onRequestGet, onRequestPost } from "./functions/api/win95/energia.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { KEY_ENERGIA, hashPin, PCS_ENERGIA } from "./win95-energia-lib.mjs";
import { emitirSesion, cookieSesion } from "./chat-hilo-lib.mjs";

const FIRMA = "firma-de-prueba-superusuario-0123456789abcdef";
const ORIGEN = "https://www.admira.live";
const URLB = ORIGEN + "/api/win95/energia";
const PIN = "7391";
const HASH = await hashPin(PIN, { iter: 1000 });
const noRed = async () => new Response("{}", { status: 404 });

function entorno(extra = {}) {
  const m = new Map();
  return { PUERTA_FIRMA: FIRMA, WIN95_ENERGIA_PIN_HASH: HASH, CHAT_KV: { get: async k => m.get(k) ?? null, put: async (k, v) => m.set(k, v) }, ...extra };
}
async function cookie(tipo, sujeto) {
  if (!tipo) return "";
  return COOKIE + "=" + (await emitir(FIRMA, tipo, sujeto)).valor;
}
function pedir(c, body, headers = {}) {
  const h = new Headers({ cookie: c, origin: ORIGEN, "content-type": "application/json", ...headers });
  return new Request(URLB, { method: "POST", headers: h, body: JSON.stringify(body) });
}
async function post(env, c, body = {}, headers = {}) {
  const r = await onRequestPost({ request: pedir(c, { accion: "kiosko", pcs: ["admiranext01"], confirmar: true, simulado: true, desde: "AdmiraNeXT03", ...body }, headers), env, fetchImpl: noRed });
  return { status: r.status, d: await r.json() };
}
async function get(env, c, extra = {}) {
  const r = await onRequestGet({ request: new Request(URLB, { headers: { cookie: c, ...extra } }), env, fetchImpl: noRed });
  return { status: r.status, d: await r.json() };
}
async function estado(env) {
  return JSON.parse((await env.CHAT_KV.get(KEY_ENERGIA)) || '{"ordenes":[],"registro":[]}');
}

test("superusuario personal: todas las órdenes sin PIN quedan auditadas", async () => {
  for (const email of ["csilva@admira.com", "csilvasantin@gmail.com"]) {
    const env = entorno({ WIN95_ENERGIA_PIN_HASH: "" });
    const c = await cookie("persona", email);
    assert.equal((await get(env, c)).d.ordenDirecta, true);
    for (const accion of ["encender", "apagar", "apagar_monitor", "kiosko", "trabajo", "desarrollo", "screensaver"]) {
      for (const pcs of [["admiranext01"], PCS_ENERGIA]) {
        const r = await post(env, c, { accion, pcs, sinPin: true });
        assert.equal(r.status, 200, accion + " " + JSON.stringify(r.d));
      }
    }
    const e = await estado(env);
    assert.equal(e.ordenes.length, 14);
    for (const o of [...e.ordenes, ...e.registro]) {
      assert.equal(o.autorizacion, "superusuario");
      assert.ok(o.quien);
      assert.ok(o.pcs.length);
      assert.ok(!o.quien.includes("@"));
    }
    const pub = (await get(env, c)).d;
    assert.ok(pub.ordenes.some(o => o.quien && o.hora && o.pcs.length));
    assert.equal((await post(env, c, { accion: "encender" })).status, 200, "sin pin ni marca también se acepta");
  }
});

test("superusuario: SUPERUSERS amplía la lista y nunca permite apagar los pilares", async () => {
  const env = entorno({ SUPERUSERS: "Otro@example.com" });
  const otro = await cookie("persona", "otro@example.com");
  assert.equal((await get(env, otro)).d.ordenDirecta, true);
  assert.equal((await post(env, otro, { sinPin: true })).status, 200);
  const c = await cookie("persona", "csilva@admira.com");
  for (const pc of ["macstudio", "Mac Studio", "macmini", "Mac Mini"]) {
    for (const pcs of [[pc], ["admiranext01", pc]]) {
      const r = await post(env, c, { accion: "apagar", pcs, sinPin: true });
      assert.equal(r.status, 400, pc);
    }
  }
  assert.equal((await estado(env)).ordenes.length, 1);
});

test("otras cuentas personales siguen necesitando PIN aunque declaren ser superusuario", async () => {
  const env = entorno();
  const c = await cookie("persona", "normal@example.com");
  assert.equal((await get(env, c)).d.ordenDirecta, false);
  const falsa = { sinPin: true, superusuario: true, ordenDirecta: true, email: "csilva@admira.com" };
  const r = await post(env, c, falsa);
  assert.equal(r.status, 403);
  assert.equal(r.d.requierePin, true);
  assert.equal((await post(env, c, {})).status, 403);
  assert.equal((await post(env, c, { pin: "0000" })).status, 403);
  assert.equal((await estado(env)).ordenes.length, 0);
  assert.equal((await post(env, c, { pin: PIN })).status, 200);
  assert.equal((await estado(env)).ordenes.length, 1);
});

test("equipos, kioscos, invitados, agentes y anónimos no saltan el PIN", async () => {
  for (const tipo of ["dispositivo", "kiosco", "invitado", "agente", null]) {
    const env = entorno();
    const c = await cookie(tipo, tipo === "dispositivo" ? "pc-03.1" : "csilva@admira.com");
    const g = await get(env, c);
    assert.notEqual(g.d.ordenDirecta, true, String(tipo));
    for (const body of [{ sinPin: true }, {}, { superusuario: true, email: "csilva@admira.com" }]) {
      const r = await post(env, c, body);
      assert.ok(r.status === 401 || r.status === 403, tipo + ": " + r.status);
    }
    assert.equal((await estado(env)).ordenes.length, 0);
  }
  const env = entorno();
  const c = await cookie("persona", "csilva@admira.com");
  for (const h of [{ "X-Council-Token": "token-de-maquina" }, { "X-Win95-Energia": "token-de-maquina" }]) {
    assert.equal((await get(env, c, h)).d.ordenDirecta, false);
    assert.equal((await post(env, c, { sinPin: true }, h)).status, 403);
    assert.equal((await post(env, c, {}, h)).status, 403);
  }
});

test("las órdenes directas exigen el mismo origen y JSON", async () => {
  const env = entorno();
  const c = await cookie("persona", "csilva@admira.com");
  for (const h of [{ origin: "https://otro.example" }, { origin: null }, { "sec-fetch-site": "cross-site" }, { "content-type": "text/plain" }]) {
    const headers = { ...h };
    const reqHeaders = new Headers({ cookie: c, origin: ORIGEN, "content-type": "application/json" });
    for (const [k, v] of Object.entries(headers)) v === null ? reqHeaders.delete(k) : reqHeaders.set(k, v);
    const r = await onRequestPost({ request: new Request(URLB, { method: "POST", headers: reqHeaders, body: JSON.stringify({ accion: "apagar", pcs: ["admiranext01"], confirmar: true, sinPin: true }) }), env, fetchImpl: noRed });
    assert.equal(r.status, 403, JSON.stringify(h));
  }
  assert.equal((await estado(env)).ordenes.length, 0);
});

test("la sesión personal de Google de un superusuario también envía directamente", async (t) => {
  const env = entorno({ CHAT_SESION_SECRET: FIRMA, PUERTA_FIRMA: FIRMA, CHAT_SESSION_SECRET: FIRMA });
  const ses = await emitirSesion(env, "csilva@admira.com");
  if (!ses) { t.skip("no se pudo emitir la sesión de Google de prueba"); return; }
  const c = cookieSesion(ses.valor, 3600).split(";")[0];
  const g = await get(env, c);
  assert.equal(g.status, 200, JSON.stringify(g.d));
  assert.equal(g.d.ordenDirecta, true);
  assert.equal((await post(env, c, { sinPin: true })).status, 200);
});

function ui(directa, opciones = {}) {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  const fn = n => { const i = html.indexOf("function " + n + "("); assert.ok(i >= 0, n); return html.slice(i, html.indexOf("\n}\n", i) + 3); };
  const els = {};
  const qs = k => els[k] ||= { textContent: "", hidden: false, style: { display: "none" }, classList: { toggle() {}, remove() {}, add() {} }, setAttribute() {}, addEventListener() {}, value: "", disabled: false, focus() { this.focused = true; } };
  const datos = { ok: true, modo: "real", pinListo: true, ordenDirecta: directa, ejecutor: { vivo: true } };
  const envios = [], eventos = [];
  let resolver;
  const ctx = {
    qs, ENERGIA_PCS: PCS_ENERGIA, ENERGIA_URL: "/api/win95/energia",
    ENERGIA: { datos: opciones.sinDatos ? null : datos, fallo: null, pedido: null },
    window: { Win95EquiposUX: {
      enviar: p => { eventos.push(["enviar", p.accion]); return "local"; },
      aceptada: () => eventos.push(["aceptada"]),
      rechazada: (p, m) => eventos.push(["rechazada", m]),
      incierta: () => eventos.push(["incierta"]),
    }, dispatchEvent() {} },
    CustomEvent: class {}, localStorage: { removeItem() {} }, sessionStorage: { setItem() {} }, setTimeout,
    energiaEtiqueta: x => x, energiaSsSavers: () => ({ "01": "consejero" }), energiaSsNombre: x => x,
    energiaSsElegido: () => "consejero", energiaSsCargar() {}, energiaDesdeLocal: () => "AdmiraNeXT03",
    energiaSondeo() {}, energiaFeedbackSeguir() {}, verAgEnergiaPintar() {}, energiaPintarSel() {},
    verAgEnergiaCargar: async () => { ctx.ENERGIA.datos = datos; return datos; },
    fetch: (url, init) => {
      const body = JSON.parse(init.body);
      envios.push(body);
      const resp = opciones.respuesta || { status: 200, body: { ok: true, orden: { id: "o1", accion: body.accion, pcs: body.pcs, simulado: true } } };
      const hacer = () => {
        if (opciones.falloRed) throw new Error("red");
        return { ok: resp.status < 300, status: resp.status, json: async () => structuredClone(resp.body) };
      };
      if (opciones.esperar) return new Promise(r => { resolver = () => r(hacer()); });
      return new Promise((r, j) => { try { r(hacer()); } catch (e) { j(e); } });
    },
  };
  vm.createContext(ctx);
  for (const n of ["energiaErrorRespuesta", "energiaServidorReal", "energiaPintarToggle", "energiaPedirTextos", "energiaPedir", "energiaPedirMostrar", "energiaCerrar", "energiaEnviar"]) vm.runInContext(fn(n), ctx);
  return { ctx, qs, envios, eventos, terminar: () => resolver && resolver() };
}
const esperar = () => new Promise(r => setTimeout(r, 10));

test("UI superusuario: un clic envía cada orden seleccionada o a todos sin mostrar el PIN", async () => {
  for (const accion of ["encender", "apagar", "apagar_monitor", "kiosko", "trabajo", "desarrollo", "screensaver"]) {
    for (const pcs of [["admiranext01", "admiranext02"], [...PCS_ENERGIA]]) {
      const u = ui(true);
      u.ctx.energiaPedir(accion, pcs);
      assert.equal(u.envios.length, 1, accion);
      const b = u.envios[0];
      assert.equal(b.accion, accion);
      assert.deepEqual(b.pcs, pcs);
      assert.equal(b.sinPin, true);
      assert.equal(b.confirmar, true);
      assert.equal("pin" in b, false);
      if (accion === "screensaver") assert.deepEqual(b.savers, { "01": "consejero" });
      assert.equal(u.qs("#energiaPedir").style.display, "none");
      assert.ok(!u.qs("#energiaPin").focused);
      await esperar();
      assert.deepEqual(u.eventos.map(e => e[0]), ["enviar", "aceptada"]);
      assert.equal(u.ctx.ENERGIA.pedido, null);
    }
  }
  const vacio = ui(true);
  vacio.ctx.energiaPedir("apagar", []);
  assert.equal(vacio.envios.length, 0);
  const inicial = ui(true, { sinDatos: true });
  await inicial.ctx.energiaPedir("trabajo", ["admiranext03"]);
  await esperar();
  assert.equal(inicial.envios.length, 1);
  assert.equal(inicial.qs("#energiaPedir").style.display, "none");
});

test("UI: un doble clic no duplica la orden", async () => {
  const u = ui(true, { esperar: true });
  u.ctx.energiaPedir("apagar", [...PCS_ENERGIA]);
  u.ctx.energiaPedir("apagar", [...PCS_ENERGIA]);
  assert.equal(u.envios.length, 1);
  u.terminar(); await esperar();
  u.ctx.energiaPedir("apagar", [...PCS_ENERGIA]);
  assert.equal(u.envios.length, 1);
});

test("UI sin permisos de superusuario: conserva el cuadro del PIN", async () => {
  const u = ui(false);
  u.ctx.energiaPedir("kiosko", ["admiranext01"]);
  assert.equal(u.envios.length, 0);
  assert.equal(u.qs("#energiaPedir").style.display, "block");
  u.ctx.energiaEnviar();
  assert.equal(u.envios.length, 0);
  u.qs("#energiaPin").value = PIN;
  u.ctx.energiaEnviar(); await esperar();
  assert.equal(u.envios.length, 1);
  assert.equal(u.envios[0].pin, PIN);
});

test("UI directa: los errores se muestran y no se repiten las órdenes", async () => {
  const r = ui(true, { respuesta: { status: 403, body: { ok: false, error: "Esta orden necesita el PIN", requierePin: true } } });
  r.ctx.energiaPedir("kiosko", ["admiranext01"]); await esperar();
  assert.equal(r.envios.length, 1);
  assert.equal(r.eventos.at(-1)[0], "rechazada");
  assert.equal(r.qs("#energiaPedir").style.display, "block");
  const n = ui(true, { falloRed: true });
  n.ctx.energiaPedir("apagar", ["admiranext01"]); await esperar();
  assert.equal(n.envios.length, 1);
  assert.equal(n.eventos.at(-1)[0], "incierta");
  assert.equal(n.ctx.ENERGIA.pedido, null);
  assert.equal(n.qs("#energiaPedir").style.display, "none");
  assert.equal(n.ctx.ENERGIA.directaEnCurso, false);
});
