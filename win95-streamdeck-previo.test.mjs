import test from "node:test";
import assert from "node:assert/strict";
import * as P from "./win95-streamdeck-previo-lib.mjs";
import { onRequestGet, onRequestPost } from "./functions/api/win95/previo.js";
import { _olvidarDispositivos, KEY_DISPOSITIVOS } from "./functions/_dispositivos.js";

const FIRMA = "firma-de-prueba-win95-previo-0123456789abcdef";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");
const URLB = "https://www.admira.live/api/win95/previo";
const sinGoogle = async () => ({ ok: false, status: 401, json: async () => ({}) });

async function cookie(tipo, sujeto) {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  return `${COOKIE}=${(await emitir(FIRMA, tipo, sujeto)).valor}`;
}
function entorno(llamadas) {
  const reg = JSON.stringify({ "01": { h: "a".repeat(64), gen: 1 }, "02": { h: "b".repeat(64), gen: 1 } });
  const kv = { get: async (k) => (k === KEY_DISPOSITIVOS ? reg : null), put: async () => {} };
  const nube = async (url, init = {}) => {
    llamadas.push({ url: String(url), init });
    if (String(url).endsWith("/streamdeck/previos")) return new Response(JSON.stringify({ ok: true, ahora: 9, pantallas: { "01": { estado: "vivo", semaforo: "verde", vivo: true, imagen: true, edadMs: 1000, edadImagenMs: 1000, hash: "0123456789abcdef", ip: "10.0.0.1" } } }), { status: 200 });
    if (/\/streamdeck\/previo\/01$/.test(String(url))) return new Response(Buffer.from(JPEG, "base64"), { status: 200, headers: { "content-type": "image/jpeg", etag: '"x"' } });
    if (String(url).endsWith("/streamdeck/previo")) return new Response(JSON.stringify({ ok: true, pantalla: JSON.parse(init.body).pantalla }), { status: 200 });
    return sinGoogle();
  };
  return { env: { CHAT_KV: kv, PUERTA_FIRMA: FIRMA, SUPERCOMPUTER_PREVIO_KEY: "k".repeat(40) }, nube };
}
const post = (c, body) => new Request(URLB, { method: "POST", headers: { ...(c ? { Cookie: c } : {}), "Content-Type": "application/json" }, body: JSON.stringify(body) });
const get = (c, q = "") => new Request(URLB + q, { headers: c ? { Cookie: c } : {} });

test("pantallas por equipo: el 01 firma 01 y 01V; nadie firma la de otro", () => {
  assert.deepEqual(P.pantallasDe("01"), ["01", "01V"]);
  assert.deepEqual(P.pantallasDe("04"), ["04"]);
  assert.equal(P.validarEnvio({ pantalla: "03", estado: "vivo" }, "02"), "equipo");
  assert.equal(P.validarEnvio({ pantalla: "02", estado: "raro" }, "02"), "estado");
  assert.equal(P.validarEnvio({ pantalla: "02", estado: "minimizado" }, "02"), null);
});

test("leer: personas y el deck del 01; nunca invitados ni otros equipos", () => {
  assert.equal(P.puedeLeer({ ok: true, tipo: "persona" }), true);
  assert.equal(P.puedeLeer({ ok: true, tipo: "google" }), true);
  assert.equal(P.puedeLeer({ ok: true, tipo: "dispositivo", pc: "01" }), true);
  assert.equal(P.puedeLeer({ ok: true, tipo: "dispositivo", pc: "03" }), true);
  assert.equal(P.puedeLeer({ ok: true, tipo: "dispositivo", pc: "09" }), false);
  assert.equal(P.puedeLeer({ ok: true, tipo: "kiosco" }), false);
  assert.equal(P.puedeLeer({ ok: true, tipo: "invitado" }), false);
  assert.equal(P.puedeLeer({ ok: false }), false);
});

test("teclas: Mando (admiranext0N) y deck físico (previos.destino con título 01…01V)", () => {
  assert.equal(P.pantallaDeEquipo("admiranext03"), "03");
  assert.equal(P.pantallaDeEquipo("mbp14"), null);
  assert.equal(P.pantallaDeTecla({ u: "com.admira.previos.destino", t: "01V" }), "01V");
  assert.equal(P.pantallaDeTecla({ u: "com.admira.previos.destino", t: "MBP14" }), null);
  assert.equal(P.pantallaDeTecla({ u: "com.admira.previos.pieza", t: "01" }), null);
});

test("rótulo y semáforo: una imagen vieja o un player parado nunca pasan por «EN VIVO»", () => {
  assert.deepEqual(P.rotuloPrevio({ estado: "vivo", edadImagenMs: 2400 }), { clase: "verde", texto: "EN VIVO · 2 s", imagen: true });
  assert.equal(P.rotuloPrevio({ estado: "imagen_vieja", edadImagenMs: 40000 }).imagen, false);
  assert.equal(P.rotuloPrevio({ estado: "imagen_vieja", edadImagenMs: 40000 }).clase, "amarillo");
  assert.equal(P.rotuloPrevio({ estado: "minimizado" }).texto, "player minimizado");
  assert.equal(P.rotuloPrevio({ estado: "fuera_de_linea", edadMs: 120000 }).clase, "rojo");
  assert.equal(P.rotuloPrevio(null).clase, "rojo");
});

