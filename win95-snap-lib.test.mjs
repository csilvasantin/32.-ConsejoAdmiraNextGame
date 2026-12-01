import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SNAP_LAYOUTS, SNAP_TRIGGER_PX, zonasDe, enBordeSuperior, acercandoAlBorde, selectorGeometria, celdaEn, zonasLibres, siguienteZona,
} from "./win95-snap-lib.mjs";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "windows95/index.html"), "utf8");

test("hay dos plantillas: mitades y tres partes con el centro más grande", () => {
  assert.deepEqual(SNAP_LAYOUTS.map((l) => l.id), ["mitades", "tres"]);
  const tres = zonasDe("tres", 640, 452);
  assert.equal(tres.length, 3);
  assert.ok(tres[1].width > tres[0].width && tres[1].width > tres[2].width);
  assert.equal(tres[0].width, tres[2].width);
});

test("las zonas cubren el escritorio entero sin huecos ni solapes", () => {
  for (const [w, h] of [[640, 452], [1366, 690], [1001, 333]]) {
    for (const l of SNAP_LAYOUTS) {
      const z = zonasDe(l.id, w, h);
      assert.equal(z[0].left, 0);
      for (let i = 1; i < z.length; i++) assert.equal(z[i].left, z[i - 1].left + z[i - 1].width);
      assert.equal(z.at(-1).left + z.at(-1).width, w);
      z.forEach((r) => { assert.equal(r.top, 0); assert.equal(r.height, h); });
    }
  }
  assert.deepEqual(zonasDe("mitades", 640, 452).map((z) => z.width), [320, 320]);
  assert.deepEqual(zonasDe("nada", 640, 452), []);
});

test("el umbral del borde es 24 px, no 6: la barra de título cabe al pegar la ventana arriba", () => {
  assert.equal(SNAP_TRIGGER_PX, 24);
  assert.equal(enBordeSuperior(0), true);
  assert.equal(enBordeSuperior(-3), true);
  assert.equal(enBordeSuperior(6), true);
  assert.equal(enBordeSuperior(12), true, "centro de la barra de título (~12 px) al pegar arriba");
  assert.equal(enBordeSuperior(24), true);
  assert.equal(enBordeSuperior(40), false);
  assert.equal(enBordeSuperior(NaN), false);
  // El gesto real: ventana a top=0 y puntero en el centro de la barra, no en y=1.
  assert.equal(acercandoAlBorde({ pointerY: 12, windowTop: 0 }), true);
  assert.equal(acercandoAlBorde({ pointerY: 30, windowTop: 18 }), true, "la ventana ya está a menos de 24 px");
  assert.equal(acercandoAlBorde({ pointerY: 80, windowTop: 80 }), false);
});

test("cada celda del selector apunta a su zona", () => {
  const g = selectorGeometria(640);
  assert.equal(g.celdas.length, 5);
  assert.ok(g.panel.left > 0 && g.panel.left + g.panel.width < 640);
  for (const c of g.celdas) {
    const hit = celdaEn(g, c.left + c.width / 2, c.top + c.height / 2);
    assert.deepEqual([hit.layout, hit.index], [c.layout, c.index]);
  }
  assert.equal(celdaEn(g, 1, 300), null);
});

test("las ventanas siguientes rellenan las zonas libres (en tres partes, el centro primero)", () => {
  const vivas = new Set(["a", "b"]);
  const viva = (id) => vivas.has(id);
  assert.equal(siguienteZona("mitades", { 0: "a" }, 640, 452, viva).index, 1);
  assert.equal(siguienteZona("mitades", { 0: "a", 1: "b" }, 640, 452, viva), null);
  assert.equal(siguienteZona("tres", { 0: "a" }, 640, 452, viva).index, 1);
  assert.equal(siguienteZona("tres", { 1: "a" }, 640, 452, viva).index, 0);
  assert.equal(zonasLibres("tres", { 0: "a", 1: "cerrada" }, 640, 452, viva).length, 2);
});

test("index.html engancha el ajuste al arrastre de las ventanas", () => {
  assert.match(html, /import \* as Win95Snap from '\/win95-snap-lib\.mjs\?v=20261201-r429-snap'/);
  assert.match(html, /window\.Win95Snap = Win95Snap/);
  assert.match(html, /function win95SnapCtl\(\)/);
  assert.match(html, /sn\.dragStart\(win,e\)/);
  assert.match(html, /sn\.dragMove\(win,e\)/);
  assert.match(html, /sn\.dragEnd\(win\)/);
});
