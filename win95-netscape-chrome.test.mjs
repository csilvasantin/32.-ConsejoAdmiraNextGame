// Encargo #7775 · Netscape de Win95: abrir siempre (Chrome real con aspecto Netscape + extensión opcional).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";
import * as L from "./win95-netscape-chrome-lib.mjs";
import * as api from "./functions/api/win95/frame-check.js";
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from "./functions/_puerta.js";

const rd = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const html = rd("./windows95/index.html");
const FIRMA = "y".repeat(48);
const env = () => ({ PUERTA_FIRMA: FIRMA });
const cookie = async () => COOKIE_PUERTA + "=" + (await emitirPuerta(FIRMA, "agente", "neo")).valor;
const req = (q = "", c = "") =>
  new Request("https://www.admira.live/api/win95/frame-check" + q, { headers: c ? { Cookie: c } : {} });

test("decideOpenMode: embeds oficiales y Google igu=1 no cambian; bloqueadas → Chrome, o iframe con extensión", () => {
  assert.equal(L.decideOpenMode({ kind: "embed" }, { extension: true }).mode, "embed");
  assert.equal(L.decideOpenMode({ kind: "embed" }).mode, "embed");
  assert.deepEqual(L.decideOpenMode({ kind: "blocked", pageUrl: "https://github.com/" }),
    { mode: "chrome", reason: "bloqueada", url: "https://github.com/" });
  assert.equal(L.decideOpenMode({ kind: "blocked", pageUrl: "https://github.com/" }, { extension: true }).mode, "iframe");
  assert.equal(L.decideOpenMode({ kind: "youtube95", searchUrl: "https://www.youtube.com/" }).mode, "youtube95");
  assert.equal(L.decideOpenMode({ kind: "youtube95", searchUrl: "https://www.youtube.com/" }, { extension: true }).mode, "iframe");
});

test("decideOpenMode: sitio desconocido → comprobar; veredicto no embebible → Chrome; embebible → iframe", () => {
  const t = { kind: "iframe", pageUrl: "https://rara.example/" };
  assert.equal(L.decideOpenMode(t).mode, "check");
  assert.equal(L.decideOpenMode(t, { frameVerdict: { embeddable: false } }).mode, "chrome");
  assert.equal(L.decideOpenMode(t, { frameVerdict: { embeddable: true } }).mode, "iframe");
  assert.equal(L.decideOpenMode(t, { extension: true }).mode, "iframe");
});

test("frameVerdict: X-Frame-Options y CSP frame-ancestors", () => {
  const h = (o) => new Headers(o);
  assert.equal(L.frameVerdict(h({})).embeddable, true);
  assert.equal(L.frameVerdict(h({ "x-frame-options": "DENY" })).embeddable, false);
  assert.equal(L.frameVerdict(h({ "x-frame-options": "SAMEORIGIN" })).embeddable, false);
  assert.equal(L.frameVerdict(h({ "content-security-policy": "default-src 'self'; frame-ancestors 'none'" })).embeddable, false);
  assert.equal(L.frameVerdict(h({ "content-security-policy": "frame-ancestors https://www.admira.live" })).embeddable, true);
  assert.equal(L.frameVerdict(h({ "content-security-policy": "frame-ancestors https://otro.com" })).embeddable, false);
  assert.equal(L.frameVerdict(h({ "content-security-policy": "script-src 'self'" })).embeddable, true);
  assert.equal(L.frameVerdict({ "X-Frame-Options": "deny" }).embeddable, false);
});

test("publicHttpsUrl: solo https públicos (anti-SSRF)", () => {
  assert.equal(L.publicHttpsUrl("https://github.com/x"), "https://github.com/x");
  for (const bad of ["http://github.com", "https://127.0.0.1/", "https://localhost/", "https://10.0.0.1/",
    "https://[::1]/", "https://a.internal/", "https://u:p@github.com/", "https://github.com:8443/", "javascript:alert(1)", "", "https://intranet/"]) {
    assert.equal(L.publicHttpsUrl(bad), "", bad);
  }
});

