import test from "node:test";
import assert from "node:assert/strict";
import {
  fpNormalizarEventoRemoto,
  fpPantallaRemota,
  fpRectanguloRemoto,
  fpEstadoRemotoTexto,
} from "./win95-foldphones-remoto-lib.mjs";
import * as api from "./functions/api/win95/foldphones.js";
import * as puerta from "./functions/_puerta.js";

function crearStore() {
  const m = new Map();
  return {
    async get(k) { return m.has(k) ? { text: async () => m.get(k) } : null; },
    async put(k, v) { m.set(k, String(v)); },
    async delete(k) { m.delete(k); },
    async list({ prefix }) {
      const objects = [];
      for (const key of m.keys()) if (key.startsWith(prefix)) objects.push({ key, customMetadata: {} });
      return { objects, truncated: false };
    },
  };
}

const secret = "local-test-only-secret-for-foldphones-remoto-2027";
const env = { OJOS_R2: crearStore(), PUERTA_FIRMA: secret };
const fakeFetch = async () => Response.json({ ok: true, screens: [] });

test("fpNormalizarEventoRemoto valida y acota coordenadas y tipos", () => {
  assert.deepEqual(fpNormalizarEventoRemoto({ t: "tap", x: 1.5, y: -0.2 }), { t: "tap", x: 1, y: 0 });
  assert.deepEqual(fpNormalizarEventoRemoto({ t: "longpress", x: 0.42, y: 0.77 }), { t: "longpress", x: 0.42, y: 0.77 });
  assert.deepEqual(fpNormalizarEventoRemoto({ t: "action", btn: "start" }), { t: "action", btn: "start" });
  assert.equal(fpNormalizarEventoRemoto({ t: "action", btn: "shell" }), null);
  assert.equal(fpNormalizarEventoRemoto({ t: "eval", x: 0.5, y: 0.5 }), null);
  assert.deepEqual(fpNormalizarEventoRemoto({ t: "text", text: "Hola Win95" }), { t: "text", text: "Hola Win95" });
});

test("fpRectanguloRemoto mantiene proporción plegada y desplegada", () => {
  const plegado = fpRectanguloRemoto(440, 956, 400, 500);
  assert.ok(plegado.width < plegado.height);
  assert.ok(Math.abs(plegado.width / plegado.height - 440 / 956) < 0.03);
  const desplegado = fpRectanguloRemoto(900, 820, 400, 500);
  assert.ok(desplegado.width > desplegado.height);
  assert.ok(fpEstadoRemotoTexto({ modo: "webrtc", latenciaMs: 38, fps: 6.4, pantalla: fpPantallaRemota({ w: 500, h: 832 }), lang: "es" }).includes("WebRTC · 38 ms · 6.4 fps"));
});

test("API FoldPhones: ciclo completo de Remotar (señalización, respaldo HTTP, eventos y detener)", async () => {
  const token = (await puerta.emitir(secret, "persona", "test")).valor;
  const cookie = puerta.COOKIE + "=" + token;
  const post = (body) => api.onRequestPost({
    request: new Request("https://www.admira.live/api/win95/foldphones", {
      method: "POST",
      headers: { Origin: "https://www.admira.live", "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    }),
    env,
    fetchImpl: fakeFetch,
  });

  const sesionId = crypto.randomUUID();
  const cliCtrl = crypto.randomUUID();
  const cliDest = crypto.randomUUID();

  // 1. Controlador inicia sesión remota hacia samsung-fold
  const r1 = await (await post({ remoto: "iniciar", equipo: "samsung-fold", cliente: cliCtrl, sesionId, origen: "iPhone Duo", oferta: "v=0\r\no=ctrl" })).json();
  assert.equal(r1.ok, true);

  // 2. El móvil destino hace latido y descubre remotoActivo inmediatamente
  const rLat = await (await post({ navegador: "latido", equipo: "samsung-fold", cliente: cliDest, manual: false, pantalla: "500x832" })).json();
  assert.equal(rLat.ok, true);
  assert.equal(rLat.remotoActivo?.sesionId, sesionId);
  assert.equal(rLat.remotoActivo?.origen, "iPhone Duo");

  // 3. Controlador envía lote de eventos (toque + texto) por respaldo HTTP
  const rEv = await (await post({
    remoto: "estado", equipo: "samsung-fold", cliente: cliCtrl, sesionId, conFrame: true, ultimoSeq: 0,
    eventos: [{ t: "tap", x: 0.25, y: 0.5 }, { t: "text", text: "Hola Fold" }],
  })).json();
  assert.equal(rEv.ok, true);

  // 4. Destino sube respuesta SDP + JPEG válido y recibe los eventos
  const fakeJpeg = "data:image/jpeg;base64," + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]).toString("base64");
  const rDest = await (await post({
    remoto: "destino", equipo: "samsung-fold", cliente: cliDest, sesionId,
    respuesta: "v=0\r\no=dest", pantalla: { w: 500, h: 832, orientacion: "portrait", plegado: "plegado" },
    frame: fakeJpeg,
  })).json();
  assert.equal(rDest.ok, true);
  assert.equal(rDest.oferta, "v=0\r\no=ctrl");
  assert.equal(rDest.eventos.length, 2);
  assert.equal(rDest.eventos[0].t, "tap");
  assert.equal(rDest.eventos[1].text, "Hola Fold");

  // 5. Controlador recibe respuesta SDP + frame JPEG + medidas reales
  const rEst2 = await (await post({ remoto: "estado", equipo: "samsung-fold", cliente: cliCtrl, sesionId, conFrame: true, ultimoSeq: 0 })).json();
  assert.equal(rEst2.ok, true);
  assert.equal(rEst2.sesion.respuesta, "v=0\r\no=dest");
  assert.equal(rEst2.sesion.pantalla.w, 500);
  assert.equal(rEst2.frame, fakeJpeg);

  // 6. Destino pulsa «Detener» y el controlador lo recibe
  const rStop = await (await post({ remoto: "detener", equipo: "samsung-fold", cliente: cliDest, sesionId, por: "destino" })).json();
  assert.equal(rStop.ok, true);
  const rEst3 = await (await post({ remoto: "estado", equipo: "samsung-fold", cliente: cliCtrl, sesionId })).json();
  assert.equal(rEst3.detenido, true);
  assert.equal(rEst3.sesion.detenidoPor, "destino");
});
