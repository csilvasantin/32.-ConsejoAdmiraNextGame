// ICQGram → Stock de admira.studio (Carlos, 13-12-2026): librería, Pages Function y gancho en Win95.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extraerUrl, quiereImportar, cuerpoPedido, textoEstado, enlaceStock, estadoFinal } from "./win95-pedido-url-lib.mjs";
import { onRequestPost, onRequestGet, onRequestOptions } from "./functions/api/win95/pedido-url.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const YT = "https://youtu.be/dQw4w9WgXcQ";

test("lib: detecta la URL y nunca toma la identidad del cliente", () => {
  assert.equal(extraerUrl("mira " + YT + ")."), YT);
  assert.equal(quiereImportar("hola"), false);
  assert.equal(quiereImportar("mira " + YT), true);
  const c = cuerpoPedido({ texto: "para el reel " + YT, msgId: "win95-live-abc", identidad: { email: "laura@admira.com", completo: "Laura Pérez", corto: "Laura" } });
  assert.deepEqual(c, { origen: "icqgram", msgId: "win95-live-abc", url: YT, texto: "para el reel " + YT, pedidoPor: { email: "laura@admira.com", nombre: "Laura Pérez" } });
});

test("lib: textos de estado y enlace a Stock de admira.studio (sin nombrar otras marcas)", () => {
  assert.match(textoEstado({ estado: "en-cola" }), /cola/);
  assert.match(textoEstado({ estado: "publicado", num: 2390, titulo: "Demo" }), /#2390 · Demo.*admira\.tv/);
  assert.match(textoEstado({ estado: "ya-en-stock", num: 7 }), /Ya estaba/);
  assert.match(textoEstado({ estado: "fallido", detalle: "private video" }), /private video/);
  assert.equal(enlaceStock({ estado: "publicado", id: "123-ab" }), "https://admira.studio/stock.html?highlight=123-ab");
  assert.equal(enlaceStock({ estado: "en-cola", id: "link-1" }), null);
  assert.equal(estadoFinal("descargando"), false);
  for (const e of ["en-cola", "descargando", "publicado", "ya-en-stock", "fallido"]) assert.doesNotMatch(textoEstado({ estado: e }), /pixeria/i);
});

class KV { m = new Map(); async get(k) { return this.m.has(k) ? this.m.get(k) : null; } async put(k, v) { this.m.set(k, String(v)); } }
const TOKEN = "token-caja-prueba";
const env = (over = {}) => ({ CHAT_HILO_TOKEN: TOKEN, PEDIDO_URL_KEY: "secreto-worker", PEDIDO_URL_WORKER: "https://worker.example", CHAT_KV: new KV(), ...over });
const req = (body, { auth = TOKEN, method = "POST", url = "https://www.admira.live/api/win95/pedido-url" } = {}) =>
  new Request(url, { method, headers: { "content-type": "application/json", ...(auth ? { Authorization: "Bearer " + auth } : {}) }, ...(method === "POST" ? { body: JSON.stringify(body) } : {}) });
function workerFalso(respuesta = { ok: true, estado: "en-cola", id: "link-1797160000000-abc123" }, status = 202) {
  const llamadas = [];
  const f = async (u, init = {}) => { llamadas.push({ u: String(u), init }); return Response.json(respuesta, { status }); };
  return { f, llamadas };
}

test("POST sin sesión → 401 y sin secret → 503 (no llama al worker)", async () => {
  const w = workerFalso();
  assert.equal((await onRequestPost({ request: req({ texto: YT, msg_id: "live-abc" }, { auth: null }), env: env(), fetchImpl: w.f })).status, 401);
  assert.equal((await onRequestPost({ request: req({ texto: YT, msg_id: "live-abc" }), env: env({ PEDIDO_URL_KEY: "" }), fetchImpl: w.f })).status, 503);
  assert.equal(w.llamadas.length, 0);
});

test("POST con URL: firma con el secret en el servidor, identidad de la sesión y msgId con prefijo", async () => {
  const w = workerFalso();
  const r = await onRequestPost({ request: req({ texto: "para el reel " + YT, msg_id: "live-abc", pedidoPor: { nombre: "Suplantador" } }), env: env(), fetchImpl: w.f });
  assert.equal(r.status, 202);
  const d = await r.json();
  assert.equal(d.estado, "en-cola"); assert.match(d.texto, /cola/);
  assert.equal(w.llamadas.length, 1);
  assert.equal(w.llamadas[0].u, "https://worker.example/stock/pedido");
  assert.equal(w.llamadas[0].init.headers["X-Admira-Pedido"], "secreto-worker");
  const enviado = JSON.parse(w.llamadas[0].init.body);
  assert.equal(enviado.msgId, "win95-live-abc"); assert.equal(enviado.url, YT);
  assert.equal(enviado.pedidoPor.nombre, "Carlos Silva", "la caja firma como Carlos; nunca el nombre que manda el cliente");
  assert.ok(!JSON.stringify(d).includes("secreto-worker"), "el secret no vuelve al navegador");
});

test("POST sin URL → 400; tope por persona → 429", async () => {
  const w = workerFalso();
  assert.equal((await onRequestPost({ request: req({ texto: "hola", msg_id: "live-abc" }), env: env(), fetchImpl: w.f })).status, 400);
  const e = env({ PEDIDO_URL_MAX_HORA: "2" });
  for (let i = 0; i < 2; i++) assert.equal((await onRequestPost({ request: req({ texto: YT, msg_id: "live-x" + i }), env: e, fetchImpl: w.f })).status, 202);
  assert.equal((await onRequestPost({ request: req({ texto: YT, msg_id: "live-x9" }), env: e, fetchImpl: w.f })).status, 429);
});

test("worker con secret distinto (401) se traduce en 503 «no activado», no en un 401 que cierre la sesión", async () => {
  const w = workerFalso({ ok: false, error: "unauthorized" }, 401);
  assert.equal((await onRequestPost({ request: req({ texto: YT, msg_id: "live-abc" }), env: env(), fetchImpl: w.f })).status, 503);
});

test("GET estado: publicado con enlace a Stock", async () => {
  const w = workerFalso({ ok: true, estado: "publicado", id: "link-1797160000000-abc123", assetId: "1797162992674-970dt0", num: 2390, titulo: "Demo" }, 200);
  const r = await onRequestGet({ request: req(null, { method: "GET", url: "https://www.admira.live/api/win95/pedido-url?id=link-1797160000000-abc123" }), env: env(), fetchImpl: w.f });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.stock, "https://admira.studio/stock.html?highlight=1797162992674-970dt0");
  assert.match(d.texto, /#2390/);
  assert.equal(w.llamadas[0].u, "https://worker.example/stock/pedido?id=link-1797160000000-abc123");
  assert.equal((await onRequestGet({ request: req(null, { method: "GET", url: "https://www.admira.live/api/win95/pedido-url?id=../x" }), env: env(), fetchImpl: w.f })).status, 400);
});

test("OPTIONS responde 204 sin cuerpo", async () => {
  assert.equal(onRequestOptions({ request: new Request("https://www.admira.live/api/win95/pedido-url", { method: "OPTIONS" }) }).status, 204);
});

test("Win95: «Importador Stock» es un contacto propio; solo él pide la descarga y los consejeros ya no", () => {
  assert.match(html, /pedidoUrl:\{ enabled:true, url:'\/api\/win95\/pedido-url', sondeoSeg:10, maxMin:30, minGapSeconds:5 \}/);
  assert.match(html, /var STOCK_ID='c-stock'/);
  assert.match(html, /<span>Importador Stock<\/span>/);
  assert.match(html, /function sendReal\(text\)\{\n  if\(ICQ\.who===STOCK_ID\)\{ sendStock\(text\); return; \}/);
  assert.match(html, /function openChat\(id\)\{\n  if\(id===STOCK_ID&&stockOn\(\)\)\{ openStockChat\(\); return; \}/);
  // sendReal (consejeros) ya no llama a icqPedido ni queda lógica #noimportar
  const sendReal = html.slice(html.indexOf("function sendReal(text){"), html.indexOf("function sendReal(text){") + 3500);
  assert.doesNotMatch(sendReal, /icqPedido|pedido-url|sendStock\(text\);\n/);
  assert.doesNotMatch(html, /icqPedido|PEDIDO_NO_RE|#no-\?importar/);
  assert.match(html, /\.who\.sys\{color:#008000\}/);
  const bloque = html.slice(html.indexOf("Importador Stock (Carlos"), html.indexOf("function sendReal("));
  assert.doesNotMatch(bloque, /X-Admira-Pedido|PEDIDO_URL_KEY|pixeria/i, "el navegador no lleva secretos ni otras marcas");
  assert.match(bloque, /en cola|Pidiendo la descarga/);
});
