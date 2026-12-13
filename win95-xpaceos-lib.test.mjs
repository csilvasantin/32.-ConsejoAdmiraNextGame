import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as D from "./win95-xpaceos-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const copia = JSON.parse(readFileSync(join(raiz, "windows95/xpaceos-gemelos-copia.json"), "utf8"));
const ui = readFileSync(join(raiz, "win95-xpaceos-ui.mjs"), "utf8");
const almacen = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const cat = D.normalizarCatalogo(copia, "copia");
const g = (id) => cat.gemelos.find((x) => x.id === id);

test("la copia de los gemelos dice su origen y es el catálogo de ainimation.studio", () => {
  assert.equal(copia.origen.fuente, D.GEMELOS_URL);
  assert.equal(D.GEMELOS_URL, "https://www.ainimation.studio/digital-twins/catalogue.json");
  assert.match(copia.origen.repo, /csilvasantin\/ainimation/);
  assert.equal(copia.catalogo.count, copia.catalogo.objects.length);
  assert.equal(cat.actualizado, copia.catalogo.updated);
  assert.ok(cat.gemelos.length >= 13);
});

test("los gemelos llevan la resolución del catálogo tal cual; sin ella, null (nunca inventada)", () => {
  assert.deepEqual(g("iphone-duo-fisico").resolucion, { ancho: 1280, alto: 800 });
  assert.equal(g("iphone-duo-fisico").nombre, "iPhone Duo");
  assert.deepEqual(g("samsung-fold").resolucion, { ancho: 1080, alto: 960 });
  assert.deepEqual(g("apple-watch-ultra").resolucion, { ancho: 410, alto: 502 });
  assert.equal(g("apple-watch-ultra").tipo, "reloj");
  assert.deepEqual(g("galleon-100").resolucion, { ancho: 720, alto: 384 }, "la LCD del Galleon");
  for (const id of ["taza", "stream-deck", "admiranext01", "admiranext05"]) assert.equal(g(id).resolucion, null, id);
  assert.equal(g("taza").tipo, "taza");
  assert.equal(g("trio").tipo, "grupo");
  assert.deepEqual(g("trio").dispositivos, ["apple-watch-ultra", "iphone-pro-max", "samsung-fold"]);
  // cada resolución sale del objeto original
  for (const o of copia.catalogo.objects) {
    const x = g(o.id); if (!x.resolucion) continue;
    const s = o.screen; const w = s.width || s.lcd[0], h = s.height || s.lcd[1];
    assert.deepEqual(x.resolucion, { ancho: w, alto: h }, o.id);
  }
});

test("cargarGemelos: fuente viva primero, luego la copia, y nunca lanza", async () => {
  const llamadas = [];
  const okVivo = async (u) => { llamadas.push(u); return { ok: true, json: async () => copia.catalogo }; };
  assert.equal((await D.cargarGemelos(okVivo)).fuente, "vivo");
  assert.equal(llamadas[0], D.GEMELOS_URL);
  const caeVivo = async (u) => { if (u === D.GEMELOS_URL) throw new Error("CORS"); return { ok: true, json: async () => copia }; };
  assert.equal((await D.cargarGemelos(caeVivo)).fuente, "copia");
  const nada = await D.cargarGemelos(async () => ({ ok: false }));
  assert.deepEqual(nada, { gemelos: [], actualizado: "", fuente: "ninguna" });
});

test("configuración básica: este navegador + iPhone Duo + Samsung Fold, pegados y alineados abajo", () => {
  const { disp, faltan } = D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos);
  assert.deepEqual(faltan, []);
  assert.deepEqual(disp.elementos.map((e) => e.id), ["navegador-0", "g-iphone-duo-fisico", "g-samsung-fold"]);
  const [m, duo, fold] = disp.elementos;
  assert.equal(m.principal, true);
  assert.equal(duo.x, 1280); assert.equal(duo.y + 800, 800);
  assert.equal(fold.x, 2560); assert.equal(fold.y + 960, 800);
  assert.ok(!disp.elementos.some((a) => disp.elementos.some((b) => a !== b && D.solapan(a, b))));
  assert.deepEqual(D.configuracionBasica({ ancho: 1, alto: 1 }, []).faltan, D.BASICA_GEMELOS);
});

