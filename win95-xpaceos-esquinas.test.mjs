// 6 puntos por superficie y salida con doble clic (Carlos, 28-12-2026 12:57).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as EQ from "./win95-xpaceos-esquinas.mjs";
import * as D from "./win95-xpaceos-lib.mjs";
import * as PL from "./win95-xpaceos-plantilla.mjs";

function almacen(inicial = {}) {
  const m = new Map(Object.entries(inicial));
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
const cerca = (a, b, tol = 1e-4) => assert.ok(Math.abs(a - b) <= tol, a + " ≉ " + b);

test("4 puntos antiguos se convierten en 6 con TC y BC en el punto medio", () => {
  const seis = EQ.aSeisPuntos([[0, 0], [100, 10], [90, 60], [-4, 50]]);
  assert.equal(seis.length, 6);
  assert.deepEqual(seis[0], [0, 0]);
  assert.deepEqual(seis[1], [50, 5]);
  assert.deepEqual(seis[2], [100, 10]);
  assert.deepEqual(seis[3], [90, 60]);
  assert.deepEqual(seis[4], [43, 55]);
  assert.deepEqual(seis[5], [-4, 50]);
});

test("las dos mitades llevan su rectángulo a [TL, TC, BC, BL] y [TC, TR, BR, BC]", () => {
  const e = {
    id: "u", x: 0, y: 0, ancho: 100, alto: 40, rot: 0,
    esquinas: [[0, 4], [50, 0], [100, 4], [100, 36], [50, 44], [0, 36]],
  };
  const m = EQ.mallasDe(e, { k: 1, ox: 0, oy: 0 }, { left: 0, top: 0, w: 100, h: 44 });
  assert.match(m.izq, /^matrix3d\(/);
  assert.match(m.der, /^matrix3d\(/);
  const leer = (css) => {
    const nums = css.slice(9, -1).split(",").map(Number);
    const [a, b, , g, c, d, , hh, , , , , ee, f] = nums;
    return (x, y) => {
      const ww = g * x + hh * y + 1;
      return [(a * x + c * y + ee) / ww, (b * x + d * y + f) / ww];
    };
  };
  const izq = leer(m.izq), der = leer(m.der);
  const c = EQ.esquinasDe(e);
  [[0, 0], [50, 0], [50, 44], [0, 44]].forEach((p, i) => {
    const q = izq(p[0], p[1]);
    const dst = [c[0], c[1], c[4], c[5]][i];
    cerca(q[0], dst[0], 1e-3); cerca(q[1], dst[1], 1e-3);
  });
  [[50, 0], [100, 0], [100, 44], [50, 44]].forEach((p, i) => {
    const q = der(p[0], p[1]);
    const dst = [c[1], c[2], c[3], c[4]][i];
    cerca(q[0], dst[0], 1e-3); cerca(q[1], dst[1], 1e-3);
  });
});

test("mover TC dobla el borde superior sin mover las esquinas", () => {
  let e = { id: "u", x: 0, y: 0, ancho: 100, alto: 40, rot: 0 };
  e = EQ.fijarEsquina(e, 1, 50, -8);
  assert.equal(e.esquinas.length, 6);
  assert.deepEqual(e.esquinas[1], [50, -8]);
  assert.deepEqual(e.esquinas[0], [0, 0]);
  assert.deepEqual(e.esquinas[2], [100, 0]);
});

test("los 6 puntos se guardan por Xpacio; un guardado de 4 se lee como 6; Restaurar vuelve a la plantilla", () => {
  const ls = almacen();
  const d = D.disposicionPlaneta();
  const seis = EQ.fijarEsquina(d.elementos.find((e) => e.id === "planeta-admiranext01"), 1, 135, 424);
  D.guardarDisposicion(ls, { ...d, elementos: d.elementos.map((e) => e.id === seis.id ? seis : e) });
  const leido = D.leerDisposicion(ls, "planeta");
  assert.equal(leido.elementos.find((e) => e.id === seis.id).esquinas.length, 6);
  assert.deepEqual(leido.elementos.find((e) => e.id === seis.id).esquinas[1], [135, 424]);

  const viejo = almacen();
  D.guardarDisposicion(viejo, { ...d, elementos: d.elementos.map((e) => e.id === "planeta-admiranext03" ? { ...e, esquinas: [[548, 432], [746, 432], [746, 498], [548, 500]] } : e) });
  const migrado = D.leerDisposicion(viejo, "planeta").elementos.find((e) => e.id === "planeta-admiranext03");
  assert.equal(migrado.esquinas.length, 6);
  assert.deepEqual(migrado.esquinas[1], [647, 432]);

  const restaurado = PL.autoajustarPlantilla(leido, "planeta", D.PLANTILLA_PLANETA_FOTO);
  const base = D.disposicionPlaneta().elementos.find((e) => e.id === "planeta-admiranext01");
  assert.deepEqual(restaurado.elementos.find((e) => e.id === "planeta-admiranext01").esquinas, base.esquinas);
});

test("los tiradores solo aparecen en edición de puntos y el doble clic guarda y sale", () => {
  const ui = readFileSync(new URL("./win95-xpaceos-ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /if \(!S\.editandoPuntos\) return;/);
  assert.match(ui, /Doble clic para guardar y salir/);
  assert.match(ui, /guardarYSalirPuntos/);
  assert.match(ui, /puntos-guardar/);
  assert.match(ui, /pintarMallas/);
  const panel = readFileSync(new URL("./win95-xpaceos-plantilla.mjs", import.meta.url), "utf8");
  assert.match(panel, /Ajustar puntos/);
  assert.match(panel, /Guardar puntos/);
});

test("Pantalla completa está a la derecha de la barra y activa el Previo", () => {
  const ui = readFileSync(new URL("./win95-xpaceos-ui.mjs", import.meta.url), "utf8");
  const iPrev = ui.indexOf('data-xo="previo"');
  const iFs = ui.indexOf('data-xo="pantalla-completa"');
  assert.ok(iFs > iPrev, "el botón va después de Previo, al extremo derecho");
  assert.match(ui, /xo-completa-btn/);
  assert.match(ui, /function entrarPantallaCompleta/);
  assert.match(ui, /if \(!S\.previo\) \{\s*S\.previo = true;/);
  assert.match(ui, /requestFullscreen/);
  assert.match(ui, /Salir de pantalla completa/);
  const css = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(css, /\.xo-completa-btn\{margin-left:auto\}/);
  assert.match(css, /xo-completa-fija/);
});
