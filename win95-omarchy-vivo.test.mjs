// Omarchy en vivo (15-dic-2026): quién entra a /api/win95/omarchy y cómo, y que nunca se escapa el origen ni el token.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { invitadoPuede } from "./functions/_invitado.js";
import { onRequest, origenDe, configurado, modoDe, origenPermitido, peticionTunel } from "./functions/api/win95/omarchy.js";

const FIRMA = "s".repeat(40);
const ENV = { PUERTA_FIRMA: FIRMA, OMARCHY_ORIGEN: "https://omarchy-origen.example.com/", OMARCHY_ACCESS_ID: "abcdef1234.access", OMARCHY_ACCESS_SECRET: "x".repeat(40) };
const sinGoogle = async () => new Response("", { status: 401 });
async function cookie(tipo) { const c = await emitir(FIRMA, tipo, "prueba", Math.floor(Date.now() / 1000)); return COOKIE + "=" + c.valor; }
function pet(cab = {}, url = "https://www.admira.live/api/win95/omarchy", method = "GET") { return new Request(url, { method, headers: cab }); }
const WS = { upgrade: "websocket", connection: "Upgrade", "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==", "sec-websocket-version": "13", "sec-websocket-protocol": "binary", origin: "https://www.admira.live" };

test("origen del túnel: solo https, sin ruta ni credenciales; configurado pide las tres variables", () => {
  assert.equal(origenDe(ENV), "https://omarchy-origen.example.com");
  assert.equal(origenDe({ OMARCHY_ORIGEN: "http://x.example.com" }), null);
  assert.equal(origenDe({ OMARCHY_ORIGEN: "https://u:p@x.example.com" }), null);
  assert.equal(origenDe({ OMARCHY_ORIGEN: "https://localhost" }), null);
  assert.equal(origenDe({}), null);
  assert.equal(configurado(ENV), true);
  assert.equal(configurado({ ...ENV, OMARCHY_ACCESS_SECRET: "" }), false);
  assert.equal(configurado({ ...ENV, OMARCHY_ORIGEN: "" }), false);
});

test("modo: la sesión controla; el invitado solo mira y solo con OMARCHY_INVITADOS=1; dispositivo y nadie, fuera", async () => {
  assert.equal(await modoDe(pet({ cookie: await cookie("persona") }), ENV, sinGoogle), "control");
  assert.equal(await modoDe(pet({ cookie: await cookie("agente") }), ENV, sinGoogle), "control");
  assert.equal(await modoDe(pet({ cookie: await cookie("kiosco") }), ENV, sinGoogle), null);
  assert.equal(await modoDe(pet({ cookie: await cookie("invitado") }), ENV, sinGoogle), null);
  assert.equal(await modoDe(pet({ cookie: await cookie("invitado") }), { ...ENV, OMARCHY_INVITADOS: "1" }, sinGoogle), "ver");
  assert.equal(await modoDe(pet({ cookie: await cookie("dispositivo") }), { ...ENV, OMARCHY_INVITADOS: "1" }, sinGoogle), null);
  assert.equal(await modoDe(pet(), { ...ENV, OMARCHY_INVITADOS: "1" }, sinGoogle), null);
});

test("estado: 401 sin sesión; con sesión dice configurado y modo, sin origen ni token", async () => {
  let r = await onRequest({ request: pet(), env: ENV, fetchImpl: sinGoogle });
  assert.equal(r.status, 401);
  r = await onRequest({ request: pet({ cookie: await cookie("persona") }), env: ENV, fetchImpl: sinGoogle });
  assert.equal(r.status, 200);
  const t = await r.text();
  assert.deepEqual(JSON.parse(t), { ok: true, configurado: true, modo: "control" });
  assert.ok(!t.includes("example.com") && !t.includes("xxxx") && !t.includes("access"));
  assert.match(r.headers.get("cache-control"), /no-store/);
  r = await onRequest({ request: pet({ cookie: await cookie("persona") }), env: { PUERTA_FIRMA: FIRMA }, fetchImpl: sinGoogle });
  assert.deepEqual(await r.json(), { ok: true, configurado: false, modo: "control" });
  r = await onRequest({ request: pet({ cookie: await cookie("persona") }, undefined, "POST"), env: ENV, fetchImpl: sinGoogle });
  assert.equal(r.status, 405);
});

