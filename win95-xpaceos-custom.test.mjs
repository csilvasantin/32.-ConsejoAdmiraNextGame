import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as api from "./functions/api/win95/xpaceos-custom.js";
import * as puerta from "./functions/_puerta.js";
import * as X from "./win95-xpacio-lib.mjs";
import { DEMOS } from "./win95-demos-lib.mjs";

const secret = "local-test-only-secret-for-custom-xpacios-2027";
const base = "https://www.admira.live";
async function cookie(s, tipo = "persona") {
  return puerta.COOKIE + "=" + (await puerta.emitir(secret, tipo, s)).valor;
}
function entorno() {
  const mem = new Map();
  return { mem, env: { PUERTA_FIRMA: secret, OJOS_R2: {
    async get(k) { return mem.has(k) ? { text: async () => mem.get(k) } : null; },
    async put(k, v) { mem.set(k, v); },
  } } };
}
const devices = [
  { id: "fleet:admiranext01", name: "AdmiraNeXT01", category: "fleet", state: "online", lastSeen: 1000, ip: "192.168.1.4", token: "private-token" },
  { id: "iot:iphone-duo-fisico", name: "iPhone Duo", category: "iot", state: "offline", lastSeen: null },
  { id: "signage:iphone17-mupi", name: "Player 192.168.1.5", category: "signage", state: "playing", lastSeen: 2000, content: "AA:BB:CC:DD:EE:FF" },
  { id: "iot:sensor-1", name: "Sensor registrado", category: "sensor", state: "unknown", lastSeen: null },
  { id: "iot:admiranext01-fan-1", name: "Ventilador 1", category: "iot", state: "unknown", lastSeen: null },
];

test("Custom se añade a XpaceOS y al menú Demos sin sustituir los Xpacios existentes", () => {
  assert.deepEqual(X.listaXpacios({ ancho: 1280, alto: 800 }, []).map(x => x.id), ["planeta", "foldphones", "mix", "navegador", "custom"]);
  assert.ok(DEMOS.some(d => d.id === "xpacio-custom-iot" && d.label === "Xpacio Custom IoT" && d.url === null));
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /demo-xpacio-custom-iot/);
});

test("inventario privado y saneado; varios Xpacios guardados por usuario", async () => {
  const { env, mem } = entorno();
  const a = await cookie("carlos"), b = await cookie("otra-persona");
  const snapshot = async () => ({ devices, sources: [{ id: "fleet", status: "ok" }] });
  const enviados = [];
  const fetchImpl = async (url, op) => { enviados.push({ url: String(url), body: JSON.parse(op.body) }); return Response.json({ ok: true }); };
  const get = (c) => api.onRequestGet({ request: new Request(base + "/api/win95/xpaceos-custom", { headers: c ? { cookie: c } : {} }), env, snapshot, fetchImpl });
  const post = (c, body, origin = base) => api.onRequestPost({ request: new Request(base + "/api/win95/xpaceos-custom", {
    method: "POST", headers: { ...(c ? { cookie: c } : {}), Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body)
  }), env, snapshot, fetchImpl });

  assert.equal((await get()).status, 401);
  assert.equal((await post(null, { op: "guardar" })).status, 401);
  const r = await get(a);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /private/);
  const d = await r.json();
  assert.equal(d.dispositivos.find(x => x.id === "fleet:admiranext01").estado, "online");
  assert.equal(d.dispositivos.find(x => x.id === "iot:iphone-duo-fisico").estado, "offline");
  assert.equal(d.dispositivos.find(x => x.id === "iot:sensor-1").estado, "desconocido");
  assert.doesNotMatch(JSON.stringify(d), /192\.168|AA:BB|private-token/);

  let res = await post(a, { op: "guardar", revision: 0, xpacio: { nombre: "Showroom", elementos: [{ dispositivo: "fleet:admiranext01", x: .2, y: .3 }] } });
  assert.equal(res.status, 200);
  const uno = await res.json();
  res = await post(a, { op: "guardar", revision: uno.revision, xpacio: { nombre: "Casa", elementos: [{ dispositivo: "iot:iphone-duo-fisico", x: .5, y: .5 }] } });
  assert.equal(res.status, 200);
  const dos = await res.json();
  assert.equal(dos.xpacios.length, 2);
  assert.equal((await (await get(b)).json()).xpacios.length, 0);
  assert.ok([...mem.keys()].every(k => k.startsWith("xpaceos-custom-privado/v1/") && !k.includes("carlos")));

  assert.equal((await post(a, { op: "guardar", revision: 0, xpacio: { nombre: "Viejo", elementos: [] } })).status, 409);
  assert.equal((await post(a, { op: "guardar", revision: 2, xpacio: { nombre: "Falso", elementos: [{ dispositivo: "iot:inventado", x: .5, y: .5 }] } })).status, 400);
  assert.equal((await post(a, { op: "guardar", revision: 2, xpacio: { nombre: "Fuera", elementos: [{ dispositivo: "fleet:admiranext01", x: 2, y: .5 }] } })).status, 400);
  assert.equal((await post(a, { op: "borrar", revision: 2, id: uno.id }, "https://example.com")).status, 403);
  assert.equal((await post(b, { op: "borrar", revision: 0, id: uno.id })).status, 404);

  res = await post(a, { op: "guardar", id: uno.id, revision: 2, xpacio: { nombre: "Showroom", elementos: [] } });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).xpacios.find(x => x.id === uno.id).elementos, []);
  res = await post(a, { op: "borrar", id: uno.id, revision: 3 });
  assert.deepEqual((await res.json()).xpacios.map(x => x.nombre), ["Casa"]);

  assert.equal((await post(a, { op: "orden", dispositivo: "signage:iphone17-mupi", accion: "next", canal: "otro" })).status, 202);
  assert.deepEqual(enviados, [{ url: "https://api.admira.store/locations/cmd", body: { screen: "iphone17-mupi", id: "iphone17-mupi", cmd: "next" } }]);
  assert.equal((await post(a, { op: "orden", dispositivo: "iot:admiranext01-fan-1", accion: "next" })).status, 400);
  assert.equal(enviados.length, 1);
});