test("geometría: el hueco de contenido en pantalla y la popup encajada con calibrado del cromado", () => {
  const r = L.viewScreenRect({ left: 10, top: 100, width: 600, height: 400 },
    { screenX: 50, screenY: 20, outerWidth: 1016, innerWidth: 1000, outerHeight: 800, innerHeight: 700 });
  assert.deepEqual(r, { left: 68, top: 20 + (100 - 8) + 100 - 92 + 0 === 0 ? 0 : r.top, width: 600, height: 400 });
  assert.equal(r.left, 50 + 8 + 10);
  assert.equal(r.top, 20 + (800 - 700 - 8) + 100);
  const g = L.popupGeometry(r, { dx: 16, dy: 85 });
  assert.equal(g.width, 600); assert.equal(g.height, 400);
  assert.equal(g.left, r.left - 8);
  assert.equal(g.top, r.top - 85 + 8);
  const clamp = L.popupGeometry({ left: 5000, top: 5000, width: 600, height: 400 }, { dx: 0, dy: 0 }, { left: 0, top: 0, width: 1920, height: 1080 });
  assert.equal(clamp.left, 1920 - 600); assert.equal(clamp.top, 1080 - 400);
  assert.match(L.popupFeatures(g), /^popup=yes,width=600,height=400,left=\d+,top=\d+/);
  assert.equal(L.rectChanged(r, { ...r, left: r.left + 1 }, 2), false);
  assert.equal(L.rectChanged(r, { ...r, left: r.left + 5 }, 2), true);
});

test("estado «Conectado a Chrome» y avisos", () => {
  assert.match(L.chromeStatusText("connected", "github.com"), /^Conectado a Chrome · github\.com/);
  assert.match(L.chromeStatusText("blocked"), /bloqueador/);
  assert.match(L.chromeStatusText("closed"), /cerrada/);
  assert.match(L.chromeStatusText("tab", "admira.app"), /pestaña nueva de Chrome · admira\.app/);
});

test("externalTabOpen: pestaña nueva sin features de popup", () => {
  const o = L.externalTabOpen("https://admira.app/");
  assert.equal(o.target, "_blank");
  assert.equal(o.features, "");
  assert.equal(o.url, "https://admira.app/");
});

test("detección de la extensión: atributo y mensaje solo del propio origen/ventana", () => {
  assert.equal(L.extensionVersionFromAttr("1.0.0"), "1.0.0");
  assert.equal(L.extensionVersionFromAttr("<script>"), "");
  const w = {};
  const ok = { source: w, origin: "https://www.admira.live", data: { source: L.EXT_SOURCE, type: "hello", version: "1.0.0" } };
  assert.deepEqual(L.parseExtensionHello(ok, "https://www.admira.live", w), { version: "1.0.0" });
  assert.equal(L.parseExtensionHello({ ...ok, origin: "https://evil.com" }, "https://www.admira.live", w), null);
  assert.equal(L.parseExtensionHello({ ...ok, source: {} }, "https://www.admira.live", w), null);
  assert.equal(L.parseExtensionHello({ ...ok, data: { source: "otro", type: "hello", version: "1.0.0" } }, "https://www.admira.live", w), null);
  assert.equal(L.parseExtensionHello({ ...ok, data: { source: L.EXT_SOURCE, type: "hello", version: "x<y" } }, "https://www.admira.live", w), null);
});

test("GET /api/win95/frame-check: 401 sin sesión, 400 url no pública, veredicto por cabeceras, redirecciones controladas", async () => {
  assert.equal((await api.onRequestGet({ request: req("?u=https://github.com/"), env: env() })).status, 401);
  const c = await cookie();
  assert.equal((await api.onRequestGet({ request: req("?u=http://127.0.0.1/", c), env: env(), fetch: async () => { throw new Error("no debe llamarse"); } })).status, 400);
  const deny = await api.onRequestGet({ request: req("?u=https://github.com/", c), env: env(),
    fetch: async () => new Response("x", { status: 200, headers: { "x-frame-options": "deny" } }) });
  assert.equal(deny.status, 200);
  const d = await deny.json();
  assert.equal(d.ok, true); assert.equal(d.embeddable, false); assert.match(d.reason, /X-Frame-Options/);
  const libre = await (await api.onRequestGet({ request: req("?u=https://libre.example/", c), env: env(),
    fetch: async () => new Response("x", { status: 200 }) })).json();
  assert.equal(libre.embeddable, true);
  let n = 0;
  const redir = await api.onRequestGet({ request: req("?u=https://a.example/", c), env: env(),
    fetch: async (u) => (++n === 1 ? new Response(null, { status: 301, headers: { location: "https://b.example/z" } })
      : new Response("x", { status: 200, headers: { "content-security-policy": "frame-ancestors 'none'" } })) });
  const rj = await redir.json();
  assert.equal(rj.url, "https://b.example/z"); assert.equal(rj.embeddable, false);
  const ssrf = await api.onRequestGet({ request: req("?u=https://a.example/", c), env: env(),
    fetch: async () => new Response(null, { status: 302, headers: { location: "https://169.254.169.254/" } }) });
  assert.equal(ssrf.status, 502);
  const caida = await api.onRequestGet({ request: req("?u=https://a.example/", c), env: env(), fetch: async () => { throw new Error("boom"); } });
  assert.equal(caida.status, 502);
});

