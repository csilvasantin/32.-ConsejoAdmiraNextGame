import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const leer = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const js = leer("./assets/aviso-version-cambios.js");
const window = {};
vm.runInNewContext(js, { window, document: {} });
const api = window.__admiraAvisoCambios;
const v = (n) => "v.31.12.2026.r" + n + ".12:00";
const lista = [871, 870, 869, 868, 867, 866].map((n) => ({ version: v(n), novedades: ["Cambio " + n] }));
const numeros = (xs) => Array.from(xs, (r) => Number(/\.r(\d+)\./.exec(r.version)[1]));

test("resalta la versión nueva y todas las intermedias, sin marcar la versión de la pestaña", () => {
  assert.deepEqual(numeros(api.nuevas(lista, { desde: v(867), hasta: v(870) })), [870, 869, 868]);
  assert.deepEqual(numeros(api.nuevas(lista, { desde: v(869), hasta: v(870) })), [870]);
  assert.deepEqual(numeros(api.nuevas(lista, { desde: v(870), hasta: v(870) })), []);
});

test("si falta la versión de la pestaña o se vuelve atrás, solo marca la anunciada", () => {
  assert.deepEqual(numeros(api.nuevas(lista, { desde: "", hasta: v(870) })), [870]);
  assert.deepEqual(numeros(api.nuevas(lista, { desde: v(870), hasta: v(868) })), [868]);
});

test("el resumen del aviso se recorta y conserva los textos cortos", () => {
  assert.equal(api.resumen(["Uno", "Dos"]), "Uno; Dos");
  const largo = api.resumen(["palabra ".repeat(60)]);
  assert.ok(largo.length <= 150);
  assert.ok(largo.endsWith("…"));
});

test("Win95 carga el registro existente y las demás páginas usan un panel sin ruta pública", () => {
  const html = leer("./windows95/index.html");
  const idx = leer("./index.html");
  assert.match(html, /<script src="\/assets\/aviso-version-cambios\.js\?v=[^"]+"><\/script>/);
  assert.match(html, /window\.__win95AbrirCambiosAviso/);
  assert.ok(html.indexOf("/assets/aviso-version-cambios.js") < html.indexOf("/assets/aviso-version-win95.js"));
  assert.ok(idx.indexOf("assets/aviso-version-cambios.js") < idx.indexOf("assets/aviso-version.js"));
  assert.doesNotMatch(js, /innerHTML|cursor\s*:\s*none/);
  assert.equal((js.match(/location\.reload/g) || []).length, 1);
  assert.match(js.slice(js.indexOf("function botonActualizar()"), js.indexOf("window.__admiraAvisoCambios = {")), /location\.reload/);
  assert.doesNotMatch(js, /Ver cambios/);
  assert.match(js, /admira-avc-nov/);

  let abierto = null;
  const w = { __win95AbrirCambiosAviso(info) { abierto = info; } };
  vm.runInNewContext(js, { window: w, document: { getElementById: (id) => id === "helpw" ? {} : null } });
  const info = { desde: v(867), hasta: v(870) };
  w.__admiraAvisoCambios.abrir(info);
  assert.equal(abierto, info);

  const hijo = { parent: w };
  vm.runInNewContext(js, {
    window: hijo,
    document: { getElementById: () => null }
  });
  // El padre real también necesita su documento.
  w.document = { getElementById: (id) => id === "helpw" ? {} : null };
  abierto = null;
  hijo.__admiraAvisoCambios.abrir(info);
  assert.equal(abierto, info);
});

test("todas las variantes usan la versión como único enlace al registro", () => {
  const html = leer("./windows95/index.html");
  const mail = html.slice(html.indexOf("function avisoSelloNuevo()"), html.indexOf("setTimeout(avisoSelloNuevo, 800)"));
  for (const src of [leer("./assets/aviso-version.js"), leer("./assets/aviso-version-win95.js"), leer("./yk-frame.js"), mail]) {
    assert.match(src, /enlaceVersion\(/);
    assert.match(src, /novedadesAviso\(/);
    assert.doesNotMatch(src, /admiraAvisoCambios\.anadir\(|api\.anadir\(/);
  }
});
