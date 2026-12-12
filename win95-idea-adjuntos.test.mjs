import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { elaborarPlan, normalizarEstado, KV_KEY } from "./win95-idea-tag-lib.mjs";
import { IA_ACTIVA, NOTA_IA, generarConIA, buscarReferencias, armarAdjuntos, completarAdjuntos, laminaSvg, nombreLamina, tarjetas, tieneAdjuntos, textoEncargoAdjuntos, lineasLamina, NUM_LAMINAS, MAX_REFERENCIAS } from "./win95-idea-adjuntos-lib.mjs";
import { onRequestGet, onRequestPost, _olvidarMemoria } from "./functions/api/win95/ideas-tag.js";
import { STOCK_INDEX } from "./functions/api/win95/entrenar.js";
import { KV_KEY as IDEAS_KEY } from "./win95-ideas-lib.mjs";
import { adjuntosHtml, filaHtml, detalleHtml, crearIdeasTag, URL_LAMINA } from "./win95-idea-tag-ui.mjs";
import { clipPlan } from "./win95-ideas-ui.mjs";
import { emitir, COOKIE } from "./functions/_puerta.js";

const dir = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(dir, "windows95/index.html"), "utf8");
const FIRMA = "z".repeat(48);
const kvMem = () => { const m = new Map(); return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, m }; };
const cookie = async () => COOKIE + "=" + (await emitir(FIRMA, "persona", "carlos")).valor;

const RILEY = { id: "1797103739981-u4t2gi", type: "video", title: "Creator Riley… | Innovation Network", comment: "Creator Riley… | Innovation Network\n#analisisSentimiento #ideaSteve",
  tags: ["analisissentimiento", "ideasteve", "good", "idea"], createdAt: "2026-12-12T19:28:59.981Z", url: "https://stock.admira.store/stock/1797103739981-u4t2gi/asset.mp4" };
const RESUMEN = "A face on screen, a 3D mesh tracking every muscle. MediaPipe landmarks feed sentiment analysis of facial expressions and emotions.";
const REL = [
  { id: "1796000000001-aaaaaa", type: "video", title: "MediaPipe face mesh tracking landmarks demo", comment: "facial expressions sentiment", tags: ["mediapipe", "facemesh", "sentimiento"], url: "https://stock.admira.store/stock/1796000000001-aaaaaa/asset.mp4", thumbUrl: "https://stock.admira.store/stock/1796000000001-aaaaaa/thumb.jpg" },
  { id: "1796000000002-bbbbbb", type: "image", title: "Sentiment analysis of emotions in facial expressions", comment: "", tags: ["sentimiento", "emociones"], url: "https://stock.admira.store/stock/1796000000002-bbbbbb/asset.png" },
  { id: "1796000000003-cccccc", type: "video", title: "Receta de tortilla con cebolla", comment: "cocina", tags: ["cocina"], url: "https://stock.admira.store/stock/1796000000003-cccccc/asset.mp4" },
];
const INDICE = [RILEY, ...REL];
const plan = () => { const p = elaborarPlan(RILEY, { ahora: 1000, resumen: RESUMEN }); p.adjuntos = armarAdjuntos(p, RILEY, INDICE, { ahora: 2000 }); return p; };

function fetchFalso(items) {
  return async (url) => {
    const u = String(url);
    if (u === STOCK_INDEX) return new Response(JSON.stringify({ items, total: items.length }), { status: 200, headers: { "content-type": "application/json" } });
    return new Response("{}", { status: 404 });
  };
}

test("adjuntos: 3 láminas hechas por el consejero y referencias del Stock que no incluyen la propia idea ni piezas sin relación", () => {
  const p = plan(), a = p.adjuntos;
  assert.equal(a.creo.length, NUM_LAMINAS);
  assert.ok(a.miro.length <= MAX_REFERENCIAS);
  assert.ok(!a.miro.some((m) => m.id === RILEY.id), "no se cita a sí misma");
  assert.ok(!a.miro.some((m) => /tortilla/.test(m.titulo)), "no rellena con piezas sin relación");
  assert.equal(a.ia.activa, false);
  assert.equal(a.consejero.persona, "Steve Jobs");
  assert.equal(tarjetas(p).length, 3);
  assert.ok(tieneAdjuntos(p));
  assert.equal(tieneAdjuntos({ ...p, estado: "pendiente" }), false);
  assert.deepEqual(buscarReferencias(RILEY, []), []);
});