test("extensión MV3: permisos mínimos y reglas solo para subframes de www.admira.live", () => {
  const m = JSON.parse(rd("./windows95/extension/admira-netscape/manifest.json"));
  assert.equal(m.manifest_version, 3);
  assert.equal(m.name, "Admira Netscape");
  assert.deepEqual(m.permissions, ["declarativeNetRequest"]);
  assert.deepEqual(m.content_scripts[0].matches, ["https://www.admira.live/windows95", "https://www.admira.live/windows95/*"]);
  assert.equal(m.background, undefined);
  const rules = JSON.parse(rd("./windows95/extension/admira-netscape/rules.json"));
  assert.ok(rules.length >= 1);
  for (const r of rules) {
    assert.deepEqual(r.condition.initiatorDomains, ["www.admira.live"]);
    assert.deepEqual(r.condition.resourceTypes, ["sub_frame"]);
    assert.equal(r.action.type, "modifyHeaders");
    for (const h of r.action.responseHeaders) assert.equal(h.operation, "remove");
  }
  const quitadas = rules.flatMap((r) => r.action.responseHeaders.map((h) => h.header.toLowerCase()));
  for (const h of ["x-frame-options", "content-security-policy"]) assert.ok(quitadas.includes(h), h);
  const cs = rd("./windows95/extension/admira-netscape/content.js");
  assert.match(cs, /data-admira-netscape/);
  assert.doesNotMatch(cs, /fetch\(|XMLHttpRequest|chrome\.runtime|cookie/i);
  for (const s of [16, 48, 128]) assert.ok(fs.statSync(new URL(`./windows95/extension/admira-netscape/icons/icon-${s}.png`, import.meta.url)).size > 50);
});

function zipEntries(buf) {
  const out = {};
  let i = buf.length - 22;
  while (i >= 0 && buf.readUInt32LE(i) !== 0x06054b50) i--;
  const n = buf.readUInt16LE(i + 10);
  let p = buf.readUInt32LE(i + 16);
  for (let k = 0; k < n; k++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nl);
    const lnl = buf.readUInt16LE(off + 26), lel = buf.readUInt16LE(off + 28);
    const data = buf.subarray(off + 30 + lnl + lel, off + 30 + lnl + lel + csize);
    out[name] = method === 8 ? zlib.inflateRawSync(data) : data;
    p += 46 + nl + el + cl;
  }
  return out;
}

test("el zip publicado == las fuentes de la extensión (reconstruir con tools/build-admira-netscape-zip.py)", () => {
  const z = zipEntries(fs.readFileSync(new URL("./windows95/extension/admira-netscape.zip", import.meta.url)));
  const base = "windows95/extension/admira-netscape/";
  const fuentes = ["manifest.json", "rules.json", "content.js", "LEEME.txt", "icons/icon-16.png", "icons/icon-48.png", "icons/icon-128.png"];
  assert.deepEqual(Object.keys(z).sort(), fuentes.map((f) => "admira-netscape/" + f).sort());
  for (const f of fuentes) assert.ok(z["admira-netscape/" + f].equals(fs.readFileSync(new URL("./" + base + f, import.meta.url))), f);
});

test("index.html: pestaña nueva de Chrome sin barra ni popup encajado, extensión sigue dentro", () => {
  assert.match(html, /Win95NetscapeChrome/);
  assert.match(html, /win95-netscape-chrome-lib\.mjs/);
  assert.match(html, /\/api\/win95\/frame-check/);
  assert.match(html, /PAGES\.instalar=/);
  assert.match(html, /\/windows95\/extension\/admira-netscape\.zip/);
  assert.match(html, /Instalar Admira Netscape/);
  assert.match(html, /function brAbrirPestañaChrome/);
  assert.match(html, /function brOpenMode/);
  assert.match(html, /window\.open\(url,'_blank'\)/);
  assert.doesNotMatch(html, /window\.open\(url,'_blank','popup=/);
  assert.doesNotMatch(html, /function brChromeOpen/);
  assert.doesNotMatch(html, /function brChromeTick/);
  assert.doesNotMatch(html, /data-chrome/);
  // la barra amarilla «En Chrome / Pestaña nueva» ya no se pinta en el iframe de Netscape
  const iframeFn = html.slice(html.indexOf("function brIframeHtml"), html.indexOf("function brCheckHtml"));
  assert.ok(iframeFn.length > 80);
  assert.doesNotMatch(iframeFn, /webbar/);
  assert.doesNotMatch(iframeFn, /En Chrome/);
  assert.doesNotMatch(iframeFn, /Pestaña nueva/);
  assert.match(html, /closeBrowser[\s\S]{0,400}brChromeClose\(\)/);
});

test("el script principal de index.html sigue siendo JavaScript válido", () => {
  const m = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]).find((s) => s.includes("var BRC="));
  assert.ok(m);
  assert.doesNotThrow(() => new Function(m));
});

