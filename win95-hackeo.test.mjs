import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { listDemos, demoById } from "./win95-demos-lib.mjs";
import { parseRunCommand } from "./win95-experto-lib.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, "windows95/index.html"), "utf8");
const pagina = readFileSync(join(root, "windows95/hackeo.html"), "utf8");

test("Hackeo está en Inicio > Documentos y no apunta a otra URL", () => {
  const d = demoById("hackeo");
  assert.ok(d);
  assert.equal(d.label, "Hackeo");
  assert.equal(d.action, "demo-hackeo");
  assert.equal(d.url, null);
  assert.ok(listDemos().some((x) => x.id === "hackeo"));
});

test("index.html abre el hackeo como overlay a pantalla completa dentro de Win95", () => {
  assert.equal(existsSync(join(root, "windows95/hackeo.html")), true);
  assert.match(html, /id="hackeoOverlay"/);
  assert.match(html, /id="hackeoFrame"/);
  assert.match(html, /function openHackeo\(/);
  assert.match(html, /function closeHackeo\(/);
  assert.match(html, /action==='demo-hackeo'/);
  assert.match(html, /r\.action==='hackeo'\)\{ openHackeo\(r\.modo\)/);
  assert.match(html, /else if\(a==='hackeo'\) openHackeo\(/);
  assert.match(html, /hackeo\.html\?pc=/);
  assert.match(html, /hackeo-control\.html/);
  assert.match(html, /zona=centro/);
  assert.match(html, /#hackeoOverlay\{[^}]*z-index:9000/);
  // no se lanza como ventana nueva de Chrome
  assert.doesNotMatch(html, /chrome-hackeo/);
  assert.doesNotMatch(html, /window\.open\([^)]*hackeo/);
});

test("Esc o el mensaje del iframe cierran el overlay y vuelven al escritorio", () => {
  assert.match(html, /e\.key!=='Escape'&&e\.key!=='Esc'/);
  assert.match(html, /win95:hackeo-cerrar/);
  assert.match(html, /closeHackeo\(true\)/);
  assert.match(html, /win95:hackeo-parado/);
  assert.match(pagina, /win95:hackeo-cerrar/);
  assert.match(pagina, /e\.key === "Escape"/);
  assert.match(pagina, /window\.parent\.postMessage/);
});

test("la página de hackeo conserva el código inventado de reserva y el cursor visible", () => {
  assert.match(pagina, /ADMIRA<b>NeXT<\/b> \/\/ HACKEO/);
  assert.match(pagina, /código inventado/);
  assert.match(pagina, /el cursor NO se oculta nunca/);
  assert.match(pagina, /Parar \(Esc\)/);
  assert.doesNotMatch(pagina, /cursor\s*:\s*none/);
});

test("Ejecutar «hackeo» y ?abrir=hackeo lanzan el mismo overlay", () => {
  assert.equal(parseRunCommand("hackeo").action, "hackeo");
  assert.equal(parseRunCommand("demo hackeo").action, "hackeo");
  assert.match(html, /abrirFromUrl|abrirDesdeUrl/ );
  assert.match(html, /a==='hackeo'\) openHackeo/);
  assert.equal(parseRunCommand("hackeo").modo, "control");
  assert.equal(parseRunCommand("hackeo pc").modo, "pc");
});
