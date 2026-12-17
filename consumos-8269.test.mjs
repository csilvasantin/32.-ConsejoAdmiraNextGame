// #8269 (15-dic-2026): consumos fiables. Ayer y hoy con el mismo cálculo (sin caché), medición parcial guardada en el
// libro diario, /api/consumos/velocidad solo con sesión y ninguna respuesta con correos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { partesDeHoy, yokupPorDia, sinCache, anotarDia, cambiaLibro, corregirLibro, CORRECCIONES_LIBRO, periodosTokens, serieAInstantaneas, madrid, KEY_DIAS } from "./consumos-velocidad-lib.mjs";
import { sinDatoDePulso, sinCorreos } from "./consumos-pulso-lib.mjs";
import { onRequestGet } from "./functions/api/consumos/velocidad.js";
import { onRequestGet as getPulso } from "./functions/api/consumos/pulso.js";

const kvMem = () => { const m = new Map(); return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } }; };
const req = () => new Request("https://www.admira.live/api/consumos/velocidad");

test("14-dic: los partes de Grok entran sin caché en hoy y en días pasados (misma base)", () => {
  const ahora = Date.parse("2026-12-14T21:00:00Z");
  const p = (n, total, cache) => ({ owner: n + "GrokBot", machine: "GrokBot", dia: "2026-12-14", datos: { persona: n, runtime: "Grok", total, cache } });
  const d = { partes: [p("Jobs", 53280000, 48000000), p("Wozniak", 3996000, 3600000), p("Lucas", 3196800, 2880000), p("Disney", 88800, 80000)] };
  const hoy = Object.values(partesDeHoy(d, ahora).hoy).reduce((s, v) => s + v, 0);
  assert.equal(hoy, 6001600);
  assert.equal(yokupPorDia(d)["2026-12-14"], hoy);
  assert.equal(sinCache(10, 99), 0);
  assert.equal(sinCache(10, undefined), 10);
  const ins = serieAInstantaneas({ "JobsGrokBot|GrokBot": [{ ts: ahora - 6e5, total: 1000, cache: 900 }] });
  assert.deepEqual(ins.at(-1).totales, { "JobsGrokBot|GrokBot": 100 });
});

test("medición parcial: equipos con pulso en los 3 días anteriores y ninguno hoy", () => {
  const ahora = Date.parse("2026-12-14T10:00:00Z");
  const a = (t) => ({ ultimoPulso: t, ultimoEvento: new Date(t).toISOString(), tokHoy: 5 });
  const docs = [
    { maquina: "MacStudio", ultimoPulso: Date.parse("2026-12-12T23:11:00Z"), agentes: { Neo: a(Date.parse("2026-12-12T23:11:00Z")), Trinity: a(Date.parse("2026-12-12T23:11:00Z")) } },
    { maquina: "Cloudflare", ultimoPulso: ahora - 6e4, agentes: { "Consejeros (Cloudflare)": a(ahora - 6e4) } },
    { maquina: "MacBookAir16plata", ultimoPulso: Date.parse("2026-10-12T10:00:00Z"), agentes: {} },
    { maquina: "MacBookPro16", ultimoPulso: ahora - 6e4, agentes: {} },
  ];
  assert.deepEqual(sinDatoDePulso(docs, ahora), ["Neo, Trinity (MacStudio)"]);
});

test("libro diario: guarda y borra la lista sin dato; AYER la hereda y el periodo la suma", () => {
  let l = anotarDia({}, "2026-12-14", 6005356, 1, ["Neo, Trinity (MacStudio)"]);
  assert.deepEqual(l["2026-12-14"], { tok: 6005356, ts: 1, sinDato: ["Neo, Trinity (MacStudio)"] });
  const l2 = anotarDia(l, "2026-12-14", 6005356, 2, ["Neo, Trinity (MacStudio)"]);
  assert.equal(cambiaLibro(l["2026-12-14"], l2["2026-12-14"]), false);
  const l3 = anotarDia(l, "2026-12-14", 6005356, 3, []);
  assert.equal(cambiaLibro(l["2026-12-14"], l3["2026-12-14"]), true);
  assert.equal("sinDato" in l3["2026-12-14"], false);
  const p = periodosTokens({ tokHoy: 10, libro: l, ahora: Date.parse("2026-12-15T10:00:00Z"), sinDatoHoy: [] });
  assert.deepEqual(p.ayer.dias[0].sinDato, ["Neo, Trinity (MacStudio)"]);
  assert.deepEqual(p.ayer.cobertura.sinDato, ["Neo, Trinity (MacStudio)"]);
  assert.equal(p.hoy.dias[0].sinDato, undefined);
});

