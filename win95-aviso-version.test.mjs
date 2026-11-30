import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const hookJs = readFileSync(join(raiz, "assets/aviso-version-win95.js"), "utf8");
const avisoJs = readFileSync(join(raiz, "assets/aviso-version.js"), "utf8");

test("Windows95 carga el aviso de versión compartido y su piel de bandeja", () => {
  assert.match(html, /<script defer src="\/assets\/aviso-version\.js\?v=[^"]+"><\/script>/);
  assert.match(html, /<script src="\/assets\/aviso-version-win95\.js\?v=[^"]+"><\/script>/);
  assert.match(html, /<meta name="admiranext-version"/);
  const hookAt = html.indexOf("aviso-version-win95.js");
  const coreAt = html.indexOf("/assets/aviso-version.js");
  assert.ok(hookAt >= 0 && coreAt > hookAt, "la piel se registra antes de sondear");
});

test("la piel es un globo de bandeja con el sello, la hora y Actualizar, sin recargar sola y sin cursor:none", () => {
  assert.match(hookJs, /Actualizar/);
  assert.match(hookJs, /trayAvisoVersion/);
  assert.match(hookJs, /Europe\/Madrid/);
  assert.match(hookJs, /__admiraAvisoVersionPintar/);
  assert.match(hookJs, /if \(ctx && typeof ctx\.recargar === "function"\) ctx\.recargar\(\)/);
  assert.match(hookJs, /else window\.location\.reload\(\)/);
  assert.doesNotMatch(hookJs, /cursor\s*:\s*none/);
  assert.doesNotMatch(avisoJs, /cursor\s*:\s*none/);
  assert.match(hookJs, /ctx\.recargar/);
});

function el(tag, attrs) {
  const node = {
    tagName: String(tag).toUpperCase(),
    id: (attrs && attrs.id) || "",
    className: "",
    hidden: false,
    innerHTML: "",
    children: [],
    _own: "",
    listeners: {},
    style: {},
    attributes: Object.assign({}, attrs || {}),
    classList: { remove(c) { this._node.className = String(this._node.className || "").split(/\s+/).filter((x) => x && x !== c).join(" "); } },
    setAttribute(k, v) { this.attributes[k] = String(v); if (k === "id") this.id = String(v); },
    getAttribute(k) { return this.attributes[k]; },
    appendChild(c) { this._own = ""; this.children.push(c); c.parentNode = this; return c; },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    click() {
      const ev = { preventDefault() {}, stopPropagation() {}, type: "click" };
      for (const fn of this.listeners.click || []) fn(ev);
    },
    querySelector(sel) {
      if (sel.startsWith(".")) {
        const cls = sel.slice(1);
        const walk = (n) => {
          if (String(n.className || "").split(/\s+/).includes(cls)) return n;
          for (const c of n.children || []) { const hit = walk(c); if (hit) return hit; }
          return null;
        };
        return walk(this);
      }
      return null;
    },
  };
  node.classList._node = node;
  Object.defineProperty(node, "textContent", {
    get() {
      if (this.children.length) return this.children.map((c) => c.textContent || "").join("");
      return this._own;
    },
    set(v) { this._own = String(v); this.children = []; },
  });
  Object.defineProperty(node, "innerHTML", {
    get() { return this._html || ""; },
    set(v) { this._html = String(v); if (v === "") { this.children = []; this._own = ""; } },
  });
  return node;
}

function miniDom() {
  const taskbar = el("div", { id: "taskbar" });
  const tray = el("div", { id: "tray" });
  const clock = el("span", { id: "clock" });
  clock.textContent = "13:00";
  tray.appendChild(clock);
  taskbar.appendChild(tray);
  const body = el("body");
  const head = el("head");
  const parent = el("div");
  parent.appendChild(taskbar);
  body.appendChild(parent);
  const byId = new Map([["taskbar", taskbar], ["tray", tray], ["clock", clock]]);
  const document = {
    head,
    body,
    documentElement: body,
    getElementById(id) { return byId.get(id) || null; },
    createElement(tag) { return el(tag); },
  };
  parent.insertBefore = function (node, ref) {
    const i = this.children.indexOf(ref);
    if (i < 0) this.children.push(node);
    else this.children.splice(i, 0, node);
    node.parentNode = this;
    if (node.id) byId.set(node.id, node);
    return node;
  };
  return { document, byId, parent };
}

test("el globo pinta el sello, la hora de Madrid y el botón Actualizar, y recarga solo al pulsarlo", () => {
  const { document } = miniDom();
  const window = { __admiraAvisoVersionPintar: undefined, location: { reload() {} } };
  vm.runInNewContext(hookJs, { window, document });

  let recargas = 0;
  window.__admiraAvisoVersionPintar({
    version: "v.30.11.2026.r391.13:05",
    deployedAt: "2026-11-30T12:05:00Z",
    signature: "GrokBotMacStudio · MacStudio",
  }, {
    sello: "v.30.11.2026.r391.13:05",
    pagina: "v.30.11.2026.r390.12:32",
    hace: "hace un momento",
    recargar: () => { recargas += 1; },
  });

  const box = document.getElementById("trayAvisoVersion");
  assert.ok(box, "se crea el globo junto a la barra");
  assert.equal(box.hidden, false);
  assert.equal(box.className, "on");
  assert.match(box.textContent, /v\.30\.11\.2026\.r391\.13:05/);
  assert.match(box.textContent, /a las 13:05/);
  assert.match(box.textContent, /esta pestaña: v\.30\.11\.2026\.r390\.12:32/);
  const btn = box.querySelector(".av-act");
  assert.equal(btn && btn.textContent, "Actualizar");
  assert.equal(recargas, 0, "no recarga sola");
  btn.click();
  assert.equal(recargas, 1);
});
