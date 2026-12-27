import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEMO_CUNAO, lanzarDemoCunao } from "./win95-demo-cunao-lib.mjs";
import { demoById, parseOrdenDemo } from "./win95-demos-lib.mjs";

const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");

test("la demo está en Demos, se pide por voz y tiene su lanzador", () => {
  assert.equal(demoById(DEMO_CUNAO.id).action, DEMO_CUNAO.action);
  for (const t of ["demo cuñao", "Admirito, lanza la demo del cuñado", "demo música de los 80"]) assert.equal(parseOrdenDemo(t).demo.id, DEMO_CUNAO.id, t);
  assert.match(html, /if\(d\.action==='demo-cunao'\)\{ openDemoCunao\(\); return; \}/);
});

test("vídeo a la izquierda, Cuñao a la derecha, y el vídeo arranca antes de cualquier espera", async () => {
  const pasos = [];
  const env = {
    reproducir: (d) => { pasos.push("video " + d.stockId); return true; },
    abrirMusicologo: () => pasos.push("musicologo"),
    ventana: (s) => s, avisar: (t) => pasos.push("aviso " + t),
    snap: () => ({ ajustar: (w, l, i) => { pasos.push(w + " " + l + ":" + i); return true; } }),
    mus: () => ({ activarFuente: async (m) => { pasos.push("fuente " + m); } }),
    cunao: () => ({ abrir: () => pasos.push("cunao") }),
  };
  const fin = lanzarDemoCunao(env);
  assert.deepEqual(pasos.slice(0, 3), ["video " + DEMO_CUNAO.stockId, "#mpw mitades:0", "musicologo"]);
  assert.equal(await fin, true);
  assert.deepEqual(pasos.slice(3), ["cunao", "#mpw mitades:0", "#cunaoWin mitades:1", "fuente mediaplayer"]);
  pasos.length = 0;
  assert.equal(await lanzarDemoCunao({ ...env, reproducir: () => false }), false);
  assert.match(pasos[0], /^aviso/);
});
