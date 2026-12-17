// Escritorio por usuario de Win95/XpaceOS: esquema, saneado y API /api/win95/escritorio.
// node --test win95-escritorio.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { ESQUEMA, VERSION, MAX_CUERPO, claveKV, sanear, registro } from "./win95-escritorio-lib.mjs";
import * as api from "./functions/api/win95/escritorio.js";
import { emitirSesion, COOKIE_SESION } from "./chat-hilo-lib.mjs";

function kvFalso() {
  const m = new Map();
  return { async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); }, m };
}
const FIRMA = "z".repeat(48);
const env = (extra) => ({ CHAT_KV: kvFalso(), PUERTA_FIRMA: FIRMA, CONSUMOS_LECTURAS_TOKEN: "x".repeat(32), ...(extra || {}) });
const req = (method, { cookie = "", body, origin = "https://www.admira.live", crudo } = {}) =>
  new Request("https://www.admira.live/api/win95/escritorio", {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(method !== "GET" && origin ? { Origin: origin } : {}), ...(body !== undefined || crudo !== undefined ? { "content-type": "application/json" } : {}) },
    body: crudo !== undefined ? crudo : body !== undefined ? JSON.stringify(body) : undefined,
  });
const sesion = async (e, email) => COOKIE_SESION + "=" + (await emitirSesion(e, email)).valor;
const A = "csilva@admira.com", B = "csilvasantin@gmail.com";
const perfilEjemplo = () => ({
  esquema: ESQUEMA, v: 1, skin: "xpaceos", escritorio: { w: 640, h: 452, extended: false },
  iconos: { browser: { left: 4, top: 68, movido: false }, "fld-1": { left: 82, top: 130, movido: true } },
  tienda: {
    v: 2, seq: 3, leeme: null,
    items: [{ id: "fld-1", kind: "folder", name: "Proyectos", parent: null, ico: "folder", left: 82, top: 130 }, { id: "doc2", kind: "doc", name: "Nota.txt", text: "hola", parent: "fld-1" }],
    trash: [{ def: { id: "ssaver", kind: "app", app: "ssaver", name: "Protector de pantalla", parent: null, left: 564, top: 192 }, from: null, when: "2026-12-05T18:00:00.000Z" }],
    hidden: { "doc-x": 1 }, apps: { ssaver: { parent: null, trashed: true } },
  },
});

test("sanear: perfil válido se conserva (papelera, carpetas, iconos, skin)", () => {
  const { perfil, errores } = sanear(perfilEjemplo());
  assert.deepEqual(errores, []);
  assert.equal(perfil.skin, "xpaceos");
  assert.equal(perfil.tienda.trash[0].def.id, "ssaver");
  assert.deepEqual(perfil.tienda.apps.ssaver, { parent: null, trashed: true });
  assert.equal(perfil.iconos["fld-1"].movido, true);
  assert.equal(perfil.tienda.items.length, 2);
});

test("sanear: descarta ids peligrosos, clamp de posiciones, skin desconocido y versión futura", () => {
  const sucio = JSON.parse('{"v":1,"skin":"hack","iconos":{"__proto__":{"left":1,"top":1},"ok":{"left":99999,"top":-999},"a b":{"left":1,"top":1}},"tienda":{"items":[{"id":"__proto__"},{"id":"bien","constructor":1,"parent":"mal id"}],"trash":[{"def":{"id":"x y"}},5],"hidden":{"__proto__":1,"h1":1},"apps":{"constructor":{"trashed":true}}}}');
  const { perfil, errores } = sanear(sucio);
  assert.equal(perfil.skin, "win95");
  assert.equal(Object.keys(perfil.iconos).join(), "ok");
  assert.equal(perfil.iconos.ok.left, 8000);
  assert.equal(perfil.iconos.ok.top, -64);
  assert.equal(perfil.tienda.items.length, 1);
  assert.equal(perfil.tienda.items[0].parent, null);
  assert.equal(Object.keys(perfil.tienda.items[0]).includes("constructor"), false);
  assert.equal(perfil.tienda.trash.length, 0);
  assert.deepEqual(Object.keys(perfil.tienda.hidden), ["h1"]);
  assert.deepEqual(Object.keys(perfil.tienda.apps), []);
  assert.ok(errores.length >= 4);
  assert.equal(({}).left, undefined);   // sin contaminación del prototipo
  assert.equal(sanear({ v: VERSION + 1 }).perfil, null);
  assert.equal(sanear([]).perfil, null);
  assert.equal(sanear(null).perfil, null);
});

test("registro: la revisión sube y el email va en minúsculas", () => {
  const r1 = registro("Carlos@Admira.com", { x: 1 }, null, 1000);
  assert.deepEqual([r1.rev, r1.at, r1.email], [1, 1000, "carlos@admira.com"]);
  assert.equal(registro("a@b.c", {}, r1, 2000).rev, 2);
  assert.equal(claveKV(" A@B.c "), "win95:escritorio:v1:a@b.c");
});

test("API: sin sesión 401 en GET, PUT y DELETE", async () => {
  const e = env();
  for (const [m, h] of [["GET", api.onRequestGet], ["PUT", api.onRequestPut], ["DELETE", api.onRequestDelete]]) {
    const r = await h({ request: req(m, { body: m === "PUT" ? { perfil: perfilEjemplo() } : undefined }), env: e });
    assert.equal(r.status, 401, m);
  }
  assert.equal(e.CHAT_KV.m.size, 0);
});

