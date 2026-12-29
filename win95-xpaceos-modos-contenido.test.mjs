// XpaceOS: modos de contenido Normal (por defecto), Clonado y Extendido (Carlos, 28-12-2026 13:38).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as D from "./win95-xpaceos-lib.mjs";
import * as MC from "./win95-xpaceos-modos-contenido.mjs";
import { planoParaAdaptador } from "./win95-xpaceos-adaptador.mjs";

function almacen() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}
const g = (id, nombre, ancho, alto) => ({ id, nombre, tipo: "movil", resolucion: ancho ? { ancho, alto } : null });
const base = () => [g("iphone-duo-fisico", "iPhone Duo", 1280, 800), g("taza", "PlayerTaza", 32, 16)]
  .reduce((d, x) => D.anadirGemelo(d, x, []), D.disposicionInicial("navegador", { ancho: 1000, alto: 600 }));

test("por defecto el modo de contenido es normal al crear y al leer una disposición", () => {
  assert.equal(MC.modoContenidoDe(D.disposicionPlaneta()), "normal");
  assert.equal(MC.modoContenidoDe(base()), "normal");
  assert.equal(MC.modoContenidoDe(null), "normal");
  const s = almacen();
  D.guardarDisposicion(s, D.disposicionPlaneta());
  assert.equal(MC.modoContenidoDe(D.leerDisposicion(s, "planeta")), "normal");
  assert.equal(MC.modoContenidoDe(D.leerDisposicion(s, "navegador")), "normal");
  assert.match(MC.barraModoContenido(D.disposicionPlaneta()), /data-modo-contenido="normal" aria-pressed="true"/);
});

test("clonado y extendido se guardan por Xpacio y sobreviven a mover o renombrar pantallas", () => {
  const s = almacen();
  D.guardarDisposicion(s, MC.fijarModoContenido(D.disposicionPlaneta(), "extendido"));
  D.guardarDisposicion(s, base());
  assert.equal(MC.modoContenidoDe(D.leerDisposicion(s, "planeta")), "extendido");
  assert.equal(MC.modoContenidoDe(D.leerDisposicion(s, "navegador")), "normal", "cada Xpacio guarda su propio modo");
  let p = D.leerDisposicion(s, "planeta");
  p = D.mover(p, "planeta-admiranext03", p.elementos.find((e) => e.id === "planeta-admiranext03").x + 5, 430, 0);
  D.guardarDisposicion(s, p);
  assert.equal(MC.modoContenidoDe(D.leerDisposicion(s, "planeta")), "extendido");
  D.guardarDisposicion(s, MC.fijarModoContenido(D.leerDisposicion(s, "planeta"), "clonado"));
  assert.equal(MC.modoContenidoDe(D.leerDisposicion(s, "planeta")), "clonado");
  D.guardarDisposicion(s, MC.fijarModoContenido(D.leerDisposicion(s, "planeta"), "normal"));
  assert.equal(MC.modoContenidoDe(D.leerDisposicion(s, "planeta")), "normal");
  assert.equal(JSON.parse(s.getItem("admira-win95-xpaceos-disposicion:planeta")).modoContenido, undefined, "normal no ocupa sitio");
});

test("un modo inválido guardado o pedido vuelve a normal", () => {
  for (const malo of ["SINCRO", "Clonado", "", 3, null, {}, "extendido "]) assert.equal(MC.normalizarModoContenido(malo), "normal");
  const s = almacen();
  D.guardarDisposicion(s, D.disposicionPlaneta());
  const j = JSON.parse(s.getItem("admira-win95-xpaceos-disposicion:planeta"));
  j.modoContenido = "mosaico";
  s.setItem("admira-win95-xpaceos-disposicion:planeta", JSON.stringify(j));
  assert.equal(D.leerDisposicion(s, "planeta").modoContenido, undefined);
  assert.equal(MC.modoContenidoDe(D.leerDisposicion(s, "planeta")), "normal");
  assert.equal(MC.modoContenidoDe(MC.fijarModoContenido(D.disposicionPlaneta(), "raro")), "normal");
});

test("objetivo: la selección con Ctrl de 2 o más; con una o ninguna, todo el Xpacio", () => {
  const d = D.disposicionPlaneta();
  assert.equal(MC.objetivoContenido(d, []).ids.length, 10);
  assert.equal(MC.objetivoContenido(d, ["planeta-admiranext01"]).grupo, false);
  const o = MC.objetivoContenido(d, ["planeta-admiranext04-b", "planeta-admiranext02-a", "no-existe", "planeta-admiranext04-b"]);
  assert.deepEqual(o, { ids: ["planeta-admiranext02-a", "planeta-admiranext04-b"], grupo: true });
});

