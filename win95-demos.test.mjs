import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEMOS,
  listDemos,
  demoById,
  URL_DEMO_ADMIRANEXT,
  URL_DEMO_PORTAVENTURANEXT,
} from "./win95-demos-lib.mjs";
import { URL_DEMO_PAN } from "./lanzadera-lib.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, "windows95/index.html"), "utf8");

const TXT_STILL_IN_SYSTEM = [
  "Para las Leyendas.txt",
  "Estilo comunicaciones ICQGram.txt",
  "Cómo funciona Win95 Xperience.txt",
  "Encargos y misiones abiertas.txt",
  "Normas del Consejo",
  "Misión del día.txt",
  "Encargos abiertos.txt",
];

test("lista de demos: AdmiraNeXT y PortAventuraNeXT con URLs oficiales", () => {
  const list = listDemos();
  assert.equal(list.length, DEMOS.length); // los «Consejero <Nombre>» van en Universidad › Entrenos (ENTRENOS)
  assert.equal(list[0].id, "admiranext");
  assert.equal(list[0].label, "AdmiraNeXT");
  assert.equal(list[0].url, "https://www.admiranext.com/demo/");
  assert.equal(list[0].url, URL_DEMO_ADMIRANEXT);
  assert.equal(list[0].ico, "demoAdmira");
  assert.equal(list[1].id, "portaventuranext");
  assert.equal(list[1].label, "PortAventuraNeXT");
  assert.equal(list[1].url, "https://www.admiranext.com/demo/PortAventuraNeXT/");
  assert.equal(list[1].url, URL_DEMO_PORTAVENTURANEXT);
  assert.equal(list[1].url, URL_DEMO_PAN);
  assert.equal(list[1].ico, "demoPan");
  assert.equal(list[1].action, "demo-pan"); // t157u: ventana con la intro de los consejeros
  assert.equal(list[2].id, "tienda-stranger-things");
  assert.equal(list[2].label, "Tienda Virtual Stranger Things");
  assert.equal(list[2].url, "https://www.portaventuranext.com/dmz/netflixventura/store/");
  assert.equal(list[2].ico, "demoPan");
  assert.equal(list[2].action, null);
  assert.equal(list[3].id, "xtore-segmentado");
  assert.equal(list[3].label, "Zapatillas");
  assert.equal(list[3].action, "demo-zapatillas");
  assert.equal(list[3].url, "https://admira.tv/videoanalytics/xtore/");
  assert.equal(existsSync(join(root, "windows95/demo-zapatillas.html")), true);
  assert.equal(list[4].id, "matrix");
  assert.equal(list[4].label, "Matrix");
  assert.equal(list[4].url, null);
  assert.equal(list[4].action, "demo-matrix");
  assert.equal(list[4].ico, "demoMatrix");
  assert.equal(list[5].id, "hackeo");
  assert.equal(list[5].label, "Hackeo");
  assert.equal(list[5].url, null);
  assert.equal(list[5].action, "demo-hackeo");
  assert.equal(demoById("hackeo").action, "demo-hackeo");
  assert.equal(list[6].id, "ventiladores");
  assert.equal(list[6].label, "Ventiladores");
  assert.equal(list[6].url, null);
  assert.equal(list[6].action, "demo-ventiladores");
  assert.equal(demoById("admiranext").url, URL_DEMO_ADMIRANEXT);
  assert.equal(demoById("portaventuranext").url, URL_DEMO_PORTAVENTURANEXT);
  assert.equal(demoById("tienda-stranger-things").url, "https://www.portaventuranext.com/dmz/netflixventura/store/");
  assert.equal(demoById("tienda-stranger-things").label, "Tienda Virtual Stranger Things");
  assert.equal(demoById("tienda-stranger-things").ico, "demoPan");
  assert.equal(demoById("matrix").action, "demo-matrix");
  // Demo Universidad Entreno se fundió en «Demo Ventiladores» (modo Entreno): ya no hay entrada propia.
  assert.equal(demoById("universidad-entreno"), null);
  assert.equal(list[7].id, "dooh-gracia");
  assert.equal(list[7].url, "/windows95/demo-dooh-gracia.html");
  assert.equal(existsSync(join(root, "windows95/demo-dooh-gracia.html")), true);
  const dooh = readFileSync(join(root, "windows95/demo-dooh-gracia.html"), "utf8");
  assert.match(dooh, /admira\.biz\/\?circuit=kioskos_gracia/);
  assert.doesNotMatch(dooh, /circuit=kioskos&/);
  assert.match(dooh, /de demostración/);
  assert.equal(list[8].id, "sincro-philips07");
  assert.equal(list[8].label, "Sincro Philips07");
  assert.equal(list[8].url, null);
  assert.equal(list[8].action, "sincro-philips07");
  assert.equal(demoById("sincro-philips07").action, "sincro-philips07");
  assert.equal(list[9].id, "streamdeck");
  assert.equal(list[9].action, "demo-streamdeck");
  assert.equal(demoById("no-existe"), null);
});

test("listDemos devuelve una copia ampliable; DEMOS no se muta desde el menú", () => {
  const a = listDemos();
  a.push({ id: "futuro", label: "Demo Futuro", url: "https://example.com", ico: "txt" });
  assert.equal(listDemos().length, DEMOS.length);
  assert.equal(DEMOS.length, listDemos().length);
  assert.equal(DEMOS.some(d=>d.id==='futuro'),false);
  assert.throws(() => { DEMOS.push({ id: "x" }); });
});

