// #8239 (Carlos, 14-12-2026): el cuadro daba 1,0 M tokens/hora con todos parados (250 k por agente abierto, r229) y sumaba
// 1 M fijo a «tokens hoy» (r254). Sustituye a r227/r229: solo tokens medidos; parado = 0; sin medición = «sin dato».
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { proyectosDePulso, agentesDePulso } from "./consumos-pulso-lib.mjs";

const lee = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const c = {}; vm.createContext(c);
vm.runInContext(lee("./assets/consumos-velocimetro-elegir.js"), c);
vm.runInContext(lee("./assets/deepagents-estado.js"), c);
const E = c.ConsumosElegir;
const app = (maquina, a) => ({ tipo: "app", maquina, app: a, fuente: "pulso" });
const trab = { tarjetas: [
  { agente: "Trinity", grupo: "agentes", superficies: [app("MacStudio", "Codex")] },
  { agente: "Neo", grupo: "agentes", superficies: [app("MacStudio", "Claude")] },
  { agente: "Oráculo", grupo: "agentes", superficies: [app("MacMini", "Codex")] },
  { agente: "Morfeo", grupo: "agentes", superficies: [app("MacMini", "Claude")] },
  { agente: "Jobs", grupo: "consejeros", superficies: [app("MacStudio", "GrokBot")] },
] };

test("una app abierta no suma tokens: no queda ningún suelo por agente ni por GrokBot", () => {
  for (const f of ["./assets/consumos-velocimetro.js", "./assets/consumos-velocimetro-elegir.js", "./assets/consumos-trabajando.js"]) {
    assert.doesNotMatch(lee(f), /SUELO_|sueloAgentes|sueloGrokBot|250000|100000|× 250 k|250k\/h/, f);
  }
  assert.equal(E.suelos, undefined); assert.equal(E.appsAbiertas, undefined);
  assert.match(lee("./assets/consumos-velocimetro.js"), /var total = mA\.total \+ mC\.total, fuente/);
});

test("parado con pulso = 0 medido; sin fila o sin pulso fresco = sin dato", () => {
  assert.equal(E.sinDato({ agente: "Morfeo", tokHora: 0, tokHoy: 0, stale: false }), false);
  assert.equal(E.sinDato({ agente: "Neo", tokHora: null, tokHoy: 900, stale: true }), true);
  assert.equal(E.sinDato(null), true);
  assert.equal(E.sinDato({ agente: "Consejeros (Cloudflare)", tokHora: null, stale: true }), false, "solo pulsan al gastar: silencio = 0");
});

test("cobertura: dice qué agentes abiertos no tienen medición, sin sumar nada", () => {
  const filas = [{ agente: "Morfeo", tokHora: 0, stale: false }, { agente: "Oráculo", tokHora: 0, stale: false }, { agente: "Neo", tokHora: null, stale: true }];
  for (const dae of [c.DeepAgentsEstado, null]) {
    const co = E.cobertura(trab, dae, filas);
    assert.equal(co.abiertos.length, 4);
    assert.deepEqual([...co.sinDato].sort(), ["Neo", "Trinity"]);
  }
  assert.equal(E.cobertura(null, null, []).sinDato.length, 0);
});

test("proyectos: un Mac sin pulso hoy no mete en «hoy» sus tokens de otro día", () => {
  const ahora = Date.parse("2026-12-14T10:40:00+01:00"), ayer = Date.parse("2026-12-13T00:11:42+01:00");
  const docs = [
    { maquina: "MacStudio", agentes: { Trinity: { motor: "codex", tokHoy: 83554, porProyecto: { otros: 83554 }, ultimoPulso: ayer, ultimoEvento: new Date(ayer).toISOString(), serie: [] } } },
    { maquina: "MacMini", agentes: { Morfeo: { motor: "claude", tokHoy: 3756, porProyecto: { "admira.live": 3756 }, ultimoPulso: ahora - 20000, serie: [] } } },
  ];
  const p = proyectosDePulso(docs, ahora);
  assert.deepEqual(p.map((x) => [x.proyecto, x.tokHoy]), [["admira.live", 3756]]);
  assert.equal(p.reduce((s, x) => s + x.tokHoy, 0), agentesDePulso(docs, ahora).reduce((s, a) => s + a.tokHoy, 0), "Σ proyectos = Σ agentes");
});

test("ayer va en su propio recuadro, debajo de la lectura de hoy, en los dos relojes", () => {
  const html = lee("./consumos.html");
  const r = [...html.matchAll(/<div class="vel-lectura"><span class="vel-cifra"[\s\S]*?<div class="vel-ayer"><p class="odo-rotulo" id="(vel-(?:ag|proy)-rotulo)"[^>]*>Ayer · /g)].map((m) => m[1]);
  assert.deepEqual(r, ["vel-ag-rotulo", "vel-proy-rotulo"]);
  assert.equal((html.match(/class="odo"/g) || []).length, 2);
});
