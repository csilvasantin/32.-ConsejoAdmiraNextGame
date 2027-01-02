import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fpOrdenNavegador } from "./win95-foldphones-navegador-lib.mjs";
import { FP_DISPOSITIVOS } from "./win95-foldphones-lib.mjs";

const disp = { xpace: "foldphones", elementos: FP_DISPOSITIVOS.map((p) => ({ id: p.id, gemelo: p.gemelo })) };

test("FoldPhones: el menú de los dos móviles ofrece lanzar y matar admira.tv", () => {
  const menu = readFileSync(new URL("./win95-foldphones-ui.mjs", import.meta.url), "utf8");
  for (const texto of ["Lanzar admira.tv — Sincro", "Lanzar admira.tv — Extendido", "Lanzar admira.tv — Random", "Matar admira.tv", "Launch admira.tv — Sync", "Launch admira.tv — Extended", "Launch admira.tv — Random", "Stop admira.tv"]) {
    assert.ok(menu.includes(texto), texto);
  }
  assert.match(menu, /fp: "lanzar_sincro"[\s\S]*fp: "lanzar_extendido"[\s\S]*fp: "lanzar_random"[\s\S]*fp: "matar_tv"/);
  assert.match(menu, /Menú ▾/);
});

test("FoldPhones: el navegador del móvil acepta lanzar y matar admira.tv", () => {
  for (const equipo of ["iphone-duo-fisico", "samsung-fold"]) {
    for (const accion of ["lanzar_sincro", "lanzar_extendido", "lanzar_random", "matar_tv"]) {
      assert.deepEqual(fpOrdenNavegador(equipo, accion), { accion, valor: "" });
    }
  }
  const nav = readFileSync(new URL("./win95-foldphones-navegador.mjs", import.meta.url), "utf8");
  assert.match(nav, /case "lanzar_sincro"/);
  assert.match(nav, /case "lanzar_extendido"/);
  assert.match(nav, /case "lanzar_random"/);
  assert.match(nav, /case "matar_tv"/);
  assert.match(nav, /navegador: "vista"/);
  const api = readFileSync(new URL("./functions/api/win95/foldphones.js", import.meta.url), "utf8");
  assert.match(api, /lanzar_sincro/);
  assert.match(api, /matar_tv/);
  assert.match(api, /q\.has\("vista"\)/);
  const ui = readFileSync(new URL("./win95-xpaceos-ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /enviarOrdenFoldPhones/);
  const menu = readFileSync(new URL("./win95-foldphones-ui.mjs", import.meta.url), "utf8");
  assert.match(menu, /Menú ▾/);
});
