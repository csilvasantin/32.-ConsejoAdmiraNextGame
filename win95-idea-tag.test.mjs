import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { leerEtiqueta, disparo, repartir, detectar, elaborarPlan, planATexto, tituloIdea, resumenDeHtml, enlaceLegible, normalizarEstado, KV_KEY, CARPETA_IDEAS, DESDE } from "./win95-idea-tag-lib.mjs";
import { onRequestGet, onRequestPost, _olvidarMemoria } from "./functions/api/win95/ideas-tag.js";
import { onRequestGet as importarGet } from "./functions/api/win95/importar.js";
import { STOCK_INDEX } from "./functions/api/win95/entrenar.js";
import { KV_KEY as IDEAS_KEY } from "./win95-ideas-lib.mjs";
import { detalleHtml, filaHtml } from "./win95-idea-tag-ui.mjs";
import { emitir, COOKIE } from "./functions/_puerta.js";

const dir = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(dir, "windows95/index.html"), "utf8");
const FIRMA = "z".repeat(48);
const kvMem = () => { const m = new Map(); return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, m }; };
const cookie = async () => COOKIE + "=" + (await emitir(FIRMA, "persona", "carlos")).valor;

const CARLOS = { id: "1797103739981-u4t2gi", type: "video", prompt: "https://lnkd.in/p/egCsMMm9", title: "Creator Riley… | Innovation Network",
  comment: "Creator Riley… | Innovation Network\n#analisisSentimiento #ideaSteve", tags: ["analisissentimiento", "ideasteve", "good", "idea", "prioridad2"],
  createdAt: "2026-12-12T19:28:59.981Z", url: "https://stock.admira.store/stock/1797103739981-u4t2gi/asset.mp4" };
const VIEJA = { id: "1797000000000-viejaa", title: "Algo de noviembre", tags: ["good", "idea", "prioridad2"], createdAt: "2026-11-30T10:00:00.000Z" };
const SIN = { id: "1797000000001-sinidea", title: "Sin idea", tags: ["good", "prioridad2"], createdAt: "2026-12-12T19:40:00.000Z" };
const RESUMEN_HTML = '<meta property="og:description" content="A face on screen, a 3D mesh tracking every muscle. He asked an AI coding agent; it connected Google&#39;s free face-tracking tool MediaPipe and designed the chart. Follow Innovation Network for insights.">';

function fetchFalso(items, llamadas = []) {
  return async (url) => {
    const u = String(url); llamadas.push(u);
    if (u === STOCK_INDEX) return new Response(JSON.stringify({ items, total: items.length }), { status: 200, headers: { "content-type": "application/json" } });
    if (u.startsWith("https://lnkd.in/")) return new Response(RESUMEN_HTML, { status: 200, headers: { "content-type": "text/html" } });
    return new Response("{}", { status: 404 });
  };
}

test("etiquetas: #idea y #idea+consejero disparan; #ideas y #ideal no", () => {
  assert.deepEqual(leerEtiqueta("idea"), { idea: true, consejero: null });
  assert.deepEqual(leerEtiqueta("#ideaSteve"), { idea: true, consejero: "jobs" });
  assert.deepEqual(leerEtiqueta("idea-woz"), { idea: true, consejero: "wozniak" });
  assert.deepEqual(leerEtiqueta("ideaDisney"), { idea: true, consejero: "disney" });
  assert.equal(leerEtiqueta("ideas"), null);
  assert.equal(leerEtiqueta("ideal"), null);
  assert.deepEqual(disparo(CARLOS.tags), { idea: true, consejero: "jobs" });
  assert.equal(disparo(SIN.tags).idea, false);
});

