import "./tools/canales-pruebas.mjs";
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
  assert.equal(g("samsung-fold").nombre, "Samsung Galaxy Z Fold 8");
  assert.deepEqual(g("samsung-fold").resolucion, { ancho: 2256, alto: 2504 });
  assert.deepEqual(g("samsung-fold").pantallas, {
    abierto: { ancho: 2256, alto: 2504 },
    cerrado: { ancho: 1080, alto: 2520 },
  });
  assert.equal(copia.catalogo.objects.find((o) => o.id === "samsung-fold").deviceModel, "SM-F976B");
  assert.equal(g("galaxy-z-fold5").pantallas, undefined);
  assert.deepEqual(g("apple-watch-ultra").resolucion, { ancho: 410, alto: 502 });
  assert.equal(g("apple-watch-ultra").tipo, "reloj");
  assert.deepEqual(g("galleon-100").resolucion, { ancho: 720, alto: 384 }, "la LCD del Galleon");
  for (const id of ["stream-deck", "admiranext01", "admiranext05"]) assert.equal(g(id).resolucion, null, id);
  assert.equal(g("taza").tipo, "taza");
  assert.equal(g("trio").tipo, "grupo");
  assert.deepEqual(g("trio").dispositivos, ["apple-watch-ultra", "iphone-pro-max", "samsung-fold"]);
  // cada resolución sale del objeto original
  for (const o of copia.catalogo.objects) {
    const x = g(o.id); if (!x.resolucion) continue;
    if (o.id==="taza" && !o.screen) { assert.deepEqual(x.resolucion,{ancho:32,alto:16},"GIF del player"); continue; }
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

test("configuración básica: este navegador + iPhone Duo + Samsung Galaxy Z Fold 8, pegados y alineados abajo", () => {
  const { disp, faltan } = D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos);
  assert.deepEqual(faltan, []);
  assert.deepEqual(disp.elementos.map((e) => e.id), ["navegador-0", "g-iphone-duo-fisico", "g-samsung-fold"]);
  const [m, duo, fold] = disp.elementos;
  assert.equal(m.principal, true);
  assert.equal(duo.x, 1280); assert.equal(duo.y + 800, 800);
  assert.equal(fold.x, 2560); assert.equal(fold.y + 2504, 800);
  assert.ok(!disp.elementos.some((a) => disp.elementos.some((b) => a !== b && D.solapan(a, b))));
  assert.deepEqual(D.configuracionBasica({ ancho: 1, alto: 1 }, []).faltan, D.BASICA_GEMELOS);
});

test("imán de bordes y no solapar", () => {
  let d = D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos).disp;
  // soltar el Fold a la izquierda del monitor, casi enrasado arriba
  const r = D.mover(d, "g-samsung-fold", -2251, 7, 20);
  assert.equal(r.ok, true);
  const f = r.elementos.find((e) => e.id === "g-samsung-fold");
  assert.deepEqual([f.x, f.y], [-2256, 0]);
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
  assert.deepEqual(taza.resolucion, {ancho:32,alto:16}); assert.equal(D.tamano(taza).desconocido, false);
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

test("Fold 8: cambia de panel sin girar, se recuerda por Xpace y respeta el principal", () => {
  const modelo = g("samsung-fold"), id = "g-samsung-fold", ls = almacen();
  const medida = { ancho: 1280, alto: 800 };
  const inicial = D.configuracionBasica(medida, cat.gemelos).disp;
  assert.equal(inicial.elementos[2].estadoFold, "abierto");
  const d = D.cambiarFold(D.marcarPrincipal(inicial, id), id, "cerrado", modelo);
  const f = d.elementos[2];
  assert.equal(f.estadoFold, "cerrado");
  assert.equal(f.principal, true);
  assert.deepEqual(D.tamano(f), { w: 1080, h: 2520, desconocido: false });
  assert.equal(f.y + 2520, 800);
  assert.equal(D.cambiarFold(d, id, "medio", modelo), d);
  assert.equal(D.cambiarFold(d, "g-iphone-duo-fisico", "cerrado", modelo), d);
  D.guardarDisposicion(ls, d);
  const leida = D.conNavegadorVivo(D.leerDisposicion(ls, "navegador"), medida);
  assert.equal(D.sincronizarFold(leida, modelo), leida);
  assert.deepEqual(leida.elementos[2], f);
  assert.equal(D.leerDisposicion(ls, "otro"), null);
  const abierto = D.cambiarFold(D.girar(leida, id), id, "abierto", modelo);
  assert.deepEqual(D.tamano(abierto.elementos[2]), { w: 2504, h: 2256, desconocido: false });
  assert.equal(abierto.elementos[2].rot, 90);
});

test("abrir un Fold junto a otro elemento no lo pisa ni cambia el estado del otro Fold", () => {
  const modelo = g("samsung-fold"), id = "g-samsung-fold";
  const inicial = D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos).disp;
  const d = D.anadirGemelo(D.cambiarFold(inicial, id, "cerrado", modelo), modelo);
  const dos = D.cambiarFold(d, id + "-2", "cerrado", modelo);
  const nuevo = D.cambiarFold(dos, id, "abierto", modelo);
  assert.deepEqual(nuevo.elementos[3], dos.elementos[3]);
  assert.equal(nuevo.elementos[3].estadoFold, "cerrado");
  assert.ok(!nuevo.elementos.some((a) => nuevo.elementos.some((b) => a !== b && D.solapan(a, b))));
});