test("imán de bordes y no solapar", () => {
  let d = D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos).disp;
  // soltar el Fold a la izquierda del monitor, casi enrasado arriba
  const r = D.mover(d, "g-samsung-fold", -1075, 7, 20);
  assert.equal(r.ok, true);
  const f = r.elementos.find((e) => e.id === "g-samsung-fold");
  assert.deepEqual([f.x, f.y], [-1080, 0]);
  // encima del monitor: no se mueve
  assert.equal(D.mover(d, "g-samsung-fold", 100, 100, 5).ok, false);
});

test("girar, principal, quitar, resolución a mano y numeración", () => {
  let d = D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos).disp;
  d = D.girar(d, "g-iphone-duo-fisico");
  const duo = d.elementos.find((e) => e.id === "g-iphone-duo-fisico");
  assert.equal(duo.rot, 90); assert.deepEqual(D.tamano(duo), { w: 800, h: 1280, desconocido: false });
  assert.equal(D.orientacionD(duo), "vertical");
  assert.ok(!d.elementos.some((a) => d.elementos.some((b) => a !== b && D.solapan(a, b))), "al girar no se pisan");
  d = D.marcarPrincipal(d, "g-samsung-fold");
  assert.deepEqual(d.elementos.filter((e) => e.principal).map((e) => e.id), ["g-samsung-fold"]);
  assert.equal(D.numerar(d.elementos)["g-samsung-fold"], 1);
  assert.equal(D.quitar(d, "navegador-0"), d, "este navegador no se quita");
  d = D.quitar(d, "g-samsung-fold");
  assert.equal(d.elementos.filter((e) => e.principal).length, 1);
  d = D.anadirGemelo(d, g("taza"), cat.gemelos);
  const taza = d.elementos.find((e) => e.gemelo === "taza");
  assert.equal(taza.resolucion, null); assert.equal(D.tamano(taza).desconocido, true);
  d = D.fijarResolucion(d, taza.id, 240, 240);
  assert.deepEqual(d.elementos.find((e) => e.id === taza.id).resolucion, { ancho: 240, alto: 240 });
  d = D.anadirGemelo(d, g("trio"), cat.gemelos);
  assert.ok(["g-apple-watch-ultra", "g-iphone-pro-max", "g-samsung-fold"].every((id) => d.elementos.some((e) => e.id === id)), "el Trío añade sus tres aparatos");
});

test("la disposición se guarda por Xpace sin la resolución viva del navegador y se lee limpia", () => {
  const ls = almacen();
  const d = D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos).disp;
  assert.equal(D.guardarDisposicion(ls, d), true);
  const crudo = JSON.parse(ls.m.get(D.DISPOSICION_LS_PREFIJO + "navegador"));
  assert.equal(crudo.elementos[0].resolucion, null);
  const leida = D.conNavegadorVivo(D.leerDisposicion(ls, "navegador"), { ancho: 1440, alto: 900 });
  assert.deepEqual(leida.elementos[0].resolucion, { ancho: 1440, alto: 900 });
  assert.equal(leida.elementos.length, 3);
  ls.setItem(D.DISPOSICION_LS_PREFIJO + "x", "{malo");
  assert.equal(D.leerDisposicion(ls, "x"), null);
});

test("escalaPara encaja todo en el área", () => {
  const d = D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos).disp;
  const e = D.escalaPara(d.elementos, 500, 200, 10);
  const c = D.cajaTotal(d.elementos);
  assert.ok(c.w * e.k <= 480 + 1e-6 && c.h * e.k <= 180 + 1e-6);
});

test("windows95/index.html: XpaceOS en Programas, títulos XpaceOS y el módulo de la disposición", () => {
  assert.match(html, /\{id:'xpaceos',ico:'xpacio',label:'XpaceOS',fn:function\(\)\{ openXpacio\(\); \}\}/);
  assert.match(html, /<span class="t">XpaceOS<\/span>/);
  assert.match(html, /addTask\('xpw','XpaceOS'/);
  assert.doesNotMatch(html, /addTask\('xpw','Xpacio'/);
  assert.match(html, /import \* as Win95XpaceOSUI from '\/win95-xpaceos-ui\.mjs/);
  assert.match(html, /#xpw \.xo-bar \.btn\{[^}]*white-space:nowrap/);
  assert.match(ui, /Configuración básica/); assert.match(ui, /Añadir elemento…/);
  assert.doesNotMatch(ui, /text-overflow|…<\/span>/, "sin rótulos cortados con «…»");
});
