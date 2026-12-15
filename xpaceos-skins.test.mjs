// Pruebas de assets/xpaceos/xpaceos-skins.js: órdenes de Ejecutar, persistencia y URL (sin navegador).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function entorno(href = "https://www.admira.live/windows95/", guardado = {}, medias = () => false) {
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
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    addEventListener() {}, matchMedia: (q) => ({ matches: !!medias(q), addEventListener() {} }), performance: { now: () => 0 },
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

test("xp-movil: solo con genérico, pantalla estrecha y sin pantalla dual (iPhone Duo conserva el portátil retro)", async () => {
  const estrecho = (q) => q === "(max-width: 700px)";
  const dual = (q) => q === "(max-width: 700px)" || q === "(horizontal-viewport-segments: 2)";
  const espera = () => new Promise((r) => setTimeout(r, 20));
  let e = entorno("https://www.admira.live/windows95/?skin=generico", {}, estrecho); await espera();
  assert.ok(e.clases.has("xp-movil") && e.clases.has("skin-generico"));
  e = entorno("https://www.admira.live/windows95/?skin=generico", {}, dual); await espera();
  assert.ok(!e.clases.has("xp-movil") && e.clases.has("skin-generico"));
  e = entorno("https://www.admira.live/windows95/?skin=generico"); await espera();
  assert.ok(!e.clases.has("xp-movil"));
  e = entorno("https://www.admira.live/windows95/", {}, estrecho); await espera();
  assert.equal(e.clases.size, 0);
  e = entorno("https://www.admira.live/windows95/?skin=xpaceos", {}, estrecho); await espera();
  assert.ok(!e.clases.has("xp-movil"));
});

test("nextos: alias de la skin xpaceos con el nombre visible «NeXT» (cualquier mayúscula, con o sin /)", () => {
  let { win, clases, store } = entorno();
  const p = win.XpaceOS.parseCommand, f = win.XpaceOS.parseFull;
  for (const c of ["/nextos", "NEXTOS", "/NeXTos", "next os", "skin nextos", "tema Next OS"]) { assert.equal(p(c), "xpaceos", c); assert.equal(f(c).next, true, c); }
  assert.equal(f("/xpaceos").next, false); assert.equal(f("/matrix").next, false); assert.equal(f("demo"), null);
  assert.equal(win.XpaceOS.set("xpaceos", { next: true }).message, "Skin: NeXT");
  assert.equal(win.XpaceOS.nombre(), "NeXT"); assert.equal(win.XpaceOS.isNext(), true);
  assert.equal(store["admira-xpaceos-skin"], "xpaceos"); assert.equal(store["admira-xpaceos-alias"], "next");
  assert.ok(clases.has("skin-xpaceos"));
  assert.equal(win.XpaceOS.set("xpaceos").message, "Skin: XpaceOS"); assert.equal(win.XpaceOS.isNext(), false); assert.ok(!("admira-xpaceos-alias" in store));
  win.XpaceOS.set("xpaceos", { next: true }); win.XpaceOS.set("win95");
  assert.equal(win.XpaceOS.isNext(), false); assert.ok(!("admira-xpaceos-alias" in store));
});

test("nextstep (fase 3): /next, /skin next, /skin nextstep → skin de escritorio NeXTSTEP", () => {
  const { win, clases, store } = entorno();
  const p = win.XpaceOS.parseCommand, f = win.XpaceOS.parseFull;
  for (const c of ["/next", "NEXT", "/NeXT", "skin next", "/skin nextstep", "tema NeXTSTEP", "next step", "nextspace"]) { assert.equal(p(c), "nextstep", c); assert.equal(f(c).next, false, c); }
  const r = win.XpaceOS.set("nextstep");
  assert.equal(r.message, "Skin: NeXTSTEP"); assert.equal(win.XpaceOS.nombre(), "NeXTSTEP");
  assert.equal(store["admira-xpaceos-skin"], "nextstep");
  assert.ok(clases.has("skin-nextstep") && clases.has("skin-linux") && clases.has("skin-core"));
  win.XpaceOS.set("win95");
  assert.ok(!clases.has("skin-nextstep") && !clases.has("skin-linux"));
  const e = entorno("https://www.admira.live/windows95/?skin=nextstep");
  assert.equal(e.win.XpaceOS.current(), "nextstep");
});

