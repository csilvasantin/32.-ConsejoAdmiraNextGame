import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseRunCommand } from "./win95-experto-lib.mjs";
import {
  DEMO_MATRIX_ID,
  DEMO_MATRIX_LABEL,
  DEMO_MATRIX_ACTION,
  DEUS_EX_MACHINA_TEXT,
  RUN_INPUT_BG,
  RUN_INPUT_FG,
  RUN_INPUT_CONTRAST,
  contrastRatio,
  demoMatrixTimings,
  demoMatrixSteps,
  prefersReducedMotion,
} from "./win95-demo-matrix-lib.mjs";
import { listDemos } from "./win95-demos-lib.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, "windows95/index.html"), "utf8");

test("Demo Matrix está en la lista de Documentos", () => {
  const d = listDemos().find((x) => x.id === DEMO_MATRIX_ID);
  assert.ok(d);
  assert.equal(d.label, 'Matrix'); // 16-dic-2026: en la carpeta Demos ya no se repite «Demo»
  assert.equal(d.action, DEMO_MATRIX_ACTION);
  assert.equal(d.url, null);
});

test("Deus Ex Machina (y Deux) abren las píldoras, como hoy en Ejecutar", () => {
  assert.equal(DEUS_EX_MACHINA_TEXT, "Deus Ex Machina");
  for (const raw of ["Deus Ex Machina", "deus ex machina", "Deux Ex Machina", "deuxexmachina", "deusexmachina"]) {
    const r = parseRunCommand(raw);
    assert.equal(r.ok, true, raw);
    assert.equal(r.action, "deus", raw);
  }
});

test("contraste del campo Ejecutar en Matrix cumple WCAG AA (≥ 4.5:1)", () => {
  assert.equal(RUN_INPUT_FG.toLowerCase(), "#33ff66");
  assert.equal(RUN_INPUT_BG.toLowerCase(), "#000000");
  const ratio = contrastRatio(RUN_INPUT_FG, RUN_INPUT_BG);
  assert.equal(Number(ratio.toFixed(2)), Number(RUN_INPUT_CONTRAST.toFixed(2)));
  assert.ok(ratio >= 4.5, "ratio " + ratio);
  // medición explícita para el reporte
  assert.ok(ratio >= 15, "el negro+#33ff66 debe quedar muy por encima de AA, medido " + ratio);
});

test("reduced-motion acorta la secuencia pero conserva los mismos pasos", () => {
  const steps = demoMatrixSteps();
  assert.deepEqual([...steps], [
    "theme-matrix",
    "open-start",
    "hover-run",
    "open-run-dlg",
    "type-deus",
    "accept",
    "pills-red",
  ]);
  const slow = demoMatrixTimings(false);
  const fast = demoMatrixTimings(true);
  assert.ok(fast.afterTheme < slow.afterTheme);
  assert.ok(fast.typeMs < slow.typeMs);
  assert.ok(fast.afterHover < slow.afterHover);
  assert.equal(prefersReducedMotion({ reducedMotion: true }), true);
  assert.equal(prefersReducedMotion({ matchMedia: () => ({ matches: true }) }), true);
  assert.equal(prefersReducedMotion({ matchMedia: () => ({ matches: false }) }), false);
});

test("index.html cablea la secuencia, Escape, typo Deus y el contraste", () => {
  assert.match(html, /function startDemoMatrix\(/);
  assert.match(html, /function cancelDemoMatrix\(/);
  assert.match(html, /win95-demo-matrix-lib\.mjs\?v=20261128-r356/);
  assert.match(html, /Deus Ex Machina/);
  assert.match(html, /startDemoMatrix\(/);
  assert.match(html, /openMatrix/);
  assert.match(html, /#mi-run/);
  assert.match(html, /data-pill="roja"|data-pill=\\"roja\\"/);
  assert.match(html, /key==='Escape'|e\.key==='Escape'/);
  assert.match(html, /prefersReducedMotion|demoMatrixTimings/);
  assert.match(html, /class="run-input"/);
  // el fondo blanco en línea era lo que dejaba el texto verde ilegible
  const run = html.slice(html.indexOf("function openRunDlg"), html.indexOf("function openRunDlg") + 3500);
  assert.match(run, /run-input/);
  assert.doesNotMatch(run, /background:#fff/);
  assert.match(html, /#33ff66/);
  assert.match(html, /theme-matrix[\s\S]{0,200}\.run-input/);
  assert.match(html, /theme-matrix \.mi:hover/);
});
