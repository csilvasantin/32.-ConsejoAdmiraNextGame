import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet, onRequestPost } from "./functions/api/win95/xpaceos-despertar-mix.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { COLORES_DESPERTAR, resumenMix, textoMix, detectorMix } from "./win95-xpaceos-despertar-lib.mjs";
import { peticionesFlotaMix } from "./win95-xpaceos-despertar-ui.mjs";

const FIRMA = "firma-de-prueba-despertar-mix-0123456789abcdef";
const BASE = "https://www.admira.live";
const URLB = BASE + "/api/win95/xpaceos-despertar-mix";
const J = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json" } });

async function entorno() {
  const mem = new Map(), enviadas = [], usb = [], players = {};
  const env = { PUERTA_FIRMA: FIRMA, RECORTE_KV: {
    async get(k) { return mem.get(k) ?? null; },
    async put(k, v, o) { mem.set(k, v); if (o?.metadata) usb.push(o.metadata); }
  } };
  const reloj = { t: Date.now() };
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.pathname === "/locations/cmd" && init.method === "POST") { enviadas.push(JSON.parse(init.body)); return J({ ok: true }); }
    if (u.pathname === "/locations/cmd/ack") return J({ ok: true, seen: false });
    if (u.pathname === "/signage/screens") return J({ screens: [] });
    if (u.pathname === "/signage/now") {
      const screen = u.searchParams.get("screen");
      return J(players[screen] || { ok: true, screen, lastSeen: null, item: null });
    }
    if (u.pathname === "/now") return J({ ok: true, screens: [] });
    if (u.pathname === "/api/playlist") {
      const screen = u.searchParams.get("screen");
      return J({ ok: true, auto: [], draft: { screen, items: [{ id: "pieza-1", title: "Contenido #Admira", asset: "https://stock.admira.store/stock/pieza-1/asset.jpg", assetType: "image", seconds: 10 }] } });
    }
    return J({ ok: false }, 404);
  };
  const cookie = COOKIE + "=" + (await emitir(FIRMA, "persona", "arquitecto")).valor;
  const get = (q = "", auth = true) => onRequestGet({ request: new Request(URLB + q, { headers: auth ? { Cookie: cookie } : {} }), env, fetchImpl, ahora: reloj.t });
  const post = (b, auth = true, origin = BASE) => onRequestPost({ request: new Request(URLB, { method: "POST",
    headers: { ...(auth ? { Cookie: cookie } : {}), Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(b) }), env, fetchImpl, ahora: reloj.t });
  return { mem, enviadas, usb, players, reloj, get, post };
}
const playing = (t, extra = {}) => ({ ok: true, lastSeen: t, ip: "10.1.2.3", item: { id: "pieza-1", title: "Contenido #Admira", type: "video", playback: { state: "playing" } }, ...extra });

test("requiere sesión y mismo origen; leer y simular no envían órdenes", async () => {
  const e = await entorno();
  assert.equal((await e.get("", false)).status, 401);
  assert.equal((await e.post({}, false)).status, 401);
  assert.equal((await e.post({}, true, "https://otro.example")).status, 403);
  assert.equal((await e.post({ dispositivos: ["otro"] })).status, 400);
  assert.equal((await e.post({ url: "https://otro.example" })).status, 400);
  const inicial = await (await e.get()).json();
  assert.deepEqual(Object.values(inicial.dispositivos).map(x => x.estado), ["pendiente", "pendiente", "pendiente"]);
  const sim = await (await e.post({ simular: true, dispositivos: ["mix-mbp14"] })).json();
  assert.equal(sim.simulado, true);
  assert.deepEqual(sim.plan[0].ordenes, [{ via: "mac", screen: "macbookpronegro14-vigilante", cmd: "start" }]);
  assert.equal(e.enviadas.length, 0);
  assert.equal(e.usb.length, 0);
  assert.equal(e.mem.size, 0);
});

test("MBP14: arranque simulado conserva el canal y exige contenido nuevo", async () => {
  const e = await entorno();
  e.players.macbookpronegro14 = { ok: true, lastSeen: e.reloj.t - 1000000, item: { id: "vieja", title: "Anterior" } };
  const r = await (await e.post({ dispositivos: ["mix-mbp14"] })).json();
  assert.equal(r.dispositivos["mix-mbp14"].estado, "iniciando");
  assert.deepEqual(e.enviadas.map(x => [x.screen, x.cmd]), [["macbookpronegro14-vigilante", "start"]]);
  assert.equal((await (await e.get()).json()).dispositivos["mix-mbp14"].estado, "iniciando");
  e.reloj.t += 6000;
  e.players.macbookpronegro14 = playing(e.reloj.t);
  e.players.macbookpronegro14.item.playback.state = "downloading";
  assert.equal((await (await e.get()).json()).dispositivos["mix-mbp14"].estado, "descargando");
  e.players.macbookpronegro14 = playing(e.reloj.t, { standby: true });
  assert.notEqual((await (await e.get()).json()).dispositivos["mix-mbp14"].estado, "listo");
  e.players.macbookpronegro14 = playing(e.reloj.t, { screensaver: true });
  assert.equal((await (await e.get()).json()).dispositivos["mix-mbp14"].estado, "protector");
  e.players.macbookpronegro14 = playing(e.reloj.t);
  const d = await (await e.get()).json();
  assert.equal(d.dispositivos["mix-mbp14"].estado, "listo");
  assert.equal(d.dispositivos["mix-mbp14"].titulo, "Contenido #Admira");
  assert.ok(!JSON.stringify(d).includes("10.1.2.3"));
  assert.deepEqual(peticionesFlotaMix().map(x => [x.machine, x.action]), [["macbookpronegro14", "displaywake"], ["macbookpronegro14", "signage_on"]]);
});