test("next: ?skin=next y lo guardado arrancan como NeXT; win95 sigue siendo el valor por defecto", () => {
  let e = entorno("https://www.admira.live/windows95/?skin=next");
  assert.equal(e.win.XpaceOS.current(), "xpaceos"); assert.equal(e.win.XpaceOS.isNext(), true);
  assert.deepEqual(e.store, {});
  e = entorno("https://www.admira.live/windows95/?skin=xpaceos", { "admira-xpaceos-skin": "xpaceos", "admira-xpaceos-alias": "next" });
  assert.equal(e.win.XpaceOS.isNext(), false);
  e = entorno("https://www.admira.live/windows95/", { "admira-xpaceos-skin": "xpaceos", "admira-xpaceos-alias": "next" });
  assert.equal(e.win.XpaceOS.isNext(), true);
  e = entorno("https://www.admira.live/windows95/", { "admira-xpaceos-alias": "next" });
  assert.equal(e.win.XpaceOS.current(), "win95"); assert.equal(e.win.XpaceOS.isNext(), false);
});

function entornoOs() {
  const e = entorno();
  vm.runInNewContext(readFileSync(new URL("./assets/xpaceos/xpaceos-os.js", import.meta.url), "utf8"), { window: e.win, URL, console, setInterval, clearInterval });
  return e.win.XpaceOSOS;
}

test("xpaceos-os: autocompletado de Ejecutar (skins primero, sin acentos, sin barra)", () => {
  const os = entornoOs();
  assert.equal(JSON.stringify(os.sugerencias("gen").map((x) => x.c)), JSON.stringify(["/generico"]));
  assert.equal(os.sugerencias("/NE")[0].c, "/next");
  assert.equal(os.sugerencias("xpa")[0].c, "/xpaceos");
  assert.equal(os.sugerencias("MA")[0].c, "/matrix");
  assert.equal(os.sugerencias("").length, 0);
  assert.ok(os.COMANDOS.some((x) => x.c === "/next" && x.skin === "nextstep"));
  assert.ok(os.COMANDOS.some((x) => x.c === "/omarchy" && x.skin === "omarchy"));
  assert.ok(!os.COMANDOS.some((x) => x.c === "/nextos")); // 15-dic: su sitio en Ejecutar es de /omarchy (el alias sigue vivo escrito a mano)
  assert.equal(os.sugerencias("oma")[0].c, "/omarchy");
  assert.ok(os.COMANDOS.filter((x) => x.skin).length === 12); // + 4 skins de cliente PortAventuraNeXT + zorin, xero, nextstep y omarchy
  assert.equal(os.sugerencias("/pa-n")[0].c, "/pa-netflix");
});

test("xpaceos-os: «atajos» / «comandos» devuelven la ayuda del teclado; el resto no lo toca", () => {
  const os = entornoOs();
  for (const c of ["atajos", "/ATAJOS", "comandos", "teclas"]) { const r = os.parseRun(c); assert.equal(r.action, "help"); assert.match(r.text, /\/next/); assert.match(r.text, /Alt\+Shift|Ctrl\+Alt/); }
  assert.equal(os.parseRun("demo"), null); assert.equal(os.parseRun("/next"), null); assert.equal(os.parseRun(""), null);
});

test("xpaceos-os: sin __win95WM no rompe nada y expone la API", () => {
  const os = entornoOs();
  assert.equal(os.ventanas.activa(), null); assert.equal(os.ventanas.ciclar(1), false); assert.equal(os.ventanas.escritorio(), false);
  assert.equal(typeof os.refresh, "function"); assert.equal(typeof os.run, "function");
});