test("al recuperar un Fold antiguo se corrige la señal de vídeo sin perder tamaños personalizados", () => {
  const modelo = g("samsung-fold");
  const d = D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos).disp;
  const f = d.elementos[2];
  delete f.estadoFold;
  Object.assign(f, { nombre: "Samsung Galaxy Fold", resolucion: { ancho: 1080, alto: 960 }, y: -160 });
  const corregido = D.sincronizarFold(d, modelo).elementos[2];
  assert.equal(corregido.nombre, modelo.nombre);
  assert.equal(corregido.estadoFold, "abierto");
  assert.deepEqual(corregido.resolucion, modelo.pantallas.abierto);
  assert.equal(corregido.y + 2504, 800);
  const manual = D.fijarResolucion(d, f.id, 600, 900);
  assert.deepEqual(D.sincronizarFold(manual, modelo).elementos[2].resolucion, { ancho: 600, alto: 900 });
});

test("la copia completa un catálogo vivo con el Fold antiguo sin sustituir el resto", async () => {
  const viejo = { objects: [
    { id: "samsung-fold", name: "Samsung Galaxy Fold", screen: { width: 1080, height: 960 } },
    { id: "otro", name: "Solo en vivo" }
  ] };
  const parcial = D.normalizarCatalogo(viejo).gemelos[0];
  assert.equal(parcial.resolucion, null);
  assert.equal(parcial.pantallas, undefined);
  const mixto = await D.cargarGemelos(async (url) => ({ ok: true, json: async () => url === D.GEMELOS_URL ? viejo : copia }));
  assert.equal(mixto.fuente, "mixta");
  assert.equal(mixto.gemelos.length, 2);
  assert.ok(mixto.gemelos.some((x) => x.id === "otro"));
  assert.deepEqual(mixto.gemelos.find((x) => x.id === "samsung-fold"), g("samsung-fold"));
});

test("la ventana selecciona el Fold al cargar la básica y guarda el panel elegido", async (t) => {
  const U = await import("./win95-xpaceos-ui.mjs");
  const ctx = { activo: { id: "navegador" }, lista: [], storage: almacen(), medida: { ancho: 1280, alto: 800 },
    fetch: async () => ({ ok: true, json: async () => copia.catalogo }) };
  // DOM mínimo para probar los eventos de la ventana sin navegador ni dependencias.
  const acciones = new Map();
  const control = (selector) => ({
    style: {}, setAttribute() {}, appendChild() {}, remove() {}, focus() {},
    querySelector: control, querySelectorAll: () => [],
    addEventListener: (evento, fn) => acciones.set(selector + " " + evento, fn),
  });
  const doc = globalThis.document;
  globalThis.document = { createElement: control };
  t.after(() => { if (doc) globalThis.document = doc; else delete globalThis.document; });
  const cuerpo = control("body");
  U.pintar(cuerpo, ctx);
  await acciones.get('[data-xo="basica"] click')();
  assert.match(cuerpo.innerHTML, /value="abierto" selected>Abierto · interior · 2256×2504/);
  assert.match(cuerpo.innerHTML, /value="cerrado">Cerrado · exterior · 1080×2520/);
  acciones.get('[data-xo="panel"] change')({ target: { value: "cerrado" } });
  assert.match(cuerpo.innerHTML, /value="cerrado" selected>Cerrado · exterior/);
  assert.equal(D.leerDisposicion(ctx.storage, "navegador").elementos[2].estadoFold, "cerrado");
  acciones.get('[data-xo="panel"] change')({ target: { value: "abierto" } });
  assert.equal(D.leerDisposicion(ctx.storage, "navegador").elementos[2].estadoFold, "abierto");
});

test("si la fuente viva no responde, se cancela y la copia de Win95 recibe la sesión del mismo origen", async () => {
  const llamadas = [];
  const cat = await D.cargarGemelos(async (url, opts) => {
    llamadas.push([url, opts.credentials]);
    if (url === D.GEMELOS_URL) {
      return new Promise((_, reject) => opts.signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true }));
    }
    return { ok: opts.credentials === "same-origin", json: async () => copia };
  }, { timeoutMs: 20 });
  assert.deepEqual(llamadas, [[D.GEMELOS_URL, "omit"], [D.GEMELOS_COPIA_URL, "same-origin"]]);
  assert.equal(cat.fuente, "copia");
  assert.deepEqual(D.configuracionBasica({ ancho: 1280, alto: 800 }, cat.gemelos).faltan, []);
  assert.deepEqual(cat.gemelos.find((x) => x.id === "samsung-fold").pantallas, g("samsung-fold").pantallas);
});
