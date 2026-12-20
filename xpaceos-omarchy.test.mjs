// SO ubicuo AdmiraNeXT con Omarchy (20-dic-2026): registro extensible de emuladores, rutas limpias /omarchy/ y ?os=,
// cambio en caliente win95 <-> omarchy y paridad total del protector #admiraDirector, escenas y menú contextual.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const SKINS_JS = readFileSync(new URL("./assets/xpaceos/xpaceos-skins.js", import.meta.url), "utf8");
const LINUX_JS = readFileSync(new URL("./assets/xpaceos/linux-skins.js", import.meta.url), "utf8");
const OMARCHY_CSS = readFileSync(new URL("./assets/xpaceos/omarchy.css", import.meta.url), "utf8");
const REDIRECTS = readFileSync(new URL("./_redirects", import.meta.url), "utf8");
const INDEX_HTML = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");

function entorno(href = "https://www.admira.live/windows95/", storeInit = {}) {
  const clases = new Set();
  const attrs = new Map();
  const links = [];
  const store = { ...storeInit };
  const events = [];
  const u = new URL(href);
  const htmlEl = {
    classList: {
      add: (...xs) => xs.forEach((x) => clases.add(x)),
      remove: (...xs) => xs.forEach((x) => clases.delete(x)),
      toggle: (x, on) => (on ? clases.add(x) : clases.delete(x)),
      contains: (x) => clases.has(x),
    },
    setAttribute: (k, v) => attrs.set(k, v),
    removeAttribute: (k) => attrs.delete(k),
    getAttribute: (k) => attrs.get(k) || null,
  };
  const doc = {
    documentElement: htmlEl,
    readyState: "complete",
    title: "Windows 95",
    head: { appendChild: (el) => links.push(el) },
    body: {},
    getElementById: (id) => links.find((l) => l.id === id) || null,
    createElement: (tag) => ({ tag, id: "", rel: "", href: "" }),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    write: (s) => links.push({ raw: s }),
  };
  const win = {
    document: doc,
    location: { href: u.href, pathname: u.pathname, search: u.search, hash: u.hash },
    history: { replaceState: (_s, _t, next) => { win.location.href = new URL(next, u.origin).href; } },
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: (ev) => events.push(ev),
    CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    setTimeout: (fn) => { fn(); return 1; },
    URL,
  };
  win.window = win;
  vm.runInNewContext(SKINS_JS, { window: win, URL, console });
  return { win, clases, attrs, links, store, events };
}

test("resolución ubicua: ?os=omarchy, ?skin=omarchy, ruta /omarchy/ y localStorage; prioridad y fallback seguro a win95", () => {
  assert.equal(entorno("https://www.admira.live/windows95/?os=omarchy").win.XpaceOS.current(), "omarchy");
  assert.equal(entorno("https://www.admira.live/windows95/?skin=omarchy").win.XpaceOS.current(), "omarchy");
  assert.equal(entorno("https://www.admira.live/omarchy/").win.XpaceOS.current(), "omarchy");
  assert.equal(entorno("https://www.admira.live/omarchy").win.XpaceOS.current(), "omarchy");
  assert.equal(entorno("https://www.admira.live/zorin/").win.XpaceOS.current(), "zorin");
  assert.equal(entorno("https://www.admira.live/xero/").win.XpaceOS.current(), "xero");
  assert.equal(entorno("https://www.admira.live/nextstep/").win.XpaceOS.current(), "nextstep");
  // ?os= manda sobre la ruta /omarchy/
  assert.equal(entorno("https://www.admira.live/omarchy/?os=win95").win.XpaceOS.current(), "win95");
  // localStorage funciona y valor inválido cae con seguridad a win95
  assert.equal(entorno("https://www.admira.live/windows95/", { "admira-xpaceos-skin": "omarchy" }).win.XpaceOS.current(), "omarchy");
  assert.equal(entorno("https://www.admira.live/windows95/", { "admira-xpaceos-skin": "desconocido-xyz" }).win.XpaceOS.current(), "win95");
  assert.equal(entorno("https://www.admira.live/windows95/?os=inexistente").win.XpaceOS.current(), "win95");
});