test("isHouseHost y houseOrigin: solo nuestros dominios https", () => {
  assert.equal(L.isHouseHost("admira.studio"), true);
  assert.equal(L.isHouseHost("www.admira.live"), true);
  assert.equal(L.isHouseHost("docs.admiranext.com"), true);
  assert.equal(L.isHouseHost("accounts.google.com"), false);
  assert.equal(L.isHouseHost("evil-admira.live.example"), false);
  assert.equal(L.houseOrigin("https://admira.studio"), "https://admira.studio");
  assert.equal(L.houseOrigin("https://www.admira.live"), "https://www.admira.live");
  assert.equal(L.houseOrigin("http://admira.studio"), "");
  assert.equal(L.houseOrigin("https://accounts.google.com"), "");
});

test("parseHouseMessage: solo orígenes de casa, tipos known y URL https nuestra", () => {
  const ev = (origin, data, source = {}) => ({ origin, data, source });
  assert.deepEqual(L.parseHouseMessage(ev("https://admira.studio", { source: "admira-house", type: "ready", url: "https://admira.studio/" })),
    { ok: true, type: "ready", url: "https://admira.studio/", origin: "https://admira.studio" });
  const login = L.parseHouseMessage(ev("https://admira.studio", {
    source: "admira-house", type: "open-external", url: "https://admira.studio/auth/login?return_to=%2F",
  }));
  assert.equal(login.type, "open-external");
  assert.match(login.url, /^https:\/\/admira\.studio\/auth\/login/);
  assert.equal(L.parseHouseMessage(ev("https://accounts.google.com", { source: "admira-house", type: "open-external", url: "https://admira.studio/auth/login" })), null);
  assert.equal(L.parseHouseMessage(ev("https://admira.studio", { source: "otro", type: "open-external", url: "https://admira.studio/auth/login" })), null);
  assert.equal(L.parseHouseMessage(ev("https://admira.studio", { source: "admira-house", type: "open-external", url: "https://evil.example/x" })), null);
  assert.equal(L.parseHouseMessage(ev("https://admira.studio", { source: "admira-house", type: "explode" })), null);
});

test("iframeLoadVerdict: error, timeout sin load, chrome-error; load bueno no falla", () => {
  assert.deepEqual(L.iframeLoadVerdict({ eventType: "error" }), { failed: true, reason: "error" });
  assert.deepEqual(L.iframeLoadVerdict({ eventType: "timeout", loadCount: 0, elapsedMs: 10000, timeoutMs: 10000 }), { failed: true, reason: "timeout" });
  assert.deepEqual(L.iframeLoadVerdict({ eventType: "timeout", loadCount: 1, elapsedMs: 10000, timeoutMs: 10000 }), { failed: false, reason: "" });
  assert.deepEqual(L.iframeLoadVerdict({ eventType: "load", childFrameUrls: ["chrome-error://chromewebdata/"] }), { failed: true, reason: "blocked" });
  assert.deepEqual(L.iframeLoadVerdict({ eventType: "load", childFrameUrls: ["https://admira.studio/"] }), { failed: false, reason: "" });
});

test("iframeAvisoCopy: textos Win95 con botón a Chrome, sin cara triste", () => {
  const login = L.iframeAvisoCopy("login-tab", "admira.studio");
  assert.match(login.title, /entrada/i);
  assert.match(login.button, /pestaña de Chrome/i);
  assert.match(login.reason, /Google/i);
  const blocked = L.iframeAvisoCopy("blocked", "admira.studio");
  assert.match(blocked.title, /Netscape no puede mostrar/i);
  assert.match(blocked.button, /pestaña de Chrome/i);
  const timeout = L.iframeAvisoCopy("timeout", "admira.studio");
  assert.match(timeout.lead, /no ha respondido a tiempo/i);
});

test("el Netscape pinta el aviso Win95 y vigila el iframe; ya no deja un hueco oculto en modo Chrome", () => {
  assert.match(html, /function brIframeAvisoHtml\(/);
  assert.match(html, /function brWatchIframe\(/);
  assert.match(html, /function brOnHouseMessage\(/);
  assert.match(html, /brOnHouseMessage\(ev\)/);
  assert.match(html, /if\(p&&p\.mode==='iframe'\) brWatchIframe\(p\)/);
  assert.match(html, /return brIframeAvisoHtml\(p,'blocked'\)/);
  assert.doesNotMatch(html, /p\.mode='chrome'; return '<div class="p95-msg" hidden><\/div>'/);
  assert.match(html, /win95-netscape-chrome-lib\.mjs\?v=20261130-iframe-aviso/);
  assert.match(html, /getElementById\('brPage'\)/);
  assert.doesNotMatch(html, /brArea/);
});

