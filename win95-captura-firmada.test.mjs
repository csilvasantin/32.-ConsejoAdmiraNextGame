// MEDIA PRIVADA fase 1 — el proxy de capturas de Win95 con URLs firmadas de yokup-rtc.
import test from "node:test";
import assert from "node:assert/strict";
import { srcCaptura, capturasDe, urlImagenSegura } from "./win95-arquitecto-lib.mjs";
import { onRequestGet as capturaGet, cabecerasOrigen } from "./functions/api/win95/captura.js";

const IMG = "https://api.yokup.com/media/fleet/abc123def456.png";
const FIRMADA = IMG + "?yk_exp=1796040000&yk_firma=AbCdEfGhIjKlMnOpQrStUvWxYz012345";
const LLAVE = "p".repeat(24);

test("la URL firmada (yk_exp/yk_firma) pasa el filtro y el proxy conserva la query", () => {
  assert.equal(urlImagenSegura(FIRMADA), FIRMADA);
  assert.equal(srcCaptura(FIRMADA), "/api/win95/captura?u=" + encodeURIComponent(FIRMADA));
  assert.equal(capturasDe({ evidencias: [{ imagen: FIRMADA }] })[0].url, FIRMADA);
  assert.equal(urlImagenSegura(IMG + "?sig=1"), null, "sig/token siguen fuera");
});

test("cabecerasOrigen: la llave solo va a api.yokup.com y solo si existe", () => {
  assert.equal(cabecerasOrigen(IMG, { ADMIRA_TELEGRAM_PANEL_KEY: LLAVE }).authorization, "Bearer " + LLAVE);
  assert.equal(cabecerasOrigen(IMG, {}).authorization, undefined);
  for (const u of ["https://www.admira.live/a.png", "https://yokup.com/a.png", "https://api.yokup.com.evil.example/a.png", "https://x.admiranext.com/a.png"]) {
    assert.equal(cabecerasOrigen(u, { ADMIRA_TELEGRAM_PANEL_KEY: LLAVE }).authorization, undefined, u);
  }
});

async function conSesion(u, env) {
  const { emitir, cookieDe } = await import("./functions/_puerta.js");
  const secreto = "x".repeat(48);
  const c = await emitir(secreto, "persona", "carlos@example.com");
  const cookie = cookieDe(c.valor, c.maxAge).split(";")[0];
  const pedidas = [];
  const r = await capturaGet({
    request: new Request("https://www.admira.live/api/win95/captura?u=" + encodeURIComponent(u), { headers: { cookie } }),
    env: { PUERTA_FIRMA: secreto, ...env },
    fetchImpl: async (url, init) => { pedidas.push({ url: String(url), init }); return new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { "content-type": "image/png" } }); },
  });
  return { r, pedidas };
}

test("proxy: con sesión pide la firmada tal cual, con la llave en servidor, y la llave no sale en la respuesta", async () => {
  const { r, pedidas } = await conSesion(FIRMADA, { ADMIRA_TELEGRAM_PANEL_KEY: LLAVE });
  assert.equal(r.status, 200);
  assert.equal(pedidas[0].url, FIRMADA);
  assert.equal(pedidas[0].init.headers.authorization, "Bearer " + LLAVE);
  for (const [, v] of r.headers) assert.ok(!v.includes(LLAVE));
});

test("proxy: sin sesión → 401 y no se pide nada (la llave no se usa)", async () => {
  let pedidas = 0;
  const r = await capturaGet({ request: new Request("https://www.admira.live/api/win95/captura?u=" + encodeURIComponent(FIRMADA)), env: { ADMIRA_TELEGRAM_PANEL_KEY: LLAVE }, fetchImpl: async () => { pedidas += 1; return new Response(""); } });
  assert.equal(r.status, 401);
  assert.equal(pedidas, 0);
});
