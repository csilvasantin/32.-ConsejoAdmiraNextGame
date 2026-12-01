import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  tipoColumna, valorOrden, comparar, ordenarFilas, leerOrden, guardarOrden, alternarOrden, flechaOrden, STORAGE_KEY,
} from "./win95-grid-sort-lib.mjs";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "windows95/index.html"), "utf8");

const memoria = {};
globalThis.localStorage = {
  getItem(k) { return Object.prototype.hasOwnProperty.call(memoria, k) ? memoria[k] : null; },
  setItem(k, v) { memoria[k] = String(v); },
  removeItem(k) { delete memoria[k]; },
};

test("tipoColumna reconoce fechas, números y texto por el cabezal", () => {
  assert.equal(tipoColumna("Recibido"), "date");
  assert.equal(tipoColumna("Enviada"), "date");
  assert.equal(tipoColumna("Inicio"), "date");
  assert.equal(tipoColumna("Fin"), "date");
  assert.equal(tipoColumna("Fecha de eliminación"), "date");
  assert.equal(tipoColumna("Tamaño"), "number");
  assert.equal(tipoColumna("#"), "number");
  assert.equal(tipoColumna("Bitrate"), "number");
  assert.equal(tipoColumna("De"), "text");
  assert.equal(tipoColumna("Equipo"), "text");
  assert.equal(tipoColumna("App"), "text");
  assert.equal(tipoColumna("Asunto"), "text");
});

test("ordenarFilas: texto alfabético, números y fechas; vacíos al final; clic invierte", () => {
  const filas = [
    { De: "Huang", App: "CLI", Recibido: 300, Equipo: "AdmiraNeXT02" },
    { De: "Elon", App: "", Recibido: 100, Equipo: "AdmiraNeXT05" },
    { De: "Jobs", App: "App", Recibido: 200, Equipo: "Mac Studio" },
  ];
  const porDe = ordenarFilas(filas, { key: "De", dir: 1, tipo: "text" });
  assert.deepEqual(porDe.map((f) => f.De), ["Elon", "Huang", "Jobs"]);
  const porDeDesc = ordenarFilas(filas, { key: "De", dir: -1, tipo: "text" });
  assert.deepEqual(porDeDesc.map((f) => f.De), ["Jobs", "Huang", "Elon"]);
  const porApp = ordenarFilas(filas, { key: "App", dir: 1, tipo: "text" });
  assert.equal(porApp[2].App, ""); // vacío al final
  assert.deepEqual(porApp.slice(0, 2).map((f) => f.App), ["App", "CLI"]);
  const porFecha = ordenarFilas(filas, { key: "Recibido", dir: -1, tipo: "date" });
  assert.deepEqual(porFecha.map((f) => f.Recibido), [300, 200, 100]);
});

test("alternarOrden y persistencia por retícula en localStorage", () => {
  delete memoria[STORAGE_KEY];
  assert.deepEqual(alternarOrden(null, "De"), { key: "De", dir: 1 });
  assert.deepEqual(alternarOrden({ key: "De", dir: 1 }, "De"), { key: "De", dir: -1 });
  assert.deepEqual(alternarOrden({ key: "De", dir: -1 }, "Para"), { key: "Para", dir: 1 });
  assert.equal(flechaOrden("De", { key: "De", dir: 1 }), "De ▲");
  assert.equal(flechaOrden("De", { key: "De", dir: -1 }), "De ▼");
  assert.equal(flechaOrden("Para", { key: "De", dir: 1 }), "Para");
  const def = { key: "Recibido", dir: -1 };
  assert.deepEqual(leerOrden("mail:da", def), def);
  guardarOrden("mail:da", { key: "Equipo", dir: 1 });
  guardarOrden("mail:fin", { key: "Asunto", dir: -1 });
  assert.deepEqual(leerOrden("mail:da", def), { key: "Equipo", dir: 1 });
  assert.deepEqual(leerOrden("mail:fin", def), { key: "Asunto", dir: -1 });
});

test("Win95: Correo Admira y las demás retículas usan el ayudante de ordenación", () => {
  assert.match(html, /win95-grid-sort-lib\.mjs\?v=20261201-orden-cabezales/);
  // módulo propio: no comparte bloque con otros imports (si uno falla, el orden no cae con él)
  const bloque = html.split('<script type="module">').find((b) => b.includes('win95-grid-sort-lib.mjs'));
  assert.ok(bloque && !/win95-(mail-folders|misiones|deepagents)/.test(bloque.split('</script>')[0]));
  // orden de reserva y ordenación al pulsar (no solo al soltar)
  assert.match(html, /var GS_FB=/);
  assert.match(html, /addEventListener\('pointerdown'/);
  assert.match(html, /#mlList \.lvh\{position:sticky/);
  assert.match(html, /window\.Win95GridSort/);
  assert.match(html, /function mailOrdenar/);
  assert.match(html, /function wireGridSort/);
  assert.match(html, /data-sort="'\+c\[0\]\+'/);
  assert.match(html, /var MAIL_FOLD=176, MAIL_SPLIT_PX=null, MAIL_COLW=\{\}/);
  assert.match(html, /lvhc\.lv-sort/);
});

test("ordenarFilas: el desempate resuelve los empates igual en asc y desc", () => {
  const filas = [{ de: "Jobs", t: 1 }, { de: "Jobs", t: 3 }, { de: "Neo", t: 2 }, { de: "Jobs", t: 2 }];
  const reciente = (a, b) => b.t - a.t;
  const asc = ordenarFilas(filas, { key: "de", dir: 1, desempate: reciente }).map((f) => f.de + f.t);
  const desc = ordenarFilas(filas, { key: "de", dir: -1, desempate: reciente }).map((f) => f.de + f.t);
  assert.deepEqual(asc, ["Jobs3", "Jobs2", "Jobs1", "Neo2"]);
  assert.deepEqual(desc, ["Neo2", "Jobs3", "Jobs2", "Jobs1"]);
});