test("reparto: la etiqueta manda; si no está claro, Steve Jobs; Jobs siempre integra", () => {
  const forz = repartir(CARLOS, "", "jobs");
  assert.equal(forz.dueno, "jobs");
  const nada = repartir({ title: "Una cosa bonita", tags: ["idea"] });
  assert.equal(nada.dueno, "jobs");
  assert.match(nada.motivo, /no está claro/);
  const tec = repartir({ title: "Script con MediaPipe y un agente de IA que automatiza el tracking", tags: ["idea"] });
  assert.equal(tec.dueno, "wozniak");
  assert.ok(tec.opinan.includes("jobs"), "Jobs integra");
  assert.ok(tec.opinan.length <= 3);
  const parque = repartir({ title: "Atracción inmersiva para el parque PortAventura con magia", tags: ["idea"] });
  assert.equal(parque.dueno, "disney");
});

test("plan: Dream · Plan · Do · Review, responsable, primer paso y riesgos, en palabras llanas", () => {
  const p = elaborarPlan(CARLOS, { resumen: resumenDeHtml(RESUMEN_HTML), ahora: 5 });
  assert.equal(p.estado, "listo");
  assert.equal(p.dueno.persona, "Steve Jobs");
  assert.equal(p.integra, "Steve Jobs");
  assert.ok(p.dream && p.plan.length && p.hacer.primerPaso && p.review.length);
  assert.ok(p.aportes.some((a) => a.persona === "Steve Wozniak"), "Woz opina por la parte técnica");
  assert.ok(p.riesgos.some((r) => /Privacidad/.test(r)), "medir caras: riesgo de privacidad");
  assert.equal(p.titulo, "Análisis sentimiento — Creator Riley");
  assert.equal(p.motor, "reglas (sin coste)");
  const t = planATexto(p);
  for (const s of ["DREAM", "PLAN", "DO · Primer paso", "REVIEW", "Riesgos"]) assert.ok(t.includes(s), s);
  assert.ok(!/P0|MCP|FLT/.test(t), "sin jerga");
  assert.deepEqual(elaborarPlan(CARLOS, { resumen: "x", ahora: 5 }).dueno, elaborarPlan(CARLOS, { resumen: "x", ahora: 5 }).dueno, "determinista");
});

test("títulos legibles cuando el título del Stock solo trae hashtags", () => {
  assert.equal(tituloIdea({ title: "#ai #aisafety #agenticai | Alvin Ali | 13 comments", comment: "| Alvin Ali | 13 comments" }), "Idea sobre ai, aisafety, agenticai (de Alvin Ali)");
});

test("detectar: las etiquetadas antes del arranque quedan como base; las nuevas disparan una sola vez", () => {
  const r = detectar(null, [CARLOS, VIEJA, SIN]);
  assert.deepEqual(r.estado.base, [VIEJA.id]);
  assert.deepEqual(r.nuevas.map((i) => i.id), [CARLOS.id]);
  r.estado.planes[CARLOS.id] = elaborarPlan(CARLOS, { ahora: 1 });
  const r2 = detectar(r.estado, [CARLOS, VIEJA, SIN]);
  assert.equal(r2.nuevas.length, 0, "no se repite");
  const tarde = { ...SIN, tags: [...SIN.tags, "idea"] };
  assert.deepEqual(detectar(r2.estado, [CARLOS, VIEJA, tarde]).nuevas.map((i) => i.id), [SIN.id], "etiqueta añadida más tarde");
  assert.ok(String(VIEJA.createdAt) < DESDE);
});

test("enlace: solo se lee LinkedIn/YouTube (no es un proxy abierto)", () => {
  assert.equal(enlaceLegible("https://lnkd.in/p/x"), true);
  assert.equal(enlaceLegible("https://www.youtube.com/watch?v=abc"), true);
  assert.equal(enlaceLegible("https://evil.example.com/"), false);
  assert.equal(enlaceLegible("http://lnkd.in/p/x"), false);
  assert.ok(!/Follow Innovation/.test(resumenDeHtml(RESUMEN_HTML)));
});