test("registro declarativo extensible de emuladores de SO (ubiquitous computing)", () => {
  const { win, clases } = entorno("https://www.admira.live/windows95/");
  const X = win.XpaceOS;
  const lista = X.emulators();
  assert.ok(lista.some((e) => e.id === "win95") && lista.some((e) => e.id === "omarchy"));
  assert.equal(X.emulator("omarchy").ruta, "/omarchy/");
  assert.equal(X.emulator("omarchy").familia, "linux");

  // Enchufar un emulador futuro (p. ej. macOS) sin tocar el núcleo
  assert.equal(X.registerEmulator({ id: "macos", nombre: "macOS", familia: "macos", ruta: "/macos/", aliases: ["mac", "osx"] }), true);
  assert.equal(X.parseCommand("os mac"), "macos");
  assert.equal(X.parseCommand("/osx"), "macos");
  assert.ok(X.SKINS.includes("macos"));
  assert.equal(X.esLinux("macos"), true);
  const res = X.set("macos");
  assert.equal(res.ok, true);
  assert.equal(X.current(), "macos");
  assert.ok(clases.has("skin-macos") && clases.has("skin-core"));
});

test("cambio en caliente win95 <-> omarchy preserva el entorno y dispara xpaceos-skin", () => {
  const { win, clases, attrs, store, events } = entorno("https://www.admira.live/windows95/");
  const X = win.XpaceOS;
  assert.equal(X.current(), "win95");
  const r1 = X.set("omarchy");
  assert.equal(r1.ok, true);
  assert.equal(X.current(), "omarchy");
  assert.equal(store["admira-xpaceos-skin"], "omarchy");
  assert.ok(clases.has("skin-omarchy") && clases.has("skin-linux") && clases.has("skin-core"));
  assert.equal(attrs.get("data-skin"), "omarchy");
  assert.ok(events.some((e) => e.type === "xpaceos-skin" && e.detail.skin === "omarchy"));

  const r2 = X.set("win95");
  assert.equal(r2.ok, true);
  assert.equal(X.current(), "win95");
  assert.equal(store["admira-xpaceos-skin"], "win95");
  assert.ok(!clases.has("skin-omarchy") && !clases.has("skin-linux") && !clases.has("skin-core"));
  assert.equal(attrs.has("data-skin"), false);
  assert.ok(events.some((e) => e.type === "xpaceos-skin" && e.detail.skin === "win95"));
});

test("rutas limpias, estilos Omarchy para #admiraDirector/escenas/menú contextual y controles Waybar/Walker", () => {
  assert.match(REDIRECTS, /^\/omarchy\s+\/windows95\/index\.html\s+200/m);
  assert.match(REDIRECTS, /^\/omarchy\/\s+\/windows95\/index\.html\s+200/m);

  // omarchy.css cubre Waybar, Walker quick actions, Propiedades de Pantalla, árbol de escenas, menú contextual y barra cuenta atrás
  for (const sel of ["#omWaybarActions", ".ls-quick", "#dispw .disp-pl-scene", "#dispPlCtx", "#ssPlBadge", ".ss-tactil-salir", "#ssPlLoader"]) {
    assert.ok(OMARCHY_CSS.includes(sel), "falta estilo Omarchy para " + sel);
  }

  // linux-skins.js monta los accesos rápidos en Waybar y Walker + atajo Alt+Espacio
  for (const token of ["waybarOmarchy", "omProtectorBtn", "omOsSwitch", "protector-cfg", "protector-play", "toggle-os", "altKey"]) {
    assert.ok(LINUX_JS.includes(token), "falta en linux-skins.js: " + token);
  }

  // windows95/index.html incluye selector en vivo de emulador de SO y ssHtSkinActual() conectado a XpaceOS.current()
  assert.ok(INDEX_HTML.includes('id="dispOsSelect"'));
  assert.ok(INDEX_HTML.includes("window.XpaceOS.current()"));
});
