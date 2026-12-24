// El Musicólogo reconoce la sesión real con la que Win95 está abierto en un AdmiraNeXT (cookie de dispositivo vigente).
import test from "node:test";
import assert from "node:assert/strict";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { _olvidarDispositivos, KEY_DISPOSITIVOS, sujetoDe } from "./functions/_dispositivos.js";
import * as escuchar from "./functions/api/musicologo/escuchar.js";
import * as identificar from "./functions/api/musicologo/identificar.js";
import * as youtube from "./functions/api/musicologo/youtube.js";
import { onRequest as middleware } from "./functions/_middleware.js";
import { onRequestGet as carlosInfo } from "./functions/api/council/carlos-silva-info.js";

const S = "firma-de-prueba-musicologo-0123456789abcdef012345";
const mem = () => { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } }; };
async function entorno(reg = { "03": { h: "a".repeat(64), gen: 1, alta: 1 } }) {
  _olvidarDispositivos();
  const kv = mem();
  kv.m.set(KEY_DISPOSITIVOS, JSON.stringify(reg));
  return { PUERTA_FIRMA: S, RECORTE_KV: kv };
}
async function galleta(tipo, sujeto) {
  const c = await emitir(S, tipo, sujeto);
  return COOKIE + "=" + c.valor;
}
const wavCorto = () => new Uint8Array(10); // pasa la sesión y cae en 400 «formato», sin llamar a la IA

const pedirEscuchar = (env, cookie) => escuchar.onRequestPost({
  request: new Request("https://www.admira.live/api/musicologo/escuchar", { method: "POST", headers: { "content-type": "audio/wav", origin: "https://www.admira.live", ...(cookie ? { cookie } : {}) }, body: wavCorto() }),
  env,
});
const pedirIdentificar = (env, cookie) => identificar.onRequestPost({
  request: new Request("https://www.admira.live/api/musicologo/identificar", { method: "POST", headers: { "content-type": "application/json", origin: "https://www.admira.live", ...(cookie ? { cookie } : {}) }, body: "{}" }),
  env,
});
const pedirYoutube = (env, cookie) => youtube.onRequestGet({
  request: new Request("https://www.admira.live/api/musicologo/youtube?q=", { headers: cookie ? { cookie } : {} }),
  env,
});

test("escuchar: la cookie de DISPOSITIVO vigente del AdmiraNeXT (Win95 abierto sin login Google) ya no recibe 401", async () => {
  const env = await entorno();
  const r = await pedirEscuchar(env, await galleta("dispositivo", sujetoDe("03", 1)));
  assert.notEqual(r.status, 401);
  assert.equal(r.status, 400); // sesión aceptada; el cuerpo de prueba no es WAV
  assert.equal((await r.json()).motivo, "formato");
});

test("escuchar: persona, agente y kiosco siguen aceptados", async () => {
  for (const [tipo, sujeto] of [["persona", "csilva@admira.com"], ["agente", "neo"], ["kiosco", "kiosco-1"]]) {
    const env = await entorno();
    const r = await pedirEscuchar(env, await galleta(tipo, sujeto));
    assert.equal(r.status, 400, tipo);
  }
});

test("escuchar: dispositivo REVOCADO (gen distinto o dado de baja) → 401", async () => {
  let env = await entorno({ "03": { h: "a".repeat(64), gen: 2, alta: 1 } });
  assert.equal((await pedirEscuchar(env, await galleta("dispositivo", sujetoDe("03", 1)))).status, 401);
  env = await entorno({});
  assert.equal((await pedirEscuchar(env, await galleta("dispositivo", sujetoDe("03", 1)))).status, 401);
});

test("escuchar: anónimo sin sesión e invitado siguen en 401; cookie manipulada también", async () => {
  const env = await entorno();
  assert.equal((await pedirEscuchar(env, "")).status, 401);
  assert.equal((await pedirEscuchar(env, await galleta("invitado", "win95-next"))).status, 401);
  const buena = await galleta("dispositivo", sujetoDe("03", 1));
  assert.equal((await pedirEscuchar(env, buena.slice(0, -3) + "AAA")).status, 401);
});

test("identificar y youtube de El Musicólogo: mismo criterio de sesión", async () => {
  const env = await entorno();
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  assert.notEqual((await pedirIdentificar(env, disp)).status, 401);
  assert.notEqual((await pedirYoutube(env, disp)).status, 401);
  assert.equal((await pedirIdentificar(env, "")).status, 401);
  assert.equal((await pedirYoutube(env, "")).status, 401);
  assert.equal((await pedirIdentificar(env, await galleta("invitado", "win95-next"))).status, 401);
  assert.equal((await pedirYoutube(env, await galleta("invitado", "win95-next"))).status, 401);
});

test("Zona Superprotegida intacta: el dispositivo vigente del AdmiraNeXT sigue sin entrar en fichas ni en carlos-silva-info", async () => {
  const env = await entorno();
  const disp = await galleta("dispositivo", sujetoDe("03", 1));
  for (const ruta of ["/consejero.html", "/consejero.html?p=carlos-silva", "/consejeros/"]) {
    const r = await middleware({ request: new Request("https://www.admira.live" + ruta, { headers: { cookie: disp, accept: "text/html" } }), env, next: async () => new Response("SECRETO") });
    assert.ok(r.status === 401 || r.status === 403, ruta + " → " + r.status);
    assert.doesNotMatch(await r.text(), /SECRETO/);
  }
  const api = await middleware({ request: new Request("https://www.admira.live/api/council/carlos-silva-info", { headers: { cookie: disp } }), env, next: async () => carlosInfo({ request: new Request("https://www.admira.live/api/council/carlos-silva-info", { headers: { cookie: disp } }), env }) });
  assert.ok(api.status === 401 || api.status === 403, "api → " + api.status);
  const anon = await middleware({ request: new Request("https://www.admira.live/api/council/carlos-silva-info"), env, next: async () => carlosInfo({ request: new Request("https://www.admira.live/api/council/carlos-silva-info"), env }) });
  assert.equal(anon.status, 401);
});
