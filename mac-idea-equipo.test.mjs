// Equipo de cada idea del Mac 1984 (Carlos, 13-dic-2026 08:14): responsable + 2 ayudantes y misión.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { KV_KEY, ORDEN, CON_RETRATO, RETRATOS, asignar, carga, ladoDe, elegirDueno, elegirAyudantes, misionDe, vistaEquipo, normalizarEstado, completarMisiones } from "./win95-idea-equipo-lib.mjs";
import { elaborarPlan } from "./win95-idea-tag-lib.mjs";
import { onRequestGet, _olvidarMemoria } from "./functions/api/win95/idea-equipo.js";
import { emitir, COOKIE } from "./functions/_puerta.js";

const ids = (n) => Array.from({ length: n }, (_, i) => "1797" + String(900 - i).padStart(9, "0") + "-p" + i); // la más nueva primero

test("solo consejeros activos: 13, sin Ratti, Shotwell, Cook, Porat ni Carlos", () => {
  assert.equal(ORDEN.length, 13);
  for (const fuera of ["ratti", "shotwell", "cook", "porat", "silva"]) assert.ok(!ORDEN.includes(fuera));
  assert.equal(ladoDe("jobs"), "racional");
  assert.equal(ladoDe("disney"), "creativo");
});

test("sin etiqueta: reparto por carga desde 0, orden fijo en empates y de la más antigua a la más nueva", () => {
  const lista = ids(13);
  const r = asignar(null, lista, { ahora: 1 });
  assert.equal(r.nuevos.length, 13);
  const duenos = lista.slice().reverse().map((id) => r.estado.equipos[id].dueno);
  assert.deepEqual(duenos, ORDEN);              // 13 ideas → una para cada uno
  assert.ok(Object.values(carga(r.estado).dueno).every((n) => n === 1));
  const r2 = asignar(null, ids(14), { ahora: 1 });
  assert.equal(r2.estado.equipos[ids(14)[0]].dueno, "jobs");   // la 14ª vuelve al primero del orden
});