test("API: PUT guarda y GET devuelve lo mismo; la revisión sube", async () => {
  const e = env(), ck = await sesion(e, A);
  const g0 = await (await api.onRequestGet({ request: req("GET", { cookie: ck }), env: e })).json();
  assert.equal(g0.ok, true); assert.equal(g0.perfil, null); assert.equal(g0.rev, 0);
  const p1 = await api.onRequestPut({ request: req("PUT", { cookie: ck, body: { perfil: perfilEjemplo() } }), env: e });
  assert.equal(p1.status, 200);
  const j1 = await p1.json(); assert.equal(j1.rev, 1);
  const j2 = await (await api.onRequestPut({ request: req("PUT", { cookie: ck, body: { perfil: perfilEjemplo() } }), env: e })).json();
  assert.equal(j2.rev, 2);
  const g = await (await api.onRequestGet({ request: req("GET", { cookie: ck }), env: e })).json();
  assert.equal(g.rev, 2);
  assert.equal(g.perfil.tienda.trash[0].def.id, "ssaver");
  assert.equal(g.perfil.skin, "xpaceos");
  assert.ok(e.CHAT_KV.m.has(claveKV(A)));
});

test("API: cada usuario ve solo el suyo, y el email del cuerpo se ignora", async () => {
  const e = env(), ca = await sesion(e, A), cb = await sesion(e, B);
  const pa = perfilEjemplo();
  await api.onRequestPut({ request: req("PUT", { cookie: ca, body: { perfil: { ...pa, email: B, usuario: B } } }), env: e });
  const gb = await (await api.onRequestGet({ request: req("GET", { cookie: cb }), env: e })).json();
  assert.equal(gb.perfil, null);
  assert.equal(e.CHAT_KV.m.has(claveKV(B)), false);
  const pb = perfilEjemplo(); pb.tienda.trash = [];
  await api.onRequestPut({ request: req("PUT", { cookie: cb, body: { perfil: pb } }), env: e });
  const ga = await (await api.onRequestGet({ request: req("GET", { cookie: ca }), env: e })).json();
  const gb2 = await (await api.onRequestGet({ request: req("GET", { cookie: cb }), env: e })).json();
  assert.equal(ga.perfil.tienda.trash.length, 1);
  assert.equal(gb2.perfil.tienda.trash.length, 0);
  assert.ok(!JSON.stringify(ga.perfil).includes(B));
});

test("API: PUT exige misma Origin, rechaza JSON roto, perfil inválido y cuerpo enorme", async () => {
  const e = env(), ck = await sesion(e, A);
  assert.equal((await api.onRequestPut({ request: req("PUT", { cookie: ck, body: { perfil: perfilEjemplo() }, origin: "https://evil.example" }), env: e })).status, 401);
  assert.equal((await api.onRequestPut({ request: req("PUT", { cookie: ck, crudo: "{no json" }), env: e })).status, 400);
  assert.equal((await api.onRequestPut({ request: req("PUT", { cookie: ck, body: { perfil: { v: 99 } } }), env: e })).status, 400);
  assert.equal((await api.onRequestPut({ request: req("PUT", { cookie: ck, crudo: JSON.stringify({ perfil: { tienda: { leeme: "a".repeat(MAX_CUERPO) } } }) }), env: e })).status, 413);
  assert.equal(e.CHAT_KV.m.size, 0);
});

test("API: DELETE restaura el escritorio por defecto (borra solo el del usuario)", async () => {
  const e = env(), ca = await sesion(e, A), cb = await sesion(e, B);
  for (const c of [ca, cb]) await api.onRequestPut({ request: req("PUT", { cookie: c, body: { perfil: perfilEjemplo() } }), env: e });
  assert.equal((await api.onRequestDelete({ request: req("DELETE", { cookie: ca }), env: e })).status, 200);
  assert.equal(e.CHAT_KV.m.has(claveKV(A)), false);
  assert.equal(e.CHAT_KV.m.has(claveKV(B)), true);
});

test("API: interruptor WIN95_ESCRITORIO_OFF=1 y sin almacén", async () => {
  const e = env({ WIN95_ESCRITORIO_OFF: "1" }), ck = await sesion(e, A);
  const g = await (await api.onRequestGet({ request: req("GET", { cookie: ck }), env: e })).json();
  assert.equal(g.activo, false);
  assert.equal((await api.onRequestPut({ request: req("PUT", { cookie: ck, body: { perfil: perfilEjemplo() } }), env: e })).status, 503);
  const sin = { PUERTA_FIRMA: FIRMA, CONSUMOS_LECTURAS_TOKEN: "x".repeat(32) }, ck2 = await sesion(sin, A);
  const g2 = await (await api.onRequestGet({ request: req("GET", { cookie: ck2 }), env: sin })).json();
  assert.equal(g2.almacen, false);
  assert.equal((await api.onRequestPut({ request: req("PUT", { cookie: ck2, body: { perfil: perfilEjemplo() } }), env: sin })).status, 503);
});