test("endpoint: sin sesión 401; ?escanear=1 hace el plan y solo da recuentos; con sesión se ven los planes; nunca se repite", async () => {
  _olvidarMemoria();
  const KV = kvMem(), env = { PUERTA_FIRMA: FIRMA, CHAT_KV: KV };
  const f = fetchFalso([CARLOS, VIEJA, SIN]);
  let r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/ideas-tag"), env, fetchImpl: f });
  assert.equal(r.status, 401);
  r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/ideas-tag?escanear=1"), env, fetchImpl: f });
  let j = await r.json();
  assert.equal(j.ok, true);
  assert.deepEqual(j.nuevos, [{ stockId: CARLOS.id, estado: "listo", dueno: "Steve Jobs" }]);
  assert.ok(!JSON.stringify(j).includes("Dream"), "sin sesión no salen los textos del plan");
  r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/ideas-tag?escanear=1"), env, fetchImpl: f });
  assert.equal((await r.json()).espera, true, "una vez cada 30 s");
  const st = normalizarEstado(KV.m.get(KV_KEY));
  assert.equal(st.planes[CARLOS.id].estado, "listo");
  assert.ok(st.planes[CARLOS.id].resumen.includes("MediaPipe"), "leyó el resumen del enlace");
  const ideas = JSON.parse(KV.m.get(IDEAS_KEY));
  const carpeta = ideas.carpetas.find((c) => c.nombre === CARPETA_IDEAS);
  assert.ok(carpeta, "carpeta en Nuevas Ideas");
  assert.equal(ideas.ideas.filter((i) => i.carpeta === carpeta.id).length, 1);
  const c = await cookie();
  r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/ideas-tag", { headers: { Cookie: c } }), env, fetchImpl: f });
  j = await r.json();
  assert.equal(j.ok, true); assert.equal(j.planes.length, 1); assert.deepEqual(j.nuevos, []);
  assert.equal(j.planes[0].dueno.persona, "Steve Jobs");
  assert.equal(JSON.parse(KV.m.get(IDEAS_KEY)).ideas.length, 1, "no duplica en Nuevas Ideas");
  r = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/ideas-tag", { method: "POST", headers: { Cookie: c, Origin: "https://www.admira.live", "content-type": "application/json" }, body: JSON.stringify({ op: "elaborar", stockId: CARLOS.id, consejero: "wozniak" }) }), env, fetchImpl: f });
  j = await r.json();
  assert.equal(j.ok, true); assert.equal(j.plan.dueno.persona, "Steve Wozniak");
  assert.equal(JSON.parse(KV.m.get(IDEAS_KEY)).ideas.length, 1, "rehacer no duplica");
  r = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/ideas-tag", { method: "POST", headers: { Cookie: c, Origin: "https://otro.example", "content-type": "application/json" }, body: "{}" }), env, fetchImpl: f });
  assert.equal(r.status, 403);
});

test("importar: al verse publicada una importación, se mira el Stock por si trae #idea (en segundo plano)", async () => {
  const c = await cookie();
  const tareas = [];
  const f = async (url) => String(url).includes("/status?") ? new Response(JSON.stringify({ ok: true, state: "published", assetId: "a1" }), { status: 200 }) : fetchFalso([CARLOS])(url);
  const r = await importarGet({ request: new Request("https://www.admira.live/api/win95/importar?job=abc123&nodo=0", { headers: { Cookie: c } }), env: { PUERTA_FIRMA: FIRMA }, fetch: f, waitUntil: (p) => tareas.push(p) });
  assert.equal((await r.json()).state, "published");
  assert.equal(tareas.length, 1);
  await Promise.all(tareas);
});

test("Win95: carpeta «Ideas del Consejo» en la Bandeja, ?abrir=ideas-consejo y detalle escapado", () => {
  assert.ok(html.includes('id="mfIdeasTag"'));
  assert.ok(html.includes("/win95-idea-tag-ui.mjs?v="));
  assert.ok(html.includes("a==='ideas-consejo'"));
  const p = elaborarPlan({ ...CARLOS, title: "<img src=x onerror=alert(1)> idea" }, { ahora: 1 });
  const d = detalleHtml(p);
  assert.ok(!d.includes("<img"));
  for (const s of ["Dream", "Plan", "Do · primer paso", "Review", "Riesgos", "Cómo lo abordaría cada consejero"]) assert.ok(d.includes(s), s);
  assert.ok(filaHtml(p, true).includes("listo"));
});
