// Ajuste fino de las 4 esquinas de las máscaras de Plantilla (Carlos, 28-12-2026 12:41).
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

const cerca = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, a + " ≉ " + b);

test("la homografía lleva las 4 esquinas del rectángulo exactamente a las 4 esquinas de la máscara", () => {
  const w = 100, h = 50;
  const dst = [[0, 0], [110, 5], [100, 55], [-5, 45]];
  const H = EQ.homografia(w, h, dst);
  assert.ok(H);
  const src = [[0, 0], [w, 0], [w, h], [0, h]];
  src.forEach((p, i) => {
    const q = EQ.aplicarHomografia(H, p[0], p[1]);
    cerca(q[0], dst[i][0], 1e-6);
    cerca(q[1], dst[i][1], 1e-6);
  });
  const css = EQ.matrix3d(H);
  assert.match(css, /^matrix3d\(/);
  const nums = css.slice(9, -1).split(",").map(Number);
  assert.equal(nums.length, 16);
  // matrix3d es column-major: [a, b, 0, g, c, d, 0, h, 0, 0, 1, 0, e, f, 0, 1]
  const [a, b, , g, c, d, , hh, , , , , e, f] = nums;
  const proyecta = (x, y) => {
    const ww = g * x + hh * y + 1;
    return [(a * x + c * y + e) / ww, (b * x + d * y + f) / ww];
  };
  src.forEach((p, i) => {
    const q = proyecta(p[0], p[1]);
    cerca(q[0], dst[i][0], 1e-3);
    cerca(q[1], dst[i][1], 1e-3);
  });
});

test("sin esquinas propias no hay transformación; con esquinas, matrix3d", () => {
  const e = { id: "a", x: 10, y: 20, ancho: 40, alto: 20, rot: 0 };
  assert.equal(EQ.transformacionEsquinas(e, { k: 1, ox: 0, oy: 0 }), "");
  assert.deepEqual(EQ.esquinasDe(e), [[10, 20], [50, 20], [50, 40], [10, 40]]);
  const n = EQ.fijarEsquina(e, 1, 56, 16);
  assert.equal(n.esquinas[1][0], 56);
  assert.equal(n.esquinas[1][1], 16);
  assert.match(EQ.transformacionEsquinas(n, { k: 1, ox: 0, oy: 0 }), /^matrix3d\(/);
});

test("arrastrar una esquina, mover el monitor y cambiar su tamaño conservan el ajuste", () => {
  let e = { id: "planeta-admiranext01", x: 16, y: 432, ancho: 238, alto: 70, rot: 0 };
  e = EQ.fijarEsquina(e, 0, 17, 433);
  e = EQ.fijarEsquina(e, 2, 253, 501);
  const antes = e.esquinas.map((p) => [...p]);
  const mov = EQ.trasladarEsquinas({ ...e, x: e.x + 10, y: e.y - 4 }, 10, -4);
  mov.esquinas.forEach((p, i) => {
    cerca(p[0], antes[i][0] + 10, 0.05);
    cerca(p[1], antes[i][1] - 4, 0.05);
  });
  const grande = PL.redimensionar({ elementos: [e] }, e.id, 1.1).elementos[0];
  assert.equal(grande.esquinas.length, 4);
  assert.notDeepEqual(grande.esquinas, e.esquinas);
});

test("las esquinas se guardan por Xpacio y Restaurar/Autoajustar las quita", () => {
  const ls = almacen();
  const d = D.disposicionPlaneta();
  const uno = d.elementos.find((e) => e.id === "planeta-admiranext01");
  assert.equal(uno.esquinas.length, 4, "Planeta trae el ajuste inicial de AdmiraNeXT01");
  const editado = { ...d, elementos: d.elementos.map((e) => e.id === "planeta-admiranext03" ? EQ.fijarEsquina(e, 3, e.x - 3, e.y + e.alto + 2) : e) };
  D.guardarDisposicion(ls, editado);
  const leido = D.leerDisposicion(ls, "planeta");
  const tres = leido.elementos.find((e) => e.id === "planeta-admiranext03");
  assert.equal(tres.esquinas.length, 4);
  const guardado = editado.elementos.find((e) => e.id === "planeta-admiranext03");
  assert.deepEqual(tres.esquinas, guardado.esquinas);
  const restaurado = PL.autoajustarPlantilla(leido, "planeta", D.PLANTILLA_PLANETA_FOTO);
  const otra = restaurado.elementos.find((e) => e.id === "planeta-admiranext03");
  const base = D.disposicionPlaneta().elementos.find((e) => e.id === "planeta-admiranext03");
  assert.deepEqual(otra.esquinas, base.esquinas);
  const limpio = EQ.quitarEsquinas(leido);
  assert.ok(limpio.elementos.every((e) => !("esquinas" in e)));
});

test("la interfaz pinta tiradores de esquina y aplica la homografía a la máscara", () => {
  const ui = readFileSync(new URL("./win95-xpaceos-ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /xo-tirador/);
  assert.match(ui, /aplicarEsquinas/);
  assert.match(ui, /data-esquina/);
  const css = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(css, /\.xo-tirador/);
});
