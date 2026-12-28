import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clavePrevioPantalla } from "./win95-xpaceos-planeta.mjs";
import { nombreRenombrado } from "./win95-xpaceos-ui.mjs";
import * as D from "./win95-xpaceos-lib.mjs";
import * as PL from "./win95-xpaceos-plantilla.mjs";

function almacen() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test("02 Izq y 04 Izq no heredan el canal de previo del monitor derecho", () => {
  assert.equal(clavePrevioPantalla("planeta-admiranext02-a"), null);
  assert.equal(clavePrevioPantalla("planeta-admiranext04-a"), null);
  assert.equal(clavePrevioPantalla("planeta-admiranext02-b"), "02");
  assert.equal(clavePrevioPantalla("planeta-admiranext04-b"), "04");
  assert.equal(clavePrevioPantalla("planeta-admiranext03-v"), null);
  assert.equal(clavePrevioPantalla("planeta-admiranext01"), "01");
  const src = readFileSync(new URL("./win95-xpaceos-planeta.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(src, /if \(!clave && p\?\.capturas/);
});

test("Renombrar está en el botón derecho, rechaza vacíos y persiste el nombre", () => {
  const ui = readFileSync(new URL("./win95-xpaceos-ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /Renombrar…/);
  assert.match(ui, /abrirRenombrar/);
  assert.equal(nombreRenombrado("   "), null);
  assert.equal(nombreRenombrado(""), null);
  assert.equal(nombreRenombrado("  Mesa 04  "), "Mesa 04");
  const ls = almacen();
  const d = D.disposicionPlaneta();
  const cambiado = { ...d, elementos: d.elementos.map((e) => e.id === "planeta-admiranext04-a" ? { ...e, nombre: "Mesa 04" } : e) };
  D.guardarDisposicion(ls, cambiado);
  const leido = D.leerDisposicion(ls, "planeta");
  assert.equal(leido.elementos.find((e) => e.id === "planeta-admiranext04-a").nombre, "Mesa 04");
  const restaurado = PL.autoajustarPlantilla(leido, "planeta", D.PLANTILLA_PLANETA_FOTO);
  assert.equal(restaurado.elementos.find((e) => e.id === "planeta-admiranext04-a").nombre, "AdmiraNeXT04 · Izq");
});

test("apagar monitor deja el previo en Monitor apagado y el panel de Energía tiene los botones", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /id="energiaSelMonitor"/);
  assert.match(html, /Apagar monitor \(selec\.\)/);
  assert.match(html, /id="energiaGrupoMonitor"/);
  assert.match(html, /Apagar monitor todos/);
  assert.match(html, /energiaPedir\('apagar_monitor',energiaSeleccion\(\)\)/);
  assert.match(html, /removeItem\('admira-win95-xpaceos-monitores-apagados'\)/);
  assert.doesNotMatch(html, /localStorage\.setItem\(claveMon/);
  const pl = readFileSync(new URL("./win95-xpaceos-planeta.mjs", import.meta.url), "utf8");
  assert.match(pl, /Monitor apagado/);
  assert.match(pl, /fuente = "apagado"/);
});