test("láminas: SVG determinista, firmado, con el texto escapado y sin scripts", () => {
  const p = plan();
  p.titulo = '<script>alert(1)<\/script> & "x"';
  for (let n = 1; n <= 3; n++) {
    const s = laminaSvg(p, n);
    assert.equal(s, laminaSvg(p, n), "determinista");
    assert.ok(s.startsWith("<svg") || s.includes("<svg"));
    assert.ok(!/<script/i.test(s), "sin scripts");
    assert.ok(s.includes("Steve Jobs"), "firmada por el consejero");
    assert.match(nombreLamina(p, n), /^idea-.*\.svg$/);
    assert.ok(lineasLamina(p, n).length <= 13);
  }
  assert.notEqual(laminaSvg(p, 1), laminaSvg(p, 2));
});

test("IA de pago: apagada, sin llamada y con la nota de que necesita el sí de Carlos", () => {
  assert.equal(IA_ACTIVA, false);
  assert.match(NOTA_IA, /Carlos/);
  assert.deepEqual({ ok: generarConIA().ok, motivo: generarConIA().motivo }, { ok: false, motivo: "desactivado" });
});

test("planes ya hechos sin adjuntos: se completan una vez y los que tienen adjuntos no se tocan", () => {
  const sin = elaborarPlan(RILEY, { ahora: 1000, resumen: RESUMEN });
  const estado = { v: 1, base: [], baseHecha: true, planes: { [RILEY.id]: sin }, actualizado: 1 };
  const cambiados = completarAdjuntos(estado, INDICE, { ahora: 5 });
  assert.equal(cambiados.length, 1);
  assert.ok(tieneAdjuntos(estado.planes[RILEY.id]));
  assert.equal(completarAdjuntos(estado, INDICE, { ahora: 6 }).length, 0, "no repite");
  assert.equal(completarAdjuntos({ ...estado, planes: { x: { ...sin, stockId: "x", estado: "error" } } }, INDICE).length, 0, "plan fallido: no se toca");
});

test("encargo con adjuntos: cabe en 1500 caracteres y cita lo que miró y lo que creó", () => {
  const t = textoEncargoAdjuntos(plan());
  assert.ok(t.length <= 1500);
  assert.match(t, /Lo que ha mirado/);
  assert.match(t, /Riley/);
  assert.ok(textoEncargoAdjuntos({ ...plan(), resumen: "x".repeat(5000) }).length <= 1500);
});

test("endpoint: lámina solo con sesión, 3 válidas, 400 y 404; «encargado» guarda el número; el escaneo completa los planes viejos", async () => {
  _olvidarMemoria();
  const KV = kvMem(), env = { PUERTA_FIRMA: FIRMA, CHAT_KV: KV };
  const f = fetchFalso(INDICE);
  const sinAdj = elaborarPlan(RILEY, { ahora: 1, resumen: RESUMEN });
  KV.m.set(KV_KEY, JSON.stringify({ v: 1, base: [], baseHecha: true, planes: { [RILEY.id]: sinAdj }, actualizado: 1 }));
  let r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/ideas-tag?escanear=1"), env, fetchImpl: f });
  assert.equal((await r.json()).ok, true);
  const st = normalizarEstado(KV.m.get(KV_KEY));
  assert.ok(tieneAdjuntos(st.planes[RILEY.id]), "se completó el plan viejo");
  const url = (n, x = "") => "https://www.admira.live/api/win95/ideas-tag?adjunto=" + RILEY.id + "&n=" + n + x;
  r = await onRequestGet({ request: new Request(url(1)), env, fetchImpl: f });
  assert.equal(r.status, 401, "sin sesión");
  const c = await cookie();
  for (const n of [1, 2, 3]) {
    r = await onRequestGet({ request: new Request(url(n), { headers: { Cookie: c } }), env, fetchImpl: f });
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /image\/svg\+xml/);
    assert.match(r.headers.get("content-security-policy"), /default-src 'none'/);
    assert.ok((await r.text()).includes("<svg"));
  }
  r = await onRequestGet({ request: new Request(url(2, "&descargar=1"), { headers: { Cookie: c } }), env, fetchImpl: f });
  assert.match(r.headers.get("content-disposition"), /attachment/);
  r = await onRequestGet({ request: new Request(url(4), { headers: { Cookie: c } }), env, fetchImpl: f });
  assert.equal(r.status, 400);
  r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/ideas-tag?adjunto=nada&n=1", { headers: { Cookie: c } }), env, fetchImpl: f });
  assert.ok([400, 404].includes(r.status));
  r = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/ideas-tag", { method: "POST", headers: { Cookie: c, Origin: "https://www.admira.live", "content-type": "application/json" }, body: JSON.stringify({ op: "encargado", stockId: RILEY.id, encargo: 777, a: "Trinity · MacStudio" }) }), env, fetchImpl: f });
  assert.equal((await r.json()).ok, true);
  assert.equal(normalizarEstado(KV.m.get(KV_KEY)).planes[RILEY.id].encargos[0].encargo, 777);
});