test("extendido: regiones normalizadas exactas sobre pantallas de distintas proporciones y alturas", () => {
  // Tres pantallas: A 0,0 100×50 · B 100,0 100×50 · C vertical 50,50 40×100 (debajo, entre A y B)
  const d = { xpace: "prueba", elementos: [
    { id: "a", x: 0, y: 0, ancho: 100, alto: 50 },
    { id: "b", x: 100, y: 0, ancho: 100, alto: 50 },
    { id: "c", x: 50, y: 50, ancho: 40, alto: 100 },
  ] };
  const todo = MC.regionesExtendido(d);
  assert.deepEqual(todo.envolvente, { x: 0, y: 0, w: 200, h: 150 });
  assert.deepEqual(todo.regiones.a, { u0: 0, v0: 0, u1: 0.5, v1: 0.3333 });
  assert.deepEqual(todo.regiones.b, { u0: 0.5, v0: 0, u1: 1, v1: 0.3333 });
  assert.deepEqual(todo.regiones.c, { u0: 0.25, v0: 0.3333, u1: 0.45, v1: 1 });
  // Selección múltiple con Ctrl de A y C: la envolvente es solo la de esas dos.
  const r = MC.repartoContenido({ ...d, modoContenido: "extendido" }, ["a", "c"]);
  assert.deepEqual(r.objetivo, ["a", "c"]);
  assert.deepEqual(r.envolvente, { x: 0, y: 0, w: 100, h: 150 });
  assert.deepEqual(r.regiones.a, { u0: 0, v0: 0, u1: 1, v1: 0.3333 });
  assert.deepEqual(r.regiones.c, { u0: 0.5, v0: 0.3333, u1: 0.9, v1: 1 });
  assert.equal(r.regiones.b, undefined);
  assert.equal(MC.etiquetaPantalla(r, "c"), "Extendido 50–90% × 33–100%");
  assert.equal(MC.etiquetaPantalla(r, "b"), "");
});

test("extendido en Planeta usa la posición real de cada monitor sobre la foto", () => {
  const d = { ...D.disposicionPlaneta(), modoContenido: "extendido" };
  const r = MC.repartoContenido(d, ["planeta-admiranext02-a", "planeta-admiranext02-b"]);
  const a = d.elementos.find((e) => e.id === "planeta-admiranext02-a"), b = d.elementos.find((e) => e.id === "planeta-admiranext02-b");
  const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), x1 = Math.max(a.x + a.ancho, b.x + b.ancho), y1 = Math.max(a.y + a.alto, b.y + b.alto);
  const rd = (n) => Math.round(n * 10000) / 10000;
  assert.deepEqual(r.regiones["planeta-admiranext02-a"], { u0: rd((a.x - x0) / (x1 - x0)), v0: rd((a.y - y0) / (y1 - y0)), u1: rd((a.x + a.ancho - x0) / (x1 - x0)), v1: rd((a.y + a.alto - y0) / (y1 - y0)) });
  assert.equal(r.regiones["planeta-admiranext02-b"].u1, 1);
});

test("barra de estado: dice el modo y a cuántas pantallas aplica", () => {
  const d = D.disposicionPlaneta();
  assert.equal(MC.textoModoContenido(d), "Modo de contenido: Normal · cada pantalla, su propio contenido");
  assert.equal(MC.textoModoContenido({ ...d, modoContenido: "clonado" }), "Modo de contenido: Clonado (10 pantallas del Xpacio)");
  assert.equal(MC.textoModoContenido({ ...d, modoContenido: "clonado" }, ["planeta-admiranext01"]), "Modo de contenido: Clonado (10 pantallas del Xpacio)");
  assert.equal(MC.textoModoContenido({ ...d, modoContenido: "extendido" }, ["planeta-admiranext01", "planeta-admiranext03", "planeta-admiranext05"]), "Modo de contenido: Extendido (3 pantallas del grupo seleccionado, repartido según su posición)");
});

test("botones Normal, Clonado y Extendido con aria-pressed en la barra de XpaceOS, también en Planeta", () => {
  const ui = readFileSync(new URL("./win95-xpaceos-ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /MC\.barraModoContenido\(d\)/);
  assert.doesNotMatch(ui, /!planeta \? MC\.barraModoContenido/, "visibles también en Planeta");
  assert.match(ui, /guardar\(ctx, MC\.fijarModoContenido\(disposicion\(ctx\), modo\)\)/);
  assert.match(ui, /planoParaAdaptador\(disposicion\(ctx\),ctx\.activo\.nombre,seleccionadas\(\),disponibilidadActual\(disposicion\(ctx\)\)\)/);
  const html = MC.barraModoContenido({ modoContenido: "clonado" });
  for (const [k, t] of [["normal", "Normal"], ["clonado", "Clonado"], ["extendido", "Extendido"]]) {
    assert.match(html, new RegExp('data-modo-contenido="' + k + '" aria-pressed="' + (k === "clonado") + '"[^>]*>' + t + "<"));
  }
  const css = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(css, /#xpw \.xo-modocont-estado/);
});

test("el Adaptador recibe modoContenido y, en extendido, la región de cada pantalla", () => {
  const d = base();
  assert.equal(planoParaAdaptador(d).modoContenido, "normal");
  assert.equal(planoParaAdaptador(d).objetivoContenido, undefined);
  const clon = planoParaAdaptador({ ...d, modoContenido: "clonado" });
  assert.equal(clon.modoContenido, "clonado");
  assert.deepEqual(clon.objetivoContenido, d.elementos.map((e) => e.id));
  assert.ok(clon.pantallas.every((p) => p.region === undefined));
  const ids = [d.elementos[0].id, d.elementos[1].id];
  const ext = planoParaAdaptador({ ...d, modoContenido: "extendido" }, "", ids);
  assert.equal(ext.modoContenido, "extendido");
  assert.deepEqual(ext.objetivoContenido, ids);
  const esperado = MC.regionesExtendido(d, ids);
  for (const p of ext.pantallas) {
    if (ids.includes(p.id)) assert.deepEqual(p.region, esperado.regiones[p.id]); else assert.equal(p.region, undefined);
  }
  assert.deepEqual(ext.envolventeContenido, esperado.envolvente);
  // Ida y vuelta por el fragmento del enlace
  const json = JSON.parse(Buffer.from(JSON.stringify(ext)).toString("utf8"));
  assert.equal(json.modoContenido, "extendido");
});
