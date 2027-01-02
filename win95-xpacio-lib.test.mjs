import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  XPACIO_LS_KEY, XPACIO_ID_NAVEGADOR, TIPOS_ELEMENTO, RUTA_DEFINICION, EJEMPLOS_PROXIMAMENTE,
  medirNavegador, orientacionDe, xpacioNavegador, textoResolucion, normalizarElemento, normalizarXpacio,
  cargarXpaciosExternos, esSeleccionable, listaXpacios, elegirActivo, leerElegido, guardarElegido, XPACIO_ID_PLANETA,
  resumenElemento, tooltipXpacio, svgXpacio,
} from "./win95-xpacio-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const almacen = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

test("medirNavegador lee viewport, dpr y pantalla, y tolera entornos sin datos", () => {
  assert.deepEqual(medirNavegador({ innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2, screen: { width: 2560, height: 1440 } }),
    { ancho: 1280, alto: 720, dpr: 2, pantallaAncho: 2560, pantallaAlto: 1440 });
  assert.deepEqual(medirNavegador({}), { ancho: 0, alto: 0, dpr: 1, pantallaAncho: 0, pantallaAlto: 0 });
  assert.deepEqual(medirNavegador(null), { ancho: 0, alto: 0, dpr: 1, pantallaAncho: 0, pantallaAlto: 0 });
});

test("el Xpacio por defecto es UNO: este navegador, con su resolución viva", () => {
  const x = xpacioNavegador({ ancho: 1440, alto: 900, dpr: 2, pantallaAncho: 2880, pantallaAlto: 1800 });
  assert.equal(x.id, XPACIO_ID_NAVEGADOR);
  assert.equal(x.origen, "predeterminado");
  assert.equal(x.elementos.length, 1);
  assert.equal(x.elementos[0].tipo, "pantalla");
  assert.equal(x.elementos[0].orientacion, "horizontal");
  assert.deepEqual(x.elementos[0].resolucion, { ancho: 1440, alto: 900, dpr: 2, pantallaAncho: 2880, pantallaAlto: 1800 });
  assert.equal(xpacioNavegador({ ancho: 400, alto: 800 }).elementos[0].orientacion, "vertical");
  assert.equal(orientacionDe(0, 0), null);
  assert.deepEqual(normalizarXpacio(x).elementos[0].resolucion.ancho, 1440, "el por defecto cumple su propio modelo");
});

test("textoResolucion y tooltip muestran nombre y resolución", () => {
  assert.equal(textoResolucion({ ancho: 1280, alto: 720 }), "1280×720");
  assert.equal(textoResolucion({ ancho: 1280, alto: 720, dpr: 2 }), "1280×720 @2x");
  assert.equal(textoResolucion(null), "sin resolución");
  assert.equal(tooltipXpacio(xpacioNavegador({ ancho: 1280, alto: 720 })), "XpaceOS: Este navegador · 1280×720");
  const dos = normalizarXpacio({ id: "dos", nombre: "Dos", elementos: [{ tipo: "pantalla" }, { tipo: "taza" }] });
  assert.equal(tooltipXpacio(dos), "XpaceOS: Dos · 2 elementos");
  assert.equal(resumenElemento(xpacioNavegador({ ancho: 800, alto: 600 }).elementos[0]), "Pantalla · 800×600 · horizontal");
});

test("normalizar: acepta tipos conocidos, texto «WxH» y rechaza lo inválido", () => {
  const e = normalizarElemento({ tipo: "MOVIL", nombre: " Mi <b>móvil</b> ", resolucion: "1080x2400" }, 0);
  assert.equal(e.tipo, "movil"); assert.equal(e.nombre, "Mi b móvil /b"); assert.equal(e.orientacion, "vertical");
  assert.deepEqual(e.resolucion, { ancho: 1080, alto: 2400 });
  assert.equal(normalizarElemento({ tipo: "taza" }, 1).resolucion, null);
  assert.equal(normalizarElemento({ tipo: "nave-espacial" }, 0), null);
  assert.equal(normalizarXpacio({ id: "Mal Id", nombre: "x", elementos: [{ tipo: "pantalla" }] }), null);
  assert.equal(normalizarXpacio({ id: "ok", nombre: "", elementos: [{ tipo: "pantalla" }] }), null);
  assert.equal(normalizarXpacio({ id: "ok", nombre: "x", elementos: [] }), null);
  assert.ok(TIPOS_ELEMENTO.includes("pantalla") && TIPOS_ELEMENTO.includes("taza") && TIPOS_ELEMENTO.includes("movil"));
});

test("el gancho de carga: sin cargador devuelve [] (ningún setup inventado); con cargador solo pasa lo válido", async () => {
  assert.deepEqual(await cargarXpaciosExternos(), []);
  assert.deepEqual(await cargarXpaciosExternos({}), []);
  assert.deepEqual(await cargarXpaciosExternos({ cargador: async () => { throw new Error("sin red"); } }), []);
  const ext = await cargarXpaciosExternos({ cargador: async () => ({ xpacios: [
    { id: "tres", nombre: "Tres", origen: "ainimation.studio", elementos: [{ tipo: "pantalla" }, { tipo: "pantalla" }, { tipo: "pantalla" }] },
    { id: XPACIO_ID_NAVEGADOR, nombre: "intruso", elementos: [{ tipo: "pantalla" }] },
    { id: "ej", nombre: "falso ejemplo", origen: "ejemplo", elementos: [{ tipo: "pantalla" }] },
    { id: "tres", nombre: "duplicado", elementos: [{ tipo: "pantalla" }] },
    { id: "roto", nombre: "roto", elementos: [] },
  ] }) });
  assert.deepEqual(ext.map((x) => x.id), ["tres"]);
  assert.deepEqual((await cargarXpaciosExternos({ cargador: () => [{ id: "a", nombre: "A", elementos: [{ tipo: "taza" }] }] })).map((x) => x.id), ["a"]);
});