test("skins de cliente PortAventuraNeXT: alias, clases, persistencia, URL (?tema= del mapa) y mapa", () => {
  const { win, clases, store } = entorno();
  const X = win.XpaceOS, p = X.parseCommand;
  for (const k of ["netflix", "sony", "universal", "skydance"]) {
    for (const c of ["/pa-" + k, "PA " + k, "portaventura " + k.toUpperCase(), "portaventuranext-" + k, "skin pa-" + k]) assert.equal(p(c), "pa-" + k, c);
  }
  assert.equal(p("netflix"), null); // el nombre pelado solo vale en la URL
  assert.equal(X.set("pa-netflix").ok, true);
  assert.equal(store["admira-xpaceos-skin"], "pa-netflix"); assert.ok(clases.has("skin-core") && clases.has("skin-pa"));
  assert.equal(X.partner().mark, "NETFLIX"); assert.match(X.acerca(), /PortAventuraNeXT · powered by Netflix/); assert.match(X.acerca(), /Casa Creel/);
  X.set("pa-sony"); assert.equal(X.partner().nombre, "Sony");
  X.set("generico"); assert.ok(!clases.has("skin-pa") && X.partner() === null);
  assert.equal(X.accion({ xpa: "mapa" }).ok, false); // sin skin de cliente no abre nada
  X.set("pa-universal");
  let abierto = null; win.open = (u) => { abierto = u; };
  assert.equal(X.accion({ xpa: "mapa" }).ok, true); assert.equal(abierto, "https://www.portaventuranext.com/dmz/control/visualizador/?tema=universal");
  X.set("pa-netflix"); X.accion({ xpa: "mapa3d" }); assert.equal(abierto, "https://www.portaventuranext.com/dmz/3d/visor/?version=netflix");
  for (const [q, esp] of [["?tema=netflix", "pa-netflix"], ["?tema=Skydance", "pa-skydance"], ["?skin=pa-sony", "pa-sony"], ["?skin=portaventura%20universal", "pa-universal"]]) {
    const e = entorno("https://www.admira.live/windows95/" + q); assert.equal(e.win.XpaceOS.current(), esp, q); assert.equal(e.store["admira-xpaceos-skin"], undefined);
  }
});

