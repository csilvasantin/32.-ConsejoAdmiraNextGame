// #8270 (15-dic-2026): consumo de tokens en el «Diario del día» del Calendario de Win95.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { horasDelDia, anotarHoras, inicioHora, respuestaDia, KEY_HORAS } from "./consumos-horas-lib.mjs";
import { onRequestGet } from "./functions/api/consumos/dia.js";
import { KEY_DIAS } from "./consumos-velocidad-lib.mjs";
import { diarioIzqHtml, consumoCabecera, consumoHora, tokTxt, horasConConsumo } from "./win95-calendario-ui.mjs";

const DIA = "2026-12-15", T = (h, m = 0) => inicioHora(DIA, h) + m * 60000, s = (ms) => Math.floor(ms / 1000);
const kvMem = () => { const m = new Map(); return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } }; };

test("horas: incrementos del pulso por hora de Madrid, reinicio de día y aviso de equipo sin pulso", () => {
  const ahora = T(10, 30);
  const docs = [
    { maquina: "MacStudio", ultimoPulso: ahora - 6e4, agentes: { Neo: { serie: [[s(T(0, 1)), 100], [s(T(7, 5)), 400], [s(T(7, 50)), 900], [s(T(9, 10)), 1000], [s(T(10, 20)), 1500]] } } },
    { maquina: "MacMini", ultimoPulso: inicioHora("2026-12-14", 15) + 51 * 60000, agentes: { Morfeo: { serie: [] }, Smith: { serie: [] } } },
  ];
  const r = horasDelDia(docs, DIA, ahora);
  assert.equal(r.horas[0], 100); assert.equal(r.horas[7], 800); assert.equal(r.horas[9], 100); assert.equal(r.horas[10], 500);
  assert.equal(r.horas.reduce((a, b) => a + b, 0), 1500);
  assert.deepEqual(r.sinDato["08"], ["Morfeo, Smith (MacMini)", "Neo (MacStudio)"]);
  assert.deepEqual(r.sinDato["07"], ["Morfeo, Smith (MacMini)"]);
  assert.deepEqual(r.sinDato["10"], ["Morfeo, Smith (MacMini)"]);
  assert.equal(r.sinDato["11"], undefined);
});

test("libro de horas: recalcula solo lo cubierto por las series (25 h) y conserva el resto", () => {
  const ahora = T(10, 30);
  let l = anotarHoras({ "2026-12-14": { horas: Array(24).fill(7), sinDato: { "03": ["X (Y)"] }, ts: 1 } }, "2026-12-14", { horas: Array(24).fill(1), sinDato: {} }, ahora);
  assert.equal(l["2026-12-14"].horas[3], 7);
  assert.deepEqual(l["2026-12-14"].sinDato["03"], ["X (Y)"]);
  assert.equal(l["2026-12-14"].horas[20], 1);
  const nuevo = anotarHoras(null, "2026-12-14", { horas: Array(24).fill(1), sinDato: {} }, ahora);
  assert.equal(nuevo["2026-12-14"].horas[3], null, "hora fuera de las series: sin dato, no 0");
  assert.equal(nuevo["2026-12-14"].horas[20], 1);
  const ayer = anotarHoras({ "2026-12-14": { horas: Array(24).fill(null).map((_, i) => (i === 20 ? 900 : null)), sinDato: {} } }, "2026-12-14", { horas: Array(24).fill(5), sinDato: {} }, ahora, true);
  assert.equal(ayer["2026-12-14"].horas[20], 900, "ayer: no pisa lo calculado cuando era hoy");
  assert.equal(ayer["2026-12-14"].horas[21], 5, "ayer: rellena lo vacío");
  l = anotarHoras(l, DIA, { horas: Array(24).fill(2), sinDato: { "08": ["Neo (MacStudio)"] } }, ahora);
  assert.equal(l[DIA].horas[8], 2); assert.equal(l[DIA].horas[11], null, "hora futura: sin dato");
  assert.deepEqual(l[DIA].sinDato, { "08": ["Neo (MacStudio)"] });
});

