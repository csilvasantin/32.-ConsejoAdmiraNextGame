import test from "node:test";
import assert from "node:assert/strict";
import { entorno } from "./fold-nube.fixture.mjs";

const cookie = r => (r.headers.get("set-cookie") || "").split(";")[0];

test("canal privado, credencial por Fold, caché local y confirmación", async () => {
  const e = await entorno();
  for (const p of ["/fold-mix/", "/fold-mix/configurar", "/fold-mix/api/ordenes", "/fold-mix/admira-mix.apk", "/fold-mix/sw.js"])
    assert.equal((await e.call(p, { cookie: "" })).status, 401, p);
  assert.equal((await e.call("/fold-mix/api/vincular", { cookie: "", body: { equipo: "mix-fold5" } })).status, 401);
  assert.equal((await e.call("/fold-mix/api/vincular", { body: { equipo: "mix-fold5" }, origin: "https://otro.example" })).status, 403);

  const alta = await e.call("/fold-mix/api/vincular", { body: { equipo: "mix-fold5" } });
  assert.equal(alta.status, 200);
  assert.match(alta.headers.get("set-cookie"), /HttpOnly; Secure/);
  const c5 = cookie(alta);
  assert.equal(JSON.stringify(await alta.json()).includes(c5.split("=")[1]), false);
  assert.equal((await e.call("/fold-mix/api/ordenes?equipo=mix-fold8", { cookie: c5 })).status, 403);
  assert.equal((await e.call("/fold-mix/api/orden", { cookie: c5, body: { equipo: "mix-fold5", accion: "wake" } })).status, 401);
  assert.equal((await e.call("/windows95/index.html", { cookie: c5 })).status, 401);
  assert.equal((await e.call("/fold-mix/", { cookie: c5 })).status, 200);

  const yo = await (await e.call("/fold-mix/api/yo", { cookie: c5 })).json();
  assert.equal(yo.dispositivo, "mix-fold5");
  assert.equal((await e.call("/fold-mix/api/push", { cookie: c5, body: { endpoint: "https://example.com/push" } })).status, 400);
  assert.equal((await e.call("/fold-mix/api/push", { cookie: c5, body: { endpoint: "https://fcm.googleapis.com/fcm/send/prueba" } })).status, 200);

  const w = await e.call("/api/win95/xpaceos-despertar-mix", { body: { dispositivos: ["mix-fold5"] } });
  assert.equal(w.status, 202);
  assert.equal(e.enviadas.length, 0);
  assert.equal(e.usb.length, 0);
  assert.equal(e.pushes.length, 1);
  assert.match(e.pushes[0].init.headers.Authorization, /^vapid t=.+, k=/);

  const os = await (await e.call("/fold-mix/api/ordenes", { cookie: c5 })).json();
  assert.equal(os.ordenes[0].accion, "wake");
  const l = await (await e.call("/fold-mix/api/lista", { cookie: c5 })).json();
  assert.equal(l.items.length, 2);
  const sin = await (await e.call("/fold-mix/api/lista?version=" + l.version, { cookie: c5 })).json();
  assert.equal(sin.sinCambios, true);
  const media = await e.call(l.items[0].url, { cookie: c5 });
  assert.equal(media.status, 200);
  assert.equal((await media.arrayBuffer()).byteLength > 0, true);

  const ack = { orden: os.ordenes[0].id, estado: "reproduciendo", id: "pieza-1", titulo: "Contenido #Admira 1", local: true, fullscreen: true, silenciado: true };
  assert.equal((await e.call("/fold-mix/api/acuse", { cookie: c5, body: { ...ack, local: false } })).status, 400);
  assert.equal((await e.call("/fold-mix/api/acuse", { cookie: c5, body: ack })).status, 200);
  const estado = await (await e.call("/api/win95/xpaceos-despertar-mix")).json();
  assert.equal(estado.dispositivos["mix-fold5"].estado, "listo");
  assert.equal(estado.dispositivos["mix-fold5"].confirmacion, "reproduciendo");

  for (const b of [{ accion: "next" }, { accion: "mute", silenciado: false }, { accion: "play", pieza: "pieza-2" }])
    assert.equal((await e.call("/fold-mix/api/orden", { body: { equipo: "mix-fold5", ...b } })).status, 200);
  const nuevas = await (await e.call("/fold-mix/api/ordenes", { cookie: c5 })).json();
  assert.deepEqual(nuevas.ordenes.map(o => o.accion), ["wake", "next", "mute", "play"]);

  const publico = JSON.stringify(await (await e.call("/fold-mix/api/estado")).json());
  assert.equal(publico.includes(c5.split(".")[1]), false);
  assert.equal(publico.includes("fcm.googleapis.com"), false);
  assert.equal(publico.includes("privada"), false);

  e.reloj.delta = 21000;
  await e.call("/api/win95/xpaceos-despertar-mix");
  assert.equal(e.usb.length, 0);

  await e.call("/fold-mix/api/revocar", { body: { equipo: "mix-fold5" } });
  assert.equal((await e.call("/fold-mix/api/ordenes", { cookie: c5 })).status, 401);
});

test("Android canjea un código una sola vez; USB solo como respaldo", async () => {
  const e = await entorno();
  const par = await (await e.call("/fold-mix/api/par", { body: { equipo: "mix-fold8" } })).json();
  const codigo = new URLSearchParams(par.enlace.split("?")[1].split("#")[0]).get("codigo");
  const c = await e.call("/api/fold-nube-canje", { cookie: "", origin: "", body: { codigo } });
  assert.equal(c.status, 200);
  const { token } = await c.json();
  assert.equal((await e.call("/api/fold-nube-canje", { cookie: "", origin: "", body: { codigo } })).status, 401);
  assert.equal((await e.call("/fold-mix/api/ordenes?equipo=mix-fold5", { token })).status, 403);

  await e.call("/api/win95/xpaceos-despertar-mix", { body: { dispositivos: ["mix-fold8"] } });
  assert.equal(e.usb.length, 0);
  assert.equal(e.enviadas.length, 0);
  const d = await (await e.call("/fold-mix/api/ordenes", { token })).json();
  assert.equal(d.ordenes[0].accion, "wake");
  e.reloj.delta = 21000;
  await e.call("/api/win95/xpaceos-despertar-mix");
  assert.equal(e.usb.length, 1);
  assert.ok(e.enviadas.every(x => x.screen !== "macbookpronegro14-vigilante"));
  const n = e.enviadas.length;
  await e.call("/api/win95/xpaceos-despertar-mix");
  assert.equal(e.usb.length, 1);
  assert.equal(e.enviadas.length, n);
});
