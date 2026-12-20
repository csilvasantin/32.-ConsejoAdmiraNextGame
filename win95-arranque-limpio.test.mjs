// t1287u (Carlos, 02-12-2026): por defecto no aparece ningún programa abierto en el S.O. de Windows 95.
// El escritorio arranca con iconos y barra de tareas; ICQGram, CLI y el resto se abren a petición
// (Inicio, icono, bandeja, Ejecutar, o un parámetro explícito como ?demo=1).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const fn = (nombre) => {
  const i = html.indexOf("function " + nombre + "(");
  assert.ok(i > 0, "falta " + nombre);
  return html.slice(i, html.indexOf("\n}", i) + 2);
};

test("arranque limpio: ningún programa abierto (ni ICQGram, ni CLI, ni Winamp)", () => {
  assert.match(html, /id="icq"[^>]*display:none/);
  assert.match(html, /id="dacli"[^>]*display:none/);
  assert.match(html, /id="amp"[^>]*display:none/);
  assert.match(html, /id="eqw"[^>]*display:none/);
  assert.match(html, /id="plw"[^>]*display:none/);
  assert.match(fn("startDesktop"), /cerrarProgramasArranque\(\);\s*takeOver\(\);/);
  assert.match(fn("cerrarProgramasArranque"), /closeIcq\(\)/);
  assert.match(fn("cerrarProgramasArranque"), /closeDaCli\(\)/);
  assert.match(fn("cerrarProgramasArranque"), /closeAmp\(\)/);
  assert.doesNotMatch(fn("takeOver"), /openIcq\s*\(/);
  assert.doesNotMatch(fn("takeOver"), /openDaCli\s*\(/);
  assert.doesNotMatch(fn("aplicarDaCom"), /openDaCli\s*\(/);
  assert.match(fn("aplicarDaCom"), /w\.style\.display==='block'\) renderDaCli\(\)/);
  assert.match(fn("takeOver"), /applyWinLayout\(\);/);
  assert.doesNotMatch(fn("applyWinLayout"), /style\.display\s*=/);
});

test("las aperturas explícitas siguen funcionando", () => {
  assert.match(html, /case 'chat': openIcq\(true\)/);
  assert.match(fn("toggleIcqTray"), /openIcq\(true\)/);
  assert.match(html, /\{id:'dacli',ico:'startRun',label:'CLI DeepAgents',fn:function\(\)\{ openDaCli\(true\); \}\}/);
  assert.match(html, /if\(r\.action==='cli'\)\{ openDaCli\(true\); return; \}/);
  assert.match(html, /function start\(\)\{[^\n]*if\(DEMO_URL\) startAttract\(true\); else startDesktop\(\);/);
  assert.match(html, /URLSearchParams\(location\.search\)\.get\('demo'\)==='1'/);
  assert.match(html, /wantsPildoraFromUrl\(location\.search\)/);
  assert.match(html, /wantsHidefFromUrl\(location\.search\)/);
  assert.match(html, /wantsMatrixFromUrl\(location\.search\)/);
});

test("t1615u: el arranque normal no muestra el aviso «¡Ahora mandas tú!»", () => {
  const t = fn("takeOver");
  assert.match(t, /var veniaDeDemo=\(MODE==='attract'&&ghostEl\.style\.display==='block'\)/);
  assert.match(t, /if\(!veniaDeDemo\)\{ hintEl\.style\.display='none'; return; \}/);
  assert.ok(t.indexOf("if(!veniaDeDemo)") < t.indexOf("hintEl.style.display='block'"));
  assert.doesNotMatch(fn("startDesktop"), /ghostEl\.style\.display='block'/);
});