test("estado limpio: solo campos conocidos (nada de IPs ni extras del Worker)", () => {
  const e = P.limpiarEstado({ ahora: 5, pantallas: { "02": { estado: "vivo", semaforo: "verde", hash: "zz", ip: "1.2.3.4" } } });
  assert.deepEqual(Object.keys(e.pantallas), P.PANTALLAS);
  assert.equal(e.pantallas["02"].hash, null);
  assert.ok(!JSON.stringify(e).includes("1.2.3.4"));
  assert.equal(e.pantallas["04"].semaforo, "rojo");
});

test("endpoint: sin sesión 401; un dispositivo sube SU pantalla; el 02 no puede subir la del 03 y sí leer los previos de los players", async () => {
  _olvidarDispositivos();
  const llamadas = [];
  const { env, nube } = entorno(llamadas);
  const ctx = (request) => ({ request, env, fetchImpl: nube });
  assert.equal((await onRequestPost(ctx(post(null, { pantalla: "02", estado: "minimizado" })))).status, 401);
  assert.equal((await onRequestGet(ctx(get(null)))).status, 401);
  const c02 = await cookie("dispositivo", "pc-02.1");
  const ok = await onRequestPost(ctx(post(c02, { pantalla: "02", estado: "vivo", imagenB64: JPEG })));
  assert.equal(ok.status, 200);
  const enviada = llamadas.find((l) => l.url.endsWith("/streamdeck/previo"));
  assert.equal(enviada.init.headers["x-previo-pc"], "02", "el equipo lo pone el servidor, no el cuerpo");
  assert.equal((await onRequestPost(ctx(post(c02, { pantalla: "03", estado: "minimizado" })))).status, 403);
  assert.equal((await onRequestGet(ctx(get(c02)))).status, 200, "un AdmiraNeXT vigente lee los previos de los players");
  assert.equal((await onRequestGet(ctx(get(await cookie("dispositivo", "pc-03.1"))))).status, 401, "un equipo revocado o sin alta no lee");
  const persona = await cookie("persona", "arquitecto");
  assert.equal((await onRequestPost(ctx(post(persona, { pantalla: "02", estado: "minimizado" })))).status, 403, "solo los equipos suben previos");
});

test("endpoint: el deck del 01 y las personas leen estado e imagen; la respuesta va sin secretos ni caché", async () => {
  _olvidarDispositivos();
  const llamadas = [];
  const { env, nube } = entorno(llamadas);
  const ctx = (request) => ({ request, env, fetchImpl: nube });
  for (const c of [await cookie("dispositivo", "pc-01.1"), await cookie("persona", "arquitecto")]) {
    const r = await onRequestGet(ctx(get(c)));
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.pantallas["01"].semaforo, "verde");
    assert.ok(!JSON.stringify(d).includes("10.0.0.1"));
    const img = await onRequestGet(ctx(get(c, "?p=01")));
    assert.equal(img.status, 200); assert.equal(img.headers.get("content-type"), "image/jpeg");
    assert.match(img.headers.get("cache-control"), /no-store/);
  }
  assert.equal((await onRequestGet(ctx(get(await cookie("persona", "arquitecto"), "?p=07")))).status, 400);
  assert.ok(llamadas.every((l) => l.init.headers && l.init.headers["x-previo-key"]), "al Worker siempre con su clave");
});

test("sin el secreto configurado: 503, nunca abierto", async () => {
  _olvidarDispositivos();
  const { env, nube } = entorno([]);
  delete env.SUPERCOMPUTER_PREVIO_KEY;
  const r = await onRequestGet({ request: get(await cookie("persona", "arquitecto")), env, fetchImpl: nube });
  assert.equal(r.status, 503);
});

test("Win95: los previos se piden con sesión al mismo origen y se pintan en el Mando y en la cara física", async () => {
  const { readFileSync } = await import("node:fs");
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /import \* as Win95StreamDeckPrevio from '\/win95-streamdeck-previo-lib\.mjs\?v=20261211-previo'/);
  assert.match(html, /fetch\('\/api\/win95\/previo',\{credentials:'same-origin'/);
  assert.match(html, /function spPintar\(/);
  assert.match(html, /spDecorar\(k,p,k\.lastChild\)/, "no pisa el rótulo del Mando");
  assert.doesNotMatch(html.slice(html.indexOf("function spCargar"), html.indexOf("function spArrancar")), /localStorage|indexedDB/, "sin historial de fotogramas");
});

test("05V: el equipo 05 firma 05V y el 01 no puede firmarlo", () => {
  assert.deepEqual(P.pantallasDe("05"), ["05", "05V"]);
  assert.equal(P.validarEnvio({ pantalla: "05V", estado: "vivo", imagenB64: JPEG }, "05"), null);
  assert.equal(P.validarEnvio({ pantalla: "05V", estado: "vivo", imagenB64: JPEG }, "01"), "equipo");
  assert.equal(P.pantallaDeTecla({ u: "com.admira.previos.destino", t: "05V" }), "05V");
});