test("Fold: canales y USB; el reintento solo afecta a los elegidos", async () => {
  const e = await entorno();
  await e.get("?receptor=mix-fold5");
  const r = await (await e.post({ dispositivos: ["mix-fold5", "mix-fold8"] })).json();
  assert.equal(r.dispositivos["mix-mbp14"].estado, "pendiente");
  assert.ok(!e.enviadas.some(x => x.screen.includes("macbookpro")));
  assert.deepEqual(e.usb.map(x => [x.equipo, x.accion]), [["samsung-fold", "abrir"]]);
  assert.deepEqual(e.enviadas.map(x => x.screen).sort(), ["fold-carlos-pruebas", "galaxy-z-fold5", "samsung-galaxy-fold-8-mupi"]);
  const orden = (await (await e.get("?receptor=mix-fold5")).json()).orden;
  assert.ok(orden);
  const l = await (await e.get("?lista=mix-fold5&orden=" + orden.id)).json();
  assert.equal(l.items[0].titulo, "Contenido #Admira");
  const igual = await (await e.get("?lista=mix-fold5&orden=" + orden.id + "&version=" + l.version)).json();
  assert.equal(igual.sinCambios, true);
  assert.equal(igual.items, undefined);
  assert.equal((await e.post({ receptor: "mix-fold5", orden: orden.id, estado: "listo", id: "pieza-1" })).status, 400);
  assert.equal((await e.post({ receptor: "mix-fold5", orden: orden.id, estado: "listo", id: "pieza-1", titulo: "Contenido #Admira", local: true, fullscreen: true })).status, 200);
  e.reloj.t += 10000;
  assert.equal((await (await e.get()).json()).dispositivos["mix-fold5"].estado, "listo");
  e.reloj.t += 121000;
  e.players["galaxy-z-fold5"] = playing(e.reloj.t);
  const fin = await (await e.get()).json();
  assert.equal(fin.dispositivos["mix-fold5"].estado, "listo");
  assert.equal(fin.dispositivos["mix-fold8"].estado, "fallo");
  assert.equal((await (await e.get("?receptor=mix-fold8")).json()).orden, null);
  e.enviadas.length = 0;
  const retry = await (await e.post({ dispositivos: ["mix-fold8"] })).json();
  assert.ok(e.enviadas.every(x => x.screen !== "galaxy-z-fold5" && !x.screen.includes("macbookpro")));
  assert.equal(retry.dispositivos["mix-fold5"].orden, orden.id);
  assert.equal(retry.dispositivos["mix-fold8"].estado, "iniciando");
});

test("colores, traducción y detección de dispositivos", () => {
  assert.equal(COLORES_DESPERTAR.pendiente, "#ffffff");
  assert.equal(COLORES_DESPERTAR.iniciando, "#ff4d4d");
  assert.equal(COLORES_DESPERTAR.descargando, "#ff4d4d");
  assert.equal(COLORES_DESPERTAR.listo, "#00ff00");
  assert.equal(textoMix("boton", "es"), "Despertar Mix");
  assert.equal(textoMix("boton", "en"), "Wake Mix");
  const d = { "mix-mbp14": { estado: "listo" }, "mix-fold5": { estado: "fallo" }, "mix-fold8": { estado: "iniciando" } };
  assert.equal(resumenMix(d, "es"), "1 de 3 en emisión · 1 iniciándose · 1 sin confirmar");
  assert.equal(resumenMix(d, "en"), "1 of 3 playing · 1 starting · 1 unconfirmed");
  assert.equal(detectorMix({ ua: "Android 16", model: "SM-F946B", plegables: "samsung-fold" }), "mix-fold5");
  assert.equal(detectorMix({ ua: "Android 16", plegables: "samsung-fold" }), "mix-fold8");
  assert.equal(detectorMix({ ua: "Macintosh", pc: "mbp14" }), "mix-mbp14");
  assert.equal(detectorMix({ ua: "Macintosh", pc: "macstudio" }), null);
});