test("/api/consumos/dia: 401 sin sesión; día pasado = libro diario (mismo total que /consumos) y sus horas", async () => {
  const req = (d) => new Request("https://www.admira.live/api/consumos/dia?dia=" + d);
  assert.equal((await onRequestGet({ request: req("2026-12-14"), env: {}, sesionImpl: async () => false })).status, 401);
  const kv = kvMem();
  kv.m.set(KEY_DIAS, JSON.stringify({ "2026-12-14": { tok: 60565356, ts: 1 } }));
  kv.m.set(KEY_HORAS, JSON.stringify({ "2026-12-14": { horas: Array(24).fill(0).map((_, i) => (i === 9 ? 3756 : 0)), sinDato: { "09": ["Neo, Trinity (MacStudio)"] }, ts: 1 } }));
  const d = await (await onRequestGet({ request: req("2026-12-14"), env: { RECORTE_KV: kv }, sesionImpl: async () => true, ahora: T(12) })).json();
  assert.equal(d.tok, 6005356);
  assert.deepEqual(d.sinDato, ["Neo, Trinity (MacStudio)"]);
  assert.equal(d.horas[9], 3756);
  assert.equal(d.sumaHoras, 3756);
  assert.equal(d.sinHora, 6005356 - 3756);
  const sin = await (await onRequestGet({ request: req("2026-11-01"), env: { RECORTE_KV: kv }, sesionImpl: async () => true, ahora: T(12) })).json();
  assert.equal(sin.tok, null); assert.equal(sin.horas, null);
  assert.equal((await onRequestGet({ request: req("2026-13-40"), env: {}, sesionImpl: async () => true })).status, 400);
});

test("UI: cabecera, «Todo el día», horas con consumo sin entradas y aviso parcial; nunca un número inventado", () => {
  const c = { ok: true, dia: DIA, tok: 1917, sinDato: ["Trinity, Neo (MacStudio)"], horas: Array(24).fill(0).map((_, i) => (i === 3 ? 1917 : 0)), sinDatoHoras: { "14": ["Trinity, Neo (MacStudio)"] } };
  assert.equal(tokTxt(1917), "1.917");
  assert.equal(tokTxt(60565356), "60.565.356");
  assert.equal(consumoCabecera(c), " · Consumo 1.917 tok ⚠ parcial: sin dato de Trinity, Neo (MacStudio)");
  assert.equal(consumoCabecera({ ok: true, tok: null, sinDato: [] }), " · Consumo sin dato");
  assert.deepEqual(horasConConsumo(c), ["03"]);
  const d = { ok: true, fecha: DIA, entradas: [{ hora: "14:05", tipo: "commit", texto: "x", quien: "Neo" }], horas: Array(24).fill(0).map((_, i) => (i === 14 ? 1 : 0)), contadores: { entradas: 1 }, primera: "14:05", ultima: "14:05" };
  const h = diarioIzqHtml(d, null, null, c);
  assert.match(h, /Todo el día · 1 entrada · \d+ proyectos? · 1\.917 tokens/);
  assert.match(h, /<b>03:00<\/b> · 0 entradas · 0 proyectos · 1\.917 tokens/);
  assert.match(h, /<b>14:00<\/b> · 1 entrada · \d+ proyectos? · 0 tokens <span class="cal-parcial"/);
  assert.match(h, /⚠ parcial: sin dato de Trinity, Neo \(MacStudio\)/);
  assert.equal(consumoHora({ ok: true, horas: null }, "03"), "");
  assert.equal(consumoHora({ ok: true, horas: [null] }, "00"), " · tokens sin dato");
  assert.doesNotMatch(diarioIzqHtml(d, null, null, null), /tokens/);
  assert.match(diarioIzqHtml(d, null, null, { ...c, tok: 6005356, sinHora: 6001600 }), /⚠ 6\.001\.600 tokens sin hora asignada/);
  assert.doesNotMatch(h, /sin hora asignada/);
});

test("Win95 carga la versión nueva del calendario", () => {
  assert.match(readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8"), /win95-calendario-ui\.mjs\?v=20261215-consumo/);
});
