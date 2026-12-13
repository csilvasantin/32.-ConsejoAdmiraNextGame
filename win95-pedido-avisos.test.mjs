
// Mejoras 13-12-2026 14:31: avisos legibles en el hilo de «Importador Stock».
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { avisoError, textoEstado } from "./win95-pedido-url-lib.mjs";
import { onRequestPost, onRequestGet } from "./functions/api/win95/pedido-url.js";

const TOKEN = "token-caja-prueba";
const env = () => ({ CHAT_HILO_TOKEN: TOKEN, PEDIDO_URL_KEY: "secreto-worker", PEDIDO_URL_WORKER: "https://worker.example" });
const post = (texto) => new Request("https://www.admira.live/api/win95/pedido-url", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + TOKEN }, body: JSON.stringify({ texto, msg_id: "live-aviso-1" }) });

test("avisoError: web no admitida no llega aquí, pero URL privada, cupo e importador caído sí, en español", () => {
  assert.match(avisoError(400, "url-no-publica"), /no es una web pública/);
  assert.match(avisoError(429, "demasiados-pedidos"), /cupo de pedidos por hora/);
  assert.match(avisoError(429, "máximo 10 pedidos por hora"), /cupo/);
  assert.match(avisoError(502, "el importador de Stock no responde"), /no responde ahora mismo/);
  assert.match(avisoError(503, "pedidos a Stock aún no activados"), /no están activados/);
});

test("textoEstado usa el mensaje legible del worker cuando el pedido falló", () => {
  assert.equal(textoEstado({ estado: "fallido", motivo: "host-no-admitido", mensaje: "Esa web no está admitida. Prueba con YouTube, Vimeo, X, TikTok, Instagram, LinkedIn, Suno o Telegram.", detalle: "400 Host not allowed" }), "⚠️ Esa web no está admitida. Prueba con YouTube, Vimeo, X, TikTok, Instagram, LinkedIn, Suno o Telegram.");
  assert.match(textoEstado({ estado: "fallido", detalle: "x" }), /La descarga falló/);
});

test("endpoint: URL privada responde con aviso legible", async () => {
  const r = await onRequestPost({ request: post("http://10.0.0.1/v.mp4"), env: env(), fetchImpl: async () => Response.json({ ok: false, error: "url-no-publica" }, { status: 400 }) });
  const d = await r.json();
  assert.equal(r.status, 400);
  assert.match(d.texto, /no es una web pública/);
});

test("endpoint: cupo del worker (429) y estado fallido con mensaje", async () => {
  const r = await onRequestPost({ request: post("https://youtu.be/dQw4w9WgXcQ"), env: env(), fetchImpl: async () => Response.json({ ok: false, error: "demasiados-pedidos" }, { status: 429 }) });
  assert.equal(r.status, 429);
  assert.match((await r.json()).texto, /cupo/);
  const g = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/pedido-url?id=link-1797167053253-ogn8fj", { headers: { Authorization: "Bearer " + TOKEN } }), env: env(), fetchImpl: async () => Response.json({ ok: true, estado: "fallido", id: "link-1797167053253-ogn8fj", motivo: "host-no-admitido", mensaje: "Esa web no está admitida. Prueba con YouTube.", detalle: "Host not allowed" }) });
  const d = await g.json();
  assert.equal(d.motivo, "host-no-admitido");
  assert.match(d.texto, /Esa web no está admitida/);
});

test("Win95: el POST fallido enseña el aviso legible del servidor", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /textContent=d\.texto\|\|\('⚠️ No se pudo pedir a Stock'/);
});
