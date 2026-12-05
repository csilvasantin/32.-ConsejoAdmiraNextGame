// Pruebas de assets/xpaceos/xpaceos-skins.js: órdenes de Ejecutar, persistencia y URL (sin navegador).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function entorno(href = "https://www.admira.live/windows95/", guardado = {}) {
  const clases = new Set();
  const store = { ...guardado };
  const url = new URL(href);
  const doc = {
    documentElement: { classList: { add: (...c) => c.forEach((x) => clases.add(x)), remove: (...c) => c.forEach((x) => clases.delete(x)), toggle: (c, on) => (on ? clases.add(c) : clases.delete(c)), contains: (c) => clases.has(c) }, setAttribute() {}, removeAttribute() {} },
    readyState: "complete", head: { appendChild() {} }, body: null, title: "t",
    getElementById: () => null, createElement: () => ({}), querySelector: () => null, querySelectorAll: () => ({ forEach() {} }),
    addEventListener() {}, write() {},
  };
  const win = {
    document: doc, location: { href, pathname: url.pathname }, history: { replaceState: (_s, _t, u) => { win.location.href = new URL(u, href).href; } },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), performance: { now: () => 0 },
    fetch: () => Promise.reject(new Error("sin red")),
  };
  win.window = win;
  vm.runInNewContext(readFileSync(new URL("./assets/xpaceos/xpaceos-skins.js", import.meta.url), "utf8"), { ...win, window: win, URL, console, clearInterval, setInterval });
  return { win, clases, store };
}

test("parseCommand: con/sin barra, mayúsculas y alias", () => {
  const { win } = entorno();
  const p = win.XpaceOS.parseCommand;
  assert.equal(p("/win95"), "win95"); assert.equal(p("/GENERICO"), "generico"); assert.equal(p("XpaceOS"), "xpaceos");
  assert.equal(p("/Matrix"), "matrix"); assert.equal(p("genérico"), "generico"); assert.equal(p("skin xpaceos"), "xpaceos");
  assert.equal(p("clasico"), "win95"); assert.equal(p("matrix off"), null); assert.equal(p("demo"), null); assert.equal(p(""), null);
});

test("por defecto win95: sin clases ni persistencia", () => {
  const { win, clases } = entorno();
  assert.equal(win.XpaceOS.current(), "win95");
  assert.equal(clases.size, 0);
});

test("set guarda la skin y pone las clases; volver a win95 las quita", () => {
  const { win, clases, store } = entorno();
  assert.equal(win.XpaceOS.set("xpaceos").ok, true);
  assert.equal(store["admira-xpaceos-skin"], "xpaceos"); assert.ok(clases.has("skin-core") && clases.has("skin-xpaceos"));
  win.XpaceOS.set("generico"); assert.ok(clases.has("skin-generico") && !clases.has("skin-xpaceos"));
  win.XpaceOS.set("win95"); assert.ok(!clases.has("skin-core")); assert.equal(store["admira-xpaceos-skin"], "win95");
  assert.equal(win.XpaceOS.set("otra").ok, false);
});

test("arranque: ?skin= manda sobre lo guardado y no lo sobrescribe; guardado se respeta", () => {
  let e = entorno("https://www.admira.live/windows95/?skin=generico", { "admira-xpaceos-skin": "xpaceos" });
  assert.equal(e.win.XpaceOS.current(), "generico"); assert.equal(e.store["admira-xpaceos-skin"], "xpaceos");
  e = entorno("https://www.admira.live/windows95/", { "admira-xpaceos-skin": "xpaceos" });
  assert.equal(e.win.XpaceOS.current(), "xpaceos");
  e = entorno("https://www.admira.live/windows95/?tema=xpaceos");
  assert.equal(e.win.XpaceOS.current(), "xpaceos");
});

test("matrix guardado o por ?skin=: deja ?tema=matrix para el arranque Matrix existente", () => {
  let e = entorno("https://www.admira.live/windows95/", { "admira-xpaceos-skin": "matrix" });
  assert.match(e.win.location.href, /tema=matrix/);
  e = entorno("https://www.admira.live/windows95/?skin=matrix");
  assert.match(e.win.location.href, /tema=matrix/); assert.doesNotMatch(e.win.location.href, /skin=/);
  e = entorno("https://www.admira.live/windows95/?tema=matrix");
  assert.equal(e.win.XpaceOS.current(), "matrix");
});

test("valor guardado inválido se ignora", () => {
  const e = entorno("https://www.admira.live/windows95/", { "admira-xpaceos-skin": "zzz" });
  assert.equal(e.win.XpaceOS.current(), "win95");
});