test("mapa del escritorio: #paMap con el plano del partner, se quita al salir de la skin", () => {
  const byId = {};
  const desk = {
    childNodes: [],
    firstChild: null,
    insertBefore(el) { this.childNodes.unshift(el); this.firstChild = el; el.parentNode = this; return el; },
    removeChild(el) { this.childNodes = this.childNodes.filter((x) => x !== el); this.firstChild = this.childNodes[0] || null; if (el.attrs && el.attrs.id) delete byId[el.attrs.id]; el.parentNode = null; return el; },
  };
  byId.desk = desk;
  const { win } = entorno();
  win.document.getElementById = (id) => byId[id] || null;
  win.document.createElement = (tag) => {
    const el = {
      tagName: String(tag).toUpperCase(), children: [], attrs: {}, style: {}, href: "", title: "", alt: "", rel: "", target: "",
      setAttribute(k, v) { this.attrs[k] = String(v); if (k === "id") { this.id = v; byId[v] = this; } },
      getAttribute(k) { if (k === "src") return this.src || this.attrs.src || null; return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
      querySelector(sel) { return sel === "img" ? this.children[0] : null; },
      appendChild(c) { this.children.push(c); return c; },
      parentNode: null,
      src: "",
    };
    Object.defineProperty(el, "id", { configurable: true, get() { return this.attrs.id; }, set(v) { this.attrs.id = v; byId[v] = this; } });
    return el;
  };
  win.document.body = {};
  assert.equal(win.XpaceOS.set("pa-netflix").ok, true);
  const el = byId.paMap;
  assert.ok(el);
  assert.match(el.children[0].attrs.src, /\/assets\/xpaceos\/mapas\/pa-netflix\.webp/);
  assert.equal(el.href, "https://www.portaventuranext.com/dmz/control/visualizador/?tema=netflix");
  win.XpaceOS.set("pa-sony");
  assert.match(byId.paMap.children[0].attrs.src, /pa-sony\.webp/);
  assert.equal(byId.paMap.href, "https://www.portaventuranext.com/dmz/control/visualizador/?tema=sony");
  win.XpaceOS.set("win95");
  assert.equal(byId.paMap, undefined);
});

test("skins Linux zorin/xero: /skin <x>, selector sin argumento, clases y persistencia", () => {
  const { win, clases, store } = entorno();
  const X = win.XpaceOS, p = X.parseCommand;
  assert.equal(p("/skin Zorin"), "zorin"); assert.equal(p("/SKIN XERO"), "xero"); assert.equal(p("/skin win95"), "win95");
  assert.equal(p("zorin os"), "zorin"); assert.equal(p("/xerolinux"), "xero");
  assert.equal(p("/skin"), "selector"); assert.equal(p("apariencia"), "selector");
  assert.equal(X.set("zorin").ok, true);
  assert.ok(clases.has("skin-core") && clases.has("skin-linux") && clases.has("skin-zorin") && clases.has("crt-frame-off"));
  assert.equal(store["admira-xpaceos-skin"], "zorin");
  const r = X.set("selector");   // no cambia ni guarda
  assert.equal(r.ok, true); assert.equal(r.selector, true); assert.equal(X.current(), "zorin"); assert.equal(store["admira-xpaceos-skin"], "zorin");
  X.set("xero"); assert.ok(clases.has("skin-xero") && !clases.has("skin-zorin"));
  X.set("win95"); assert.ok(!clases.has("skin-core") && !clases.has("skin-linux") && !clases.has("skin-xero"));
  assert.equal(store["admira-xpaceos-skin"], "win95");
  assert.equal(entorno("https://www.admira.live/windows95/", { "admira-xpaceos-skin": "xero" }).win.XpaceOS.current(), "xero");
  assert.equal(entorno("https://www.admira.live/windows95/?skin=zorin").win.XpaceOS.current(), "zorin");
  assert.equal(entorno("https://www.admira.live/windows95/?skin=skin").win.XpaceOS.current(), "win95");
});

test("omarchy (15-dic): /omarchy, /skin omarchy → skin de escritorio Omarchy; /nextos sigue siendo el HUD NeXT", () => {
  const { win, clases, store } = entorno();
  const X = win.XpaceOS, p = X.parseCommand;
  for (const c of ["/omarchy", "OMARCHY", "/Omarchy", "skin omarchy", "/skin omarchy", "tema Omarchy", "omarchy linux"]) assert.equal(p(c), "omarchy", c);
  assert.ok(X.SKINS.includes("omarchy")); assert.equal(X.esLinux("omarchy"), true);
  const r = X.set("omarchy");
  assert.equal(r.message, "Skin: Omarchy"); assert.equal(X.nombre(), "Omarchy");
  assert.equal(store["admira-xpaceos-skin"], "omarchy");
  assert.ok(clases.has("skin-omarchy") && clases.has("skin-linux") && clases.has("skin-core") && clases.has("crt-frame-off"));
  X.set("win95");
  assert.ok(!clases.has("skin-omarchy") && !clases.has("skin-linux") && !clases.has("skin-core"));
  assert.equal(entorno("https://www.admira.live/windows95/?skin=omarchy").win.XpaceOS.current(), "omarchy");
  assert.equal(entorno("https://www.admira.live/windows95/", { "admira-xpaceos-skin": "omarchy" }).win.XpaceOS.current(), "omarchy");
  assert.equal(p("/nextos"), "xpaceos"); assert.equal(X.parseFull("/nextos").next, true);
});

test("omarchy real (15-dic): «omarchy real/vivo/live» y «linux» abren el Omarchy en vivo; /omarchy sigue siendo la skin", () => {
  const os = entornoOs();
  for (const c of ["omarchy real", "Omarchy Vivo", "/omarchy live", "omarchy en vivo", "linux"]) assert.equal(os.parseRun(c).action, "omarchy-vivo", c);
  assert.equal(os.parseRun("/omarchy"), null); assert.equal(os.parseRun("omarchy"), null);
  assert.ok(os.COMANDOS.some((x) => x.c === "omarchy real" && !x.skin));
  assert.ok(os.COMANDOS.filter((x) => x.skin).length === 12);
});