test("Inicio > Documentos usa la lista de demos, no los .txt recientes", () => {
  assert.match(html, /function startDemoShortcuts\(/);
  assert.match(html, /function openStartDemo\(/);
  assert.match(html, /Win95Demos/);
  assert.match(html, /win95-demos-lib\.mjs\?v=\d{8}-[\w-]+/);
  assert.match(html, /if\(d\.action==='open-tab'\)\{ window\.open\(d\.url,'_blank','noopener'\); return; \}/);
  assert.match(html, /openBrowser\(\)/);
  assert.match(html, /brNavegar\(new URL\(d\.url, location\.href\)\.href\)/);
  assert.match(html, /function startDemoMatrix\(/);
  assert.match(html, /action==='demo-matrix'/);
  assert.match(html, /action==='demo-hackeo'/);
  const demosStart=html.indexOf('function showDemosSub(anchor){');
  const demosMenu=html.slice(demosStart,html.indexOf('\nfunction ',demosStart+1));
  assert.match(demosMenu,/startDemoShortcuts\(/);
  assert.match(html, /data-shortcut/);
  assert.match(html, /lnk-arr/);
  assert.doesNotMatch(html, /function startRecentDocs\(/);
  // el submenú de Documentos ya no recorre DOCS para listar .txt
  const docsBranch = html.match(/else if\(kind==='docs'\)\{[\s\S]*?else if\(kind==='settings'\)/);
  assert.ok(docsBranch, "rama docs de fillStartSub");
  assert.doesNotMatch(docsBranch[0], /startRecentDocs/);
  assert.doesNotMatch(docsBranch[0], /openDoc\(/);
  assert.match(docsBranch[0], /label:'Demos'[^}]*openSub:showDemosSub/);
  assert.match(docsBranch[0], /d\.openSub\(carp\)/);
  assert.doesNotMatch(docsBranch[0], /demos\.forEach/); // las demos ya no van sueltas (t1335u)
  assert.doesNotMatch(docsBranch[0], /Léeme\.txt/);
  assert.doesNotMatch(docsBranch[0], /Para las Leyendas/);
});

test("los .txt siguen en el sistema (escritorio / explorador / DOCS); no se borran", () => {
  assert.match(html, /doc-leyendas/);
  assert.match(html, /Para las Leyendas/);
  for (const name of TXT_STILL_IN_SYSTEM) {
    assert.match(html, new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const norms = join(root, "windows95/normas-del-consejo.txt");
  assert.equal(existsSync(norms), true);
});

test("iconos de acceso directo por proyecto existen y están cableados", () => {
  assert.equal(existsSync(join(root, "windows95/icons/demo-pan-16.png")), true);
  assert.equal(existsSync(join(root, "windows95/icons/demo-pan-32.png")), true);
  assert.equal(existsSync(join(root, "windows95/icons/admira-nube-16.png")), true);
  assert.equal(existsSync(join(root, "windows95/icons/lnkarr.png")), true);
  assert.match(html, /demoAdmira:'icons\/admira-nube-32\.png/);
  assert.match(html, /demoPan:'icons\/demo-pan-32\.png\?v=20261128-r345'/);
  assert.match(html, /demoMatrix:'icons\/demo-matrix-32\.png\?v=20261128-r356'/);
  assert.match(html, /demoAdmira:SV\(/);
  assert.match(html, /demoPan:SV\(/);
  assert.match(html, /demoMatrix:SV\(/);
  assert.equal(existsSync(join(root, "windows95/icons/demo-matrix-16.png")), true);
  assert.equal(existsSync(join(root, "windows95/icons/demo-matrix-32.png")), true);
});

test("el simulacro de PlayerSegmentado es Santa Rosa 19 y enlaza a Xtore/Philips07", () => {
  const page = readFileSync(join(root, "windows95/demo-zapatillas.html"), "utf8");
  assert.match(page, /Santa Rosa 19/);
  assert.doesNotMatch(page, /Montseny 19/);
  assert.match(page, /https:\/\/admira\.tv\/videoanalytics\/xtore\//);
  assert.match(page, /Philips07/);
  assert.match(page, /sin cámara/);
});

test('Pong Callao horario: acceso ES/EN a demo protegida',()=>{const d=demoById('pong-callao-hourly');assert.equal(d.url,'https://admira.tv/demo/pong-callao/');assert.equal(d.labelEn,'Pong Callao · hourly');assert.match(html,/d.labelEn/);});

test('Pong Callao horario abre en pestaña propia (admira.tv no admite iframe externo)', async () => {
  const d = listDemos().find(x => x.id === 'pong-callao-hourly');
  assert.equal(d.action, 'open-tab');
});

test('Stream Deck cola en la nube: demo propia detrás del login y fuera de sitemap', async () => {
  const d = listDemos().find(x => x.id === 'streamdeck-nube');
  assert.equal(d.url, '/windows95/demo-streamdeck-nube.html');
  assert.match(html, /d\.action==='demo-streamdeck-nube'/);
  const { readFileSync } = await import('node:fs');
  const page = readFileSync(new URL('./windows95/demo-streamdeck-nube.html', import.meta.url), 'utf8');
  assert.match(page, /noindex,nofollow/);
});
 test('gemelos verticales: acceso a demo privada de dos vistas',()=>{const d=demoById('gemelos-verticales-directo');assert.equal(d.url,'https://admira.tv/demo/gemelos-verticales/');assert.match(d.label,/Vertical twins/);assert.equal(d.action,'demo-gemelos-verticales');assert.match(html,/d.action==='demo-gemelos-verticales'\)\{ window.open\(d.url,'_blank','noopener'\)/);});
