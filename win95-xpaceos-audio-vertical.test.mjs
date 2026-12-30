import test from "node:test";
import assert from "node:assert/strict";
import * as E from "./functions/api/win95/xpaceos-emision.js";
import * as N from "./functions/api/win95/energia.js";
import * as V from "./functions/api/win95/verticales-philips.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { KEY_DISPOSITIVOS, _olvidarDispositivos } from "./functions/_dispositivos.js";
import { hashPin, estadoVacio, colaEjecutor, KEY_ENERGIA } from "./win95-energia-lib.mjs";
import { opcionesAudioVertical, monitorVertical, CANALES_AUDIO } from "./win95-xpaceos-audio-vertical.mjs";
import { CANALES_PLANETA } from "./win95-xpaceos-emision-lib.mjs";

const F = "firma-de-prueba-audio-vertical-0123456789abcdef";
const O = "https://www.admira.live";
const ck = async (t, s = "arquitecto") => COOKIE + "=" + (await emitir(F, t, s)).valor;
const J = (o) => new Response(JSON.stringify(o), { headers: { "content-type": "application/json" } });

async function setup() {
  _olvidarDispositivos();
  const kv = new Map([[KEY_DISPOSITIVOS, JSON.stringify({ "01": { h: "a".repeat(64), gen: 1 }, "03": { h: "b".repeat(64), gen: 1 }, "05": { h: "c".repeat(64), gen: 1 } })]]);
  const env = { PUERTA_FIRMA: F, CHAT_KV: { get: async k => kv.get(k) ?? null, put: async (k, v) => kv.set(k, String(v)) },
    WIN95_ENERGIA_REAL: "1", WIN95_ENERGIA_PIN_HASH: await hashPin("7391", { iter: 1000 }), WIN95_ENERGIA_SECRET: "e".repeat(40) };
  const sent = [], acks = {};
  const f = async (url, init = {}) => {
    const u = new URL(url), t = Date.now();
    if (u.pathname === "/signage/screens") return J({ screens: [{ screen: "admiranext01-b", last_seen: t }, { screen: "admiranext01-a", last_seen: t }] });
    if (u.pathname === "/signage/now") {
      const s = u.searchParams.get("screen");
      return J(s.startsWith("admiranext01") ? { lastSeen: t, item: { id: "1797949729708-hsgdu2", title: "x", type: "video" } } : {});
    }
    if (u.pathname === "/locations/cmd") { const b = JSON.parse(init.body); const action = "accion-" + (sent.length + 1); sent.push({ ...b, action }); return J({ ok: true, action }); }
    if (u.pathname === "/locations/cmd/ack") { const a = acks[u.searchParams.get("action")]; return J(a ? { seen: true, ack: a } : { seen: false }); }
    return new Response("{}", { status: 404 });
  };
  const persona = await ck("persona");
  const call = async (mod, path, body, cookie = persona, origin = O, ahora = Date.now()) => {
    const headers = { ...(cookie ? { Cookie: cookie } : {}), Origin: origin, "Content-Type": "application/json" };
    const req = new Request(O + path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
    const r = await (body ? mod.onRequestPost : mod.onRequestGet)({ request: req, env, fetchImpl: f, ahora });
    return { status: r.status, d: await r.json() };
  };
  return { env, kv, sent, acks, call };
}

test("audio: cada pantalla empieza silenciada y solo la elegida recibe la orden; guarda su acuse", async () => {
  const x = await setup(), A = "/api/win95/xpaceos-emision";
  assert.deepEqual(Object.keys(CANALES_AUDIO), Object.keys(CANALES_PLANETA));
  let r = await x.call(E, A + "?audio=1");
  assert.equal(r.status, 200);
  assert.ok(Object.values(r.d.audio).every(a => a.sonido === false));
  r = await x.call(E, A, { accion: "audio", pantalla: "planeta-admiranext01-v", sonido: true });
  assert.equal(r.status, 200);
  assert.equal(x.sent.length, 1);
  assert.equal(x.sent[0].screen, "admiranext01-b");
  assert.equal(x.sent[0].cmd, "unmute");
  assert.equal(r.d.audio["planeta-admiranext01-v"].estado, "enviado");
  x.acks[x.sent[0].action] = { cmd: "unmute", status: "executed" };
  r = await x.call(E, A + "?audio=1");
  assert.equal(r.d.audio["planeta-admiranext01-v"].estado, "ok");
  assert.equal(r.d.audio["planeta-admiranext01-v"].sonido, true);
  assert.equal(r.d.audio["planeta-admiranext01"].sonido, false);
  r = await x.call(E, A, { accion: "audio", pantalla: "planeta-admiranext01-v", sonido: false });
  assert.equal(x.sent[1].cmd, "mute");
  x.acks[x.sent[1].action] = { cmd: "mute", status: "failed" };
  r = await x.call(E, A + "?audio=1");
  assert.equal(r.d.audio["planeta-admiranext01-v"].estado, "fallo");
  assert.equal(r.d.audio["planeta-admiranext01-v"].sonido, true);
  r = await x.call(E, A, { accion: "audio", pantalla: "planeta-admiranext05-v", sonido: true });
  assert.match(r.d.audio["planeta-admiranext05-v"].error, /no tiene un player/);
  assert.equal(x.sent.length, 2);
});

test("audio y verticales: se mantienen las restricciones de acceso", async () => {
  const x = await setup();
  for (const [tipo, sub] of [[null, ""], ["kiosco", "k"], ["invitado", "i"]]) {
    const c = tipo ? await ck(tipo, sub) : "";
    const a = await x.call(E, "/api/win95/xpaceos-emision", { accion: "audio", pantalla: "planeta-admiranext01", sonido: true }, c);
    assert.ok([401, 403].includes(a.status));
    const v = await x.call(N, "/api/win95/energia", { accion: "encender_vertical", monitor: "V01", pin: "7391", confirmar: true }, c);
    assert.ok([401, 403].includes(v.status));
  }
  assert.equal((await x.call(N, "/api/win95/energia", { accion: "encender_vertical", monitor: "V01", pin: "7391", confirmar: true }, await ck("dispositivo", "pc-01.1"))).status, 401);
  assert.equal((await x.call(E, "/api/win95/xpaceos-emision", { accion: "audio", pantalla: "planeta-admiranext01", sonido: true }, undefined, "https://malo.example")).status, 403);
  assert.equal(x.sent.length, 0);
});

test("verticales: exige PIN y entrega la orden solo al PC del monitor, sin pasar por el DGX", async () => {
  const x = await setup(), VURL = "/api/win95/verticales-philips", NURL = "/api/win95/energia";
  const d1 = await ck("dispositivo", "pc-01.1"), d3 = await ck("dispositivo", "pc-03.1");
  assert.deepEqual(["planeta-admiranext01-v", "planeta-admiranext03-v", "planeta-admiranext05-v", "planeta-admiranext01"].map(monitorVertical), ["V01", "V03", "V05", null]);
  assert.equal((await x.call(V, VURL, { tipo: "latido", presente: true, modelo: "75BDL3650Q", ddc: -1 }, d1)).status, 200);
  assert.equal((await x.call(N, NURL, { accion: "encender_vertical", monitor: "V01", pin: "0000", confirmar: true })).status, 403);
  assert.equal((await x.call(N, NURL, { accion: "encender_vertical", monitor: "macstudio", pin: "7391", confirmar: true })).status, 400);
  assert.equal((await x.call(N, NURL, { accion: "apagar_vertical", monitor: "V01", pcs: ["admiranext03"], pin: "7391", confirmar: true })).status, 400);
  const r = await x.call(N, NURL, { accion: "encender_vertical", monitor: "V01", pin: "7391", confirmar: true });
  assert.equal(r.status, 200, JSON.stringify(r.d));
  assert.equal((await x.call(V, VURL + "?cola=1", null, d3)).d.orden, null);
  const q = await x.call(V, VURL + "?cola=1", null, d1);
  assert.equal(q.d.orden.id, r.d.orden.id);
  assert.equal(q.d.orden.monitor, "V01");
  const energia = JSON.parse(x.kv.get(KEY_ENERGIA) || "null") || estadoVacio();
  assert.equal(colaEjecutor(energia, Date.now()).pendientes.length, 0);
  assert.equal((await x.call(V, VURL, { tipo: "resultado", id: r.d.orden.id, ok: true }, d3)).status, 409);
  assert.equal((await x.call(V, VURL, { tipo: "resultado", id: r.d.orden.id, ok: true, verificado: false, detalle: "V01 activo" }, d1)).status, 200);
  const s = await x.call(V, VURL + "?monitor=V01");
  assert.equal(s.d.orden.estado, "hecha");
  assert.equal((await x.call(V, VURL + "?cola=1", null, d1)).d.orden, null);
});

test("menú: solo las verticales tienen opciones de monitor Philips", () => {
  const nombres = id => opcionesAudioVertical(null, {}, id, [id]).map(x => x.accion);
  assert.deepEqual(nombres("planeta-admiranext01"), ["audio-mute", "audio-unmute"]);
  assert.deepEqual(nombres("planeta-admiranext01-v"), ["audio-mute", "audio-unmute", "vertical-encender", "vertical-apagar"]);
});
