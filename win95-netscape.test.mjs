import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");

test("Netscape de Win95: Ir ofrece los cuatro DeepAgents y TV, App, Biz", async () => {
  const { runInNewContext } = await import('node:vm');
  const sitios = html.match(/var BR_SITES=(\[[\s\S]*?\n\]);/)[1];
  const sandbox = { sitios: null, items: null, abiertos: [], window: { open: (...args) => sandbox.abiertos.push(args) }, closeBrMenu() {}, brStatus() {}, brGo() { throw Error('agente no debe usar iframe'); } };
  runInNewContext('var BR_SITES='+sitios+';'+html.match(/function brEtiquetaSitio[^\n]+/)[0]+html.match(/function brSitio[^\n]+/)[0]+html.match(/function brIrSitio\(h\)\{[\s\S]*?\n\}/)[0]+html.match(/function brItemsSitios\(\)\{[\s\S]*?\n\}/)[0]+'; sitios=BR_SITES; items=brItemsSitios();', sandbox);
  assert.deepEqual(Array.from(sandbox.sitios, s => s.h), ['trinity','neo','oraculo','morfeo','admira.tv','admira.app','admira.biz']);
  assert.deepEqual(Array.from(sandbox.items, s => s.sep ? '---' : s.l), ['Trinity  ↗','Neo  ↗','Oráculo  ↗','Morfeo  ↗','---','admira.tv','admira.app','admira.biz']);
  sandbox.items.slice(0,4).forEach(s => s.fn());
  assert.deepEqual(Array.from(sandbox.abiertos, a => Array.from(a)), [
    ['https://chatgpt.com/codex','deepagent-trinity','noopener,noreferrer'],
    ['https://claude.ai/','deepagent-neo','noopener,noreferrer'],
    ['https://chatgpt.com/codex','deepagent-oraculo','noopener,noreferrer'],
    ['https://claude.ai/','deepagent-morfeo','noopener,noreferrer']
  ]);
  assert.match(html, /data-br-menu="ir"/);
});

test("Netscape de Win95: omnibox, pestañas y marcadores como un navegador actual", () => {
  assert.match(html, /<input class="fin" id="brUrl"/);
  assert.match(html, /id="brTabs"/);
  assert.match(html, /function brNuevaTab\(/);
  assert.match(html, /function brCierraTab\(/);
  assert.match(html, /id="brBk"/);
  assert.match(html, /brPaginaWeb\('https:\/\/'\+t\)/, "sin https:// se completa");
});

test("Netscape de Win95: Studio y Store siguen siendo direcciones válidas fuera del catálogo", async () => {
  const { resolveBrowserTarget } = await import('./win95-netscape-embed-lib.mjs');
  for (const host of ['admira.studio','admira.store']) {
    assert.equal(resolveBrowserTarget('https://'+host+'/').pageUrl, 'https://'+host+'/');
  }
});

test("windows95 conserva la verja de login", () => {
  assert.match(html, /<script src="\/auth-gate\.js"><\/script>/);
});

test("Netscape de Win95: la barra de marcadores arranca oculta y el menú dice Mostrar", () => {
  assert.match(html, /id="brw" class="win nobk"/);
  assert.match(html, /var BR_BK_BAR_KEY='vuelta95\.netscape\.barra-marcadores'/);
  assert.match(html, /var BR_BK_BAR_VER=1/);
  assert.match(html, /function brInitBarra\(/);
  assert.match(html, /function brToggleBarra\(/);
  assert.match(
    html,
    /Elección explícita posterior al cambio de default \(v>=1\)\. Un valor antiguo sin versión se ignora: arranca oculta\./
  );
  assert.match(html, /l:\(brBarOculta\(\)\?'Mostrar':'Ocultar'\)\+' barra de marcadores',fn:brToggleBarra/);
});

test("Netscape de Win95: Ver tiene Pantalla completa bajo Recargar y Detener; Esc solo sale del modo", () => {
  assert.match(
    html,
    /ver:\[\{l:'Recargar',acc:'F5'[\s\S]*?\{l:'Detener',acc:'Esc'[\s\S]*?\{l:'Pantalla completa',acc:'F11',fn:brToggleFs\},\{sep:1\}/
  );
  assert.match(html, /id="brFsHint" hidden>Pulsa Esc para salir de pantalla completa</);
  assert.match(html, /#brw\.fs\{left:0!important;top:0!important;width:640px!important;height:480px!important/);
  assert.match(html, /function brEnterFs\(/);
  assert.match(html, /function brExitFs\(/);
  assert.match(
    html,
    /window\.addEventListener\('keydown',function\(e\)\{[\s\S]*?if\(e\.key!=='Escape'\) return;[\s\S]*?e\.preventDefault\(\); e\.stopPropagation\(\); brExitFs\(\);[\s\S]*?\},true\)/
  );
});