test("WebSocket: exige sesión, mismo origen y configuración; va a /control o /ver con el token y sin la cookie", async () => {
  const c = await cookie("persona");
  assert.equal(origenPermitido(pet(WS)), true);
  assert.equal(origenPermitido(pet({ ...WS, origin: "https://malo.example.com" })), false);
  assert.equal(origenPermitido(pet({ upgrade: "websocket" })), false);
  let llamadas = [];
  const tunel = async (req) => { if (typeof req === "string" || !req.headers.get("upgrade")) return new Response("", { status: 401 }); llamadas.push(req); return new Response("no", { status: 403 }); };
  let r = await onRequest({ request: pet(WS), env: ENV, fetchImpl: tunel });
  assert.equal(r.status, 401); assert.equal(llamadas.length, 0);
  r = await onRequest({ request: pet({ ...WS, cookie: c, origin: "https://malo.example.com" }), env: ENV, fetchImpl: tunel });
  assert.equal(r.status, 403); assert.equal(llamadas.length, 0);
  r = await onRequest({ request: pet({ ...WS, cookie: c }), env: { PUERTA_FIRMA: FIRMA }, fetchImpl: tunel });
  assert.equal(r.status, 503); assert.equal(llamadas.length, 0);
  r = await onRequest({ request: pet({ ...WS, cookie: c }), env: ENV, fetchImpl: tunel });
  assert.equal(r.status, 502);   // el túnel no ha aceptado: nunca se reenvía su respuesta
  assert.ok(!(await r.text()).includes("example.com"));
  assert.equal(llamadas.length, 1);
  const q = llamadas[0];
  assert.equal(q.url, "https://omarchy-origen.example.com/control");
  assert.equal(q.headers.get("cf-access-client-id"), ENV.OMARCHY_ACCESS_ID);
  assert.equal(q.headers.get("cf-access-client-secret"), ENV.OMARCHY_ACCESS_SECRET);
  assert.equal(q.headers.get("cookie"), null); assert.equal(q.headers.get("origin"), null);
  assert.equal(q.headers.get("sec-websocket-protocol"), "binary");
  const v = peticionTunel(pet(WS), ENV, "ver");
  assert.equal(v.url, "https://omarchy-origen.example.com/ver");
});

test("invitado: la puerta le deja pedir el visor y la API (solo GET); nada más nuevo", () => {
  assert.equal(invitadoPuede("/api/win95/omarchy", "GET"), true);
  assert.equal(invitadoPuede("/api/win95/omarchy", "POST"), false);
  assert.equal(invitadoPuede("/api/win95/omarchy/otra", "GET"), false);
  assert.equal(invitadoPuede("/assets/novnc/core/rfb.js", "GET"), true);
  assert.equal(invitadoPuede("/assets/novnc/core/../../x.js", "GET"), false);
  assert.equal(invitadoPuede("/api/win95/ojos-remotos", "GET"), false);
});

test("Win95: carga la ventana, la despacha desde Ejecutar y está en Programas", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /r\.action==='omarchy-vivo'/); assert.match(html, /win95-omarchy-vivo\.js\?v=/); assert.match(html, /id:'omvivo'/);
  const js = readFileSync(new URL("./assets/win95-omarchy-vivo.js", import.meta.url), "utf8");
  assert.match(js, /\/api\/win95\/omarchy/); assert.match(js, /viewOnly = S\.modo !== "control"/);
  assert.ok(readFileSync(new URL("./assets/novnc/core/rfb.js", import.meta.url), "utf8").length > 1000);
});
