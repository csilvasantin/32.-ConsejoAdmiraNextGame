import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { googleSearchUrl, resolveBrowserTarget } from "./win95-netscape-embed-lib.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, "windows95/index.html"), "utf8");

test("menú Inicio: Programas se rellenan al vuelo, se pueden seleccionar y abren de verdad", () => {
  assert.match(html, /function startPrograms\(\)/);
  assert.match(html, /function showStartSub\(/);
  assert.match(html, /function fillStartSub\(/);
  assert.match(html, /\.mi:hover/);
  assert.match(html, /#sub\{[^}]*min-width:\s*248px/);
  assert.match(html, /pointer-events:\s*auto/);
  for (const id of [
    "readme",
    "amp",
    "browser",
    "p2p",
    "media",
    "inbox",
    "director",
    "dacli",
    "cdx",
  ]) {
    assert.match(html, new RegExp(`id:'${id}'`));
  }
  assert.match(html, /setAttribute\('data-app',app\)/);
  assert.match(html, /it\.addEventListener\('click'/);
  assert.match(html, /mouseenter/);
  // cada entrada del menú hace algo real
  assert.match(html, /openFindDialog\(\)/);
  assert.match(html, /openDeskFindDialog\(\)/);
  assert.match(html, /openHelp\(\)/);
  assert.match(html, /openRunDlg\(\)/);
  assert.match(html, /openShutdownDlg\(\)/);
  assert.match(html, /showStartSub\('docs'/);
  assert.match(html, /showStartSub\('settings'/);
  assert.doesNotMatch(html, /Buscando «el futuro»/);
});

test("Buscar en Internet abre Google igu=1 en Netscape; la barra que no es URL también", () => {
  assert.match(html, /id="findw"/);
  assert.match(html, /Buscar en Internet/);
  assert.match(html, /function openInternetSearch\(/);
  assert.match(html, /function brGoogleSearchUrl\(/);
  assert.match(html, /brPaginaBusqueda\(q\)\{\s*return brPaginaWeb\(brGoogleSearchUrl\(q\)\)/);
  assert.match(html, /googleSearchUrl/);
  assert.match(html, /aspect==='page'/);
  assert.match(html, /#brPage \.embpage/);
  assert.equal(googleSearchUrl("admira next"), "https://www.google.com/search?igu=1&q=admira%20next");
  const t = resolveBrowserTarget("https://www.google.com/search?q=windows+95");
  assert.equal(t.kind, "embed");
  assert.equal(t.provider, "google");
  assert.match(t.src, /igu=1/);
  // ayuda abre /help/ en el Navigator, no un chiste
  assert.match(html, /openHelp\(\)\{[\s\S]*?\/help\//);
});

test("Admira Director: CD de Director 5, Programas, ventana con ainimation y pantalla completa", () => {
  assert.match(html, /director:'icons\/director-96\.png/);
  assert.match(html, /director:\{left:82,top:68\}/);
  assert.match(html, /\['director','Admira Director'\]/);
  assert.match(html, /id:'director'[\s\S]*?label:'Admira Director'/);
  assert.match(html, /case 'director': openAdmiraDirector\(\)/);
  assert.match(html, /id="dirw"/);
  assert.match(html, /<span class="t">Admira Director<\/span>/);
  assert.match(html, /id="dirFs"/);
  assert.match(html, /function directorFullscreen\(\)/);
  assert.match(html, /requestFullscreen/);
  assert.match(
    html,
    /ADMIRA_DIRECTOR_URL='https:\/\/www\.ainimation\.studio\/studio\.html\?lang=es'/
  );
  assert.match(html, /k==='amp'\|\|k==='director'/);
  assert.doesNotMatch(html, /Macromedia Director/);
  // no pisa el puente postMessage DIRECTOR
  assert.match(html, /function directorEnviar\(|\bDIRECTOR\b/);
  assert.doesNotMatch(html, /DIRECTOR\s*=\s*openAdmiraDirector/);
  for (const f of ["director-16.png", "director-32.png", "director-48.png", "director-64.png", "director-96.png", "director-32.webp", "director-96.webp"]) {
    assert.ok(existsSync(join(root, "windows95/icons", f)), f);
  }
});