test("/api/consumos/velocidad: 401 sin sesión, sin pasar por la caché ni calcular", async () => {
  let llamadas = 0;
  const r = await onRequestGet({ request: req(), env: { RECORTE_KV: kvMem() }, fetchImpl: async () => { llamadas++; throw new Error("no"); }, sesionImpl: async () => false });
  assert.equal(r.status, 401);
  const d = await r.json();
  assert.equal(d.ok, false);
  assert.match(d.error, /velocidad-publica/);
  assert.equal(llamadas, 0);
});

test("/api/consumos/velocidad con sesión y /api/consumos/pulso: ningún correo en la respuesta", async () => {
  const kv = kvMem(), ahora = Date.now(), dia = madrid(ahora).dia;
  kv.m.set("consumos:pulso:v1:_maquinas", JSON.stringify(["MacStudio"]));
  kv.m.set("consumos:pulso:v1:MacStudio", JSON.stringify({ maquina: "MacStudio", ultimoPulso: ahora - 3e4, agentes: { Neo: { motor: "claude", cuenta: "alguien@ejemplo.com", tokHoy: 9, cacheHoy: 1, ultimoPulso: ahora - 3e4, ultimoEvento: new Date(ahora - 3e4).toISOString(), serie: [[Math.floor((ahora - 3e4) / 1000), 9, 1]] } } }));
  const fuente = { ok: true, partes: [{ owner: "JobsGrokBot", machine: "GrokBot", dia, datos: { persona: "Jobs", runtime: "Grok", total: 100, cache: 90 } }], serie: {} };
  const txt = await (await onRequestGet({ request: req(), env: { RECORTE_KV: kv }, fetchImpl: async () => new Response(JSON.stringify(fuente)), sesionImpl: async () => true })).text();
  assert.doesNotMatch(txt, /@[a-z0-9-]+\.[a-z]/i);
  assert.equal(JSON.parse(txt).ok, true);
  const tp = await (await getPulso({ request: new Request("https://www.admira.live/api/consumos/pulso"), env: { RECORTE_KV: kv } })).text();
  assert.doesNotMatch(tp, /@[a-z0-9-]+\.[a-z]/i);
  assert.match(tp, /cuenta de ejemplo\.com/);
  assert.deepEqual(sinCorreos({ email: "a@b.es", plan: "Max (a@b.es)" }), { email: null, plan: "Max (cuenta de b.es)" });
});

test("UI: el recuadro de AYER marca la medición parcial", () => {
  const js = readFileSync(new URL("./assets/consumos-velocimetro.js", import.meta.url), "utf8");
  assert.match(js, /sinDato: sinDato/);
  assert.match(js, /medición parcial · sin dato de /);
});

test("MCP y verificación del despliegue leen la versión pública", () => {
  assert.match(readFileSync(new URL("./mcp/server/src/velocidad.js", import.meta.url), "utf8"), /velocidad-publica'/);
  assert.match(readFileSync(new URL("./scripts/deploy-con-rollback.sh", import.meta.url), "utf8"), /api\/consumos\/velocidad-publica/);
});

test("corrección del libro: solo días que cuadran al token, idempotente y guardada en KV", async () => {
  const l = { "2026-12-14": { tok: 60565356, ts: 1 }, "2026-12-12": { tok: 127393244, ts: 2 }, "2026-12-11": { tok: 5, ts: 3 } };
  const c = corregirLibro(l);
  assert.equal(c["2026-12-14"].tok, 6005356);
  assert.equal(c["2026-12-14"].antes, 60565356);
  assert.deepEqual(c["2026-12-14"].sinDato, ["Neo, Trinity (MacStudio)"]);
  assert.equal(c["2026-12-12"].tok, 127393244);
  assert.equal(c["2026-12-11"].tok, 5);
  assert.deepEqual(corregirLibro(c), c);
  assert.equal(l["2026-12-14"].tok, 60565356);
  for (const x of Object.values(CORRECCIONES_LIBRO)) assert.ok(x.tok < x.antes);
  const kv = kvMem();
  kv.m.set(KEY_DIAS, JSON.stringify(l));
  const d = await (await onRequestGet({ request: req(), env: { RECORTE_KV: kv }, fetchImpl: async () => new Response(JSON.stringify({ ok: true, partes: [], serie: {} })), sesionImpl: async () => true })).json();
  assert.equal(JSON.parse(kv.m.get(KEY_DIAS))["2026-12-14"].tok, 6005356);
  if (madrid(Date.now()).dia === "2026-12-15") assert.equal(d.periodos.ayer.tok, 6005356);
});