test("lista y elección: el por defecto va primero, los ejemplos no se pueden elegir", () => {
  assert.ok(EJEMPLOS_PROXIMAMENTE.length >= 3);
  for (const x of EJEMPLOS_PROXIMAMENTE) {
    assert.equal(x.origen, "ejemplo"); assert.equal(esSeleccionable(x), false);
    for (const e of x.elementos) assert.equal(e.resolucion, null, "los ejemplos no inventan resoluciones");
  }
  const lista = listaXpacios({ ancho: 1000, alto: 700 }, [...EJEMPLOS_PROXIMAMENTE, { id: "tres", nombre: "Tres", origen: "ainimation.studio", elementos: [{ tipo: "pantalla" }] }]);
  assert.deepEqual(lista.map((x) => x.id), [XPACIO_ID_PLANETA, "foldphones", "mix", XPACIO_ID_NAVEGADOR, "custom", "tres"], "los ejemplos nunca entran en la lista elegible");
  assert.equal(elegirActivo(lista, "tres").id, "tres");
  assert.equal(elegirActivo(lista, "no-existe").id, XPACIO_ID_PLANETA, "sin elección válida, Planeta");
  assert.equal(elegirActivo(lista, "ejemplo-3-pantallas").id, XPACIO_ID_PLANETA);
  assert.equal(elegirActivo([], "x"), null);
});

test("XpaceOS: la clave antigua «admira-win95-xpacio» se migra a «admira-win95-xpaceos»", () => {
  const m = new Map([["admira-win95-xpacio", "tres"]]);
  const st = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  assert.equal(leerElegido(st), "tres");
  assert.equal(m.get(XPACIO_LS_KEY), "tres");
  assert.equal(m.has("admira-win95-xpacio"), false);
  assert.equal(XPACIO_LS_KEY, "admira-win95-xpaceos");
});

test("el id elegido se guarda y se lee de localStorage", () => {
  const ls = almacen();
  assert.equal(leerElegido(ls), XPACIO_ID_PLANETA, "sin elección guardada, Planeta es el inicial");
  assert.equal(guardarElegido(ls, "tres"), true);
  assert.equal(ls.getItem(XPACIO_LS_KEY), "tres");
  assert.equal(leerElegido(ls), "tres");
  assert.equal(guardarElegido(ls, "Id Malo"), false);
  assert.equal(leerElegido(null), XPACIO_ID_PLANETA);
  ls.setItem(XPACIO_LS_KEY, "<script>"); assert.equal(leerElegido(ls), XPACIO_ID_PLANETA);
  assert.equal(guardarElegido(ls, XPACIO_ID_NAVEGADOR), true);
  assert.equal(leerElegido(ls), XPACIO_ID_NAVEGADOR, "la elección de «Este navegador» se respeta");
});

test("svgXpacio dibuja un elemento por pieza y escapa el nombre", () => {
  const svg = svgXpacio(xpacioNavegador({ ancho: 1280, alto: 720 }));
  assert.match(svg, /^<svg /); assert.match(svg, />Pantalla</);
  const x = normalizarXpacio({ id: "m", nombre: 'a"<b>', elementos: [{ tipo: "pantalla" }, { tipo: "taza" }, { tipo: "movil" }] });
  const s2 = svgXpacio(x);
  assert.equal((s2.match(/<g transform/g) || []).length, 3);
  assert.ok(!s2.includes("<b>"));
});

test("windows95/index.html: icono de la bandeja, tooltip, ventana arrastrable y redimensionable, gancho y almacenamiento", () => {
  assert.match(html, /id="trayXpacio"[^>]*role="button"/);
  // Carlos (15:23): el icono del Xpacio usa el mismo dibujo de red que #trayNet (dos pantallas), siempre visible y con parpadeo aleatorio.
  const red = html.slice(html.indexOf('<span id="trayNet"'), html.indexOf('</svg>', html.indexOf('<span id="trayNet"')));
  const xp = html.slice(html.indexOf('<span id="trayXpacio"'), html.indexOf('</svg>', html.indexOf('<span id="trayXpacio"')));
  assert.ok(red.includes('class="s1"') && xp.includes(red.slice(red.indexOf('<svg'))), "el icono del Xpacio reutiliza el dibujo del icono de red");
  assert.match(html, /#trayXpacio\.tx \.s1,#trayXpacio\.rx \.s2\{fill:#3cff3c\}/);
  assert.match(html, /function xpParpadeoArrancar\(/);
  assert.match(html, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(html, /#trayXpacio\{display:none/);
  assert.match(html, /import \* as Win95Xpacio from '\/win95-xpacio-lib\.mjs/);
  assert.match(html, /window\.WIN95_XPACIOS_LOADER/);
  assert.match(html, /function openXpacio\(/);
  const ventana = html.slice(html.indexOf("function openXpacio("), html.indexOf("function wireXpacio("));
  assert.match(ventana, /makeDraggable\(/); assert.match(ventana, /attachResize\(w\)/); assert.match(ventana, /closeXpacio/);
  assert.match(ventana, /winToggleMax\(w\)/); assert.match(ventana, /addTask\('xpw'/);
  assert.match(html, /xpw:\{w:\d+,h:\d+\}/, "tamaño mínimo registrado en WIN_MIN");
  assert.match(html, /wireNet\(\); wireXpacio\(\);/);
  assert.equal(RUTA_DEFINICION, "ainimation.studio → Digital Twins");
});