test("etiqueta #idea+consejero manda (alias existentes: #ideaWoz, #ideaSteve)", () => {
  const [a, b] = ids(2);
  const items = new Map([[a, { id: a, title: "Prueba con agentes", tags: ["ideawoz"] }], [b, { id: b, title: "Otra", comment: "mira esto #ideaSteve", tags: [] }]]);
  const r = asignar(null, [a, b], { items, ahora: 1 });
  assert.equal(r.estado.equipos[a].dueno, "wozniak");
  assert.equal(r.estado.equipos[a].via, "etiqueta");
  assert.equal(r.estado.equipos[b].dueno, "jobs");
  assert.match(vistaEquipo(a, r.estado.equipos[a]).motivo, /#ideawoz/);
});

test("la «idea» de serie del Stock no fija responsable: va por carga", () => {
  const [a] = ids(1);
  const items = new Map([[a, { id: a, title: "Algo", tags: ["idea", "good"] }]]);
  assert.equal(asignar(null, [a], { items, ahora: 1 }).estado.equipos[a].via, "carga");
});

test("si «Ideas del Consejo» ya tiene plan (no de serie), su responsable es la fuente", () => {
  const [a] = ids(1);
  const item = { id: a, title: "Una tienda con pantallas", comment: "#idea", tags: [] };
  const plan = elaborarPlan(item, { ahora: 1, forzado: "rams" });
  const r = asignar(null, [a], { items: new Map([[a, item]]), planes: { [a]: plan }, ahora: 2 });
  assert.equal(r.estado.equipos[a].dueno, "rams");
  assert.equal(r.estado.equipos[a].via, "plan");
  assert.equal(elegirDueno(item, { ...plan, deSerie: true }, carga(null).dueno).via, "carga");
});

test("dos ayudantes: uno del otro lado y otro del mismo, por carga de ayudas", () => {
  const z = Object.fromEntries(ORDEN.map((id) => [id, 0]));
  const ay = elegirAyudantes("jobs", z);
  assert.equal(ay.length, 2);
  assert.notEqual(ladoDe(ay[0]), ladoDe("jobs"));
  assert.equal(ladoDe(ay[1]), ladoDe("jobs"));
  assert.ok(!ay.includes("jobs"));
});

test("estable y persistente: lo ya asignado no se recalcula; solo las nuevas", () => {
  const lista = ids(5);
  const r = asignar(null, lista, { ahora: 1 });
  const antes = JSON.stringify(r.estado.equipos);
  const otra = asignar(normalizarEstado(JSON.stringify(r.estado)), ["nueva-idea-01"].concat(lista), { ahora: 2 });
  assert.deepEqual(otra.nuevos, ["nueva-idea-01"]);
  for (const id of lista) assert.deepEqual(otra.estado.equipos[id], JSON.parse(antes)[id]);
});

test("misión: 2-4 frases del plan de reglas en la voz del responsable, sin efectos externos", () => {
  const item = { id: "1797000000001-aa", title: "Un robot que saluda en la tienda", tags: [] };
  const m = misionDe(elaborarPlan(item, { forzado: "wozniak" }), "wozniak", ["disney", "jobs"]);
  const frases = m.split(/(?<=[.!?])\s+/).filter(Boolean);
  assert.ok(frases.length >= 2 && frases.length <= 4, m);
  assert.match(m, /Primer paso:/);
  const lib = readFileSync(new URL("./win95-idea-equipo-lib.mjs", import.meta.url), "utf8");
  const api = readFileSync(new URL("./functions/api/win95/idea-equipo.js", import.meta.url), "utf8");
  const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(lib, /fetch\(/);
  for (const src of [lib, api].map(sinComentarios)) assert.doesNotMatch(src, /telegram|deepagents|\/api\/win95\/misiones|api\.x\.ai|onRequestPost/i);
});

test("pieza fuera del índice: misión pendiente y se completa cuando aparece", () => {
  const [a] = ids(1);
  const r = asignar(null, [a], { ahora: 1 });
  assert.equal(r.estado.equipos[a].mision, "");
  const hechos = completarMisiones(r.estado, [a], { items: new Map([[a, { id: a, title: "Ya está", tags: [] }]]) });
  assert.deepEqual(hechos, [a]);
  assert.ok(r.estado.equipos[a].mision.length > 20);
});

test("retratos: 12 recortes del arte de la mesa; un consejero sin recorte, con iniciales", () => {
  for (const id of CON_RETRATO) assert.ok(existsSync(new URL("." + RETRATOS + id + ".png", import.meta.url)), id);
  const v = vistaEquipo("1797000000002-bb", { dueno: "silva", ayudantes: ["jobs", "disney"], via: "carga", mision: "x" });
  assert.equal(v.dueno.retrato, "");
  assert.equal(v.dueno.iniciales, "CS");
});

test("endpoint: 401 sin sesión, guarda en KV y no recalcula", async () => {
  _olvidarMemoria();
  const FIRMA = "z".repeat(48);
  const kv = new Map(); const store = { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } };
  const lista = ids(3);
  const stockIdx = { items: lista.map((id, i) => ({ id, title: "Idea número " + i + " con agentes", tags: i === 0 ? ["ideadisney"] : [] })) };
  const f = async (u) => (String(u).includes("stock") ? new Response(JSON.stringify(stockIdx), { status: 200 }) : new Response("no", { status: 404 }));
  const url = "https://www.admira.live/api/win95/idea-equipo?ids=" + lista.join(",");
  const sin = await onRequestGet({ request: new Request(url), env: { PUERTA_FIRMA: FIRMA, CHAT_KV: store }, fetchImpl: f });
  assert.equal(sin.status, 401);
  const puerta = await emitir(FIRMA, "agente", "woz");
  const req = () => new Request(url, { headers: { Cookie: COOKIE + "=" + puerta.valor } });
  const d = await (await onRequestGet({ request: req(), env: { PUERTA_FIRMA: FIRMA, CHAT_KV: store }, fetchImpl: f })).json();
  assert.equal(d.ok, true);
  assert.equal(d.equipos[lista[0]].dueno.id, "disney");
  assert.equal(d.equipos[lista[0]].ayudantes.length, 2);
  assert.ok(d.equipos[lista[1]].mision.length > 20);
  assert.ok(kv.get(KV_KEY));
  const guardado = kv.get(KV_KEY);
  const d2 = await (await onRequestGet({ request: req(), env: { PUERTA_FIRMA: FIRMA, CHAT_KV: store }, fetchImpl: f })).json();
  assert.equal(d2.nuevos, 0);
  assert.equal(kv.get(KV_KEY), guardado);
});

test("UI: paneles a los lados del Mac pequeño, flechas pegadas, marcador «pensando» y caché nueva", () => {
  const mac = readFileSync(new URL("./assets/mac-hoy.js", import.meta.url), "utf8");
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  assert.match(mac, /export const EQUIPO_URL = '\/api\/win95\/idea-equipo'/);
  assert.match(mac, /export const MISION_WIP = 'Work in Progress'/);
  assert.doesNotMatch(mac, /El consejero está pensando la misión…/, 'ya no hay texto genérico: Work in Progress');
  assert.match(mac, /montarEquipoIdea\(root\);/);
  assert.match(mac, /mac-idea-pc-equipo/);
  assert.match(html, /assets\/mac-hoy\.js\?v=20261213-idea-wip/);
  assert.match(html, /#mac-scumm \.mac-idea-equipo \{ right: calc\(100% \+ 66px\)/);
  assert.match(html, /#mac-scumm \.mac-idea-mision \{ left: calc\(100% \+ 66px\)/);
  assert.match(html, /#mac-scumm\.idea-con-equipo \.mac-idea-flecha-ant \{ left: -56px; \}/);
});