test("Nuevas Ideas: el escaneo añade los enlaces de lo que miró a la copia del plan", async () => {
  _olvidarMemoria();
  const KV = kvMem(), env = { PUERTA_FIRMA: FIRMA, CHAT_KV: KV };
  const r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/ideas-tag?escanear=1"), env, fetchImpl: fetchFalso(INDICE) });
  assert.equal((await r.json()).ok, true);
  const ideas = JSON.parse(KV.m.get(IDEAS_KEY)).ideas;
  assert.equal(ideas.length, 1);
  assert.match(ideas[0].texto, /Pieza del Stock: 1797103739981-u4t2gi/);
});

test("pantalla: 📎 en la fila, 3 tarjetas con vista previa y botón de encargo sin envío automático", async () => {
  const p = plan();
  assert.ok(filaHtml(p, false).includes("📎"));
  assert.ok(detalleHtml(p).includes("Ver los 3 ficheros adjuntos"));
  assert.ok(!filaHtml({ ...p, adjuntos: undefined }, false).includes("📎"));
  const h = adjuntosHtml(p);
  assert.equal((h.match(/class="it-card"/g) || []).length, 3);
  assert.equal((h.match(/class="it-lam"/g) || []).length, 3);
  for (const n of [1, 2, 3]) assert.ok(h.includes(URL_LAMINA(RILEY.id, n).replace(/&/g, "&amp;")) || h.includes(URL_LAMINA(RILEY.id, n)));
  assert.ok(h.includes("Encargar a los DeepAgents"));
  assert.ok(h.includes("Lo que miró") && h.includes("Lo que creó"));
  assert.ok(h.includes("Guardar") && h.includes("Abrir"));
  assert.ok(!h.includes("<script"));
  assert.ok(html.includes("abrirAdjuntosIdea") && html.includes("20261213-ideas-adjuntos"));
  assert.ok(clipPlan({ texto: "x\nPieza del Stock: " + RILEY.id }).includes('data-ideas="adjuntos"'));
  assert.equal(clipPlan({ texto: "una idea a mano" }), "");
});

test("encargar: el único envío está en la función encargar(), que solo se llama al pulsar el botón (sin envío automático)", () => {
  const ui = readFileSync(join(dir, "win95-idea-tag-ui.mjs"), "utf8");
  assert.equal((ui.match(/\/api\/win95\/arquitecto/g) || []).length, 1, "un solo punto de envío");
  const ini = ui.indexOf("async function encargar()"), fin = ui.indexOf("function onClick(e)");
  assert.ok(ini > 0 && fin > ini);
  assert.ok(ui.slice(ini, fin).includes("/api/win95/arquitecto"), "el envío está dentro de encargar()");
  assert.ok(ui.includes("if (!p || !tieneAdjuntos(p) || st.enviando) return;"), "bloquea el doble clic");
  const llamadas = ui.match(/\bencargar\(\)/g) || [];
  assert.equal(llamadas.length, 2, "solo se llama desde el botón (más su definición)");
  assert.ok(ui.includes('act === "encargar"'));
  assert.ok(!/setInterval\([^)]*encargar/.test(ui) && !/abrirAdjuntos[^}]*encargar\(/.test(ui));
});
