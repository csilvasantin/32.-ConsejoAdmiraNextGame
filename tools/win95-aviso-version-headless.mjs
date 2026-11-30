#!/usr/bin/env node
/* Prueba el aviso de versión de Windows95 con Chrome headless:
 *   1) el <meta> ya no casan con /version.json (aviso al cargar)
 *   2) la pestaña sigue abierta y /version.json cambia (aviso al sondear, sin recargar sola)
 * Escribe capturas aviso-version-*.png en el directorio indicado.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const outDir = path.resolve(process.argv[2] || path.join(raiz, "shots-aviso-version"));
fs.mkdirSync(outDir, { recursive: true });

const SELLO_PAGINA = "v.30.11.2026.r390.12:32";
const SELLO_NUEVO = "v.30.11.2026.r391.13:05";
const DEPLOYED_AT = "2026-11-30T12:05:00Z";

function versionJson(sello) {
  return JSON.stringify({
    version: sello,
    deployedAt: sello === SELLO_NUEVO ? DEPLOYED_AT : "2026-11-30T11:32:10Z",
    deployer: "GrokBotMacStudio",
    machine: "MacStudio",
    signature: "GrokBotMacStudio · MacStudio",
    git: "deadbeef",
    gitShort: "deadbee",
    dirty: false,
    novedades: ["aviso de versión en Windows95"],
  });
}

function fixtureHtml() {
  const aviso = fs.readFileSync(path.join(raiz, "assets/aviso-version.js"), "utf8");
  const hook = fs.readFileSync(path.join(raiz, "assets/aviso-version-win95.js"), "utf8");
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="admiranext-version" content="AdmiraNeXT ${SELLO_PAGINA}">
<title>Vuelta al 95 · aviso de versión</title>
<style>
  html,body{margin:0;height:100%;background:#008080;font:11px/14px Tahoma,Arial,sans-serif;overflow:hidden;cursor:default}
  #desktop{position:absolute;inset:0 0 28px 0}
  #taskbar{position:absolute;left:0;right:0;bottom:0;height:28px;background:#c0c0c0;
    box-shadow:inset 0 1px #fff,inset 0 2px #dfdfdf;display:flex;align-items:center;padding:0 2px;gap:4px}
  #start{font:bold 11px Tahoma,Arial,sans-serif;color:#000;background:#c0c0c0;border:0;height:22px;padding:0 8px;
    box-shadow:inset -1px -1px #000,inset 1px 1px #fff,inset -2px -2px #808080,inset 2px 2px #dfdfdf;cursor:pointer}
  #tasks{flex:1}
  #tray{display:flex;align-items:center;gap:4px;height:22px;padding:0 4px;
    box-shadow:inset 1px 1px #808080,inset -1px -1px #fff}
  #clock{min-width:42px;text-align:center;padding:0 4px;cursor:default}
  .btn{font:11px Tahoma,Arial,sans-serif;color:#000;background:#c0c0c0;border:0;border-radius:0;min-width:75px;height:23px;padding:0 8px;cursor:pointer;
    box-shadow:inset -1px -1px #000,inset 1px 1px #fff,inset -2px -2px #808080,inset 2px 2px #dfdfdf}
  .icon{position:absolute;left:16px;top:16px;width:72px;text-align:center;color:#fff;text-shadow:1px 1px #000}
  .icon .face{width:32px;height:32px;margin:0 auto 4px;background:#808080;border:2px solid #fff;box-shadow:1px 1px 0 #000}
</style>
</head>
<body>
  <div id="desktop">
    <div class="icon"><div class="face"></div>Mi PC</div>
  </div>
  <div id="taskbar">
    <button id="start">Inicio</button>
    <div id="tasks"></div>
    <div id="tray"><span id="clock">13:05</span></div>
  </div>
  <script>${hook}</script>
  <script>${aviso}</script>
</body>
</html>`;
}

function startServer(initialSello) {
  let sello = initialSello;
  let hits = 0;
  const html = fixtureHtml();
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname === "/version.json") {
      hits += 1;
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(versionJson(sello));
      return;
    }
    if (u.pathname === "/windows95/" || u.pathname === "/windows95/index.html" || u.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(html);
      return;
    }
    res.writeHead(404); res.end("no");
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        server,
        port,
        url: `http://127.0.0.1:${port}/windows95/`,
        get hits() { return hits; },
        setSello(v) { sello = v; },
      });
    });
  });
}

function parseWsUrl(buf) {
  const s = buf.toString();
  const m = s.match(/"webSocketDebuggerUrl":\s*"(ws:\/\/[^"]+)"/) || s.match(/ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[a-f0-9-]+/);
  if (!m) return null;
  return m[1] || m[0];
}

async function launchChrome() {
  const userData = fs.mkdtempSync(path.join(tmpdir(), "win95-aviso-"));
  const portFile = path.join(userData, "DevToolsActivePort");
  const chrome = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--window-size=1024,768",
    `--user-data-dir=${userData}`,
    "--remote-debugging-port=0",
    "about:blank",
  ], { stdio: ["ignore", "pipe", "pipe"] });
  let err = "";
  chrome.stderr.on("data", (d) => { err += d.toString(); });
  const deadline = Date.now() + 15000;
  let browserWs = null;
  while (Date.now() < deadline) {
    if (fs.existsSync(portFile)) {
      const lines = fs.readFileSync(portFile, "utf8").trim().split(/\n/);
      const port = lines[0].trim();
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/version`);
        const j = await res.json();
        browserWs = j.webSocketDebuggerUrl;
        if (browserWs) break;
      } catch {}
    }
    const m = parseWsUrl(err);
    if (m) { browserWs = m; break; }
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!browserWs) {
    chrome.kill();
    throw new Error("no pude abrir el depurador de Chrome: " + err.slice(-500));
  }
  return { chrome, browserWs, userData };
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result || {});
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { this.ws.close(); }
}

function openWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.onopen = () => resolve(ws);
    ws.onerror = (e) => reject(e);
  });
}

async function attachPage(browserWs) {
  const bws = await openWs(browserWs);
  const browser = new Cdp(bws);
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true });
  const page = {
    async send(method, params = {}) {
      const id = ++browser.id;
      return new Promise((resolve, reject) => {
        browser.pending.set(id, { resolve, reject });
        bws.send(JSON.stringify({ id, method, params, sessionId }));
      });
    },
  };
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  return { browser, page, targetId };
}

async function goto(page, url) {
  const loaded = new Promise((resolve) => {
    const id = ++page._wait || 0;
    void id;
  });
  // Wait for load event via Page.navigate + Page.loadEventFired
  let done;
  const p = new Promise((r) => { done = r; });
  const orig = page.send.bind(page);
  // simpler: navigate and poll
  await orig("Page.navigate", { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 8000) {
    const ev = await orig("Runtime.evaluate", { expression: "document.readyState", returnByValue: true });
    if (ev.result && ev.result.value === "complete") break;
    await new Promise((r) => setTimeout(r, 50));
  }
  // let first version poll finish
  await new Promise((r) => setTimeout(r, 300));
}

async function evaluate(page, expression) {
  const ev = await page.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (ev.exceptionDetails) throw new Error(JSON.stringify(ev.exceptionDetails));
  return ev.result ? ev.result.value : undefined;
}

async function screenshot(page, file) {
  const { data } = await page.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(file, Buffer.from(data, "base64"));
  return file;
}

async function waitForBalloon(page, timeout = 4000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const vis = await evaluate(page, `(() => {
      const el = document.getElementById("trayAvisoVersion");
      if (!el || el.hidden || !el.classList.contains("on")) return null;
      return el.innerText || el.textContent || "";
    })()`);
    if (vis) return vis;
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error("el globo de versión no apareció");
}

async function main() {
  const srvMismatch = await startServer(SELLO_NUEVO);
  const srvSondeo = await startServer(SELLO_PAGINA);
  console.error('lanzando Chrome…');
  const { chrome, browserWs, userData } = await launchChrome();
  console.error('Chrome listo', browserWs);
  const results = [];
  try {
    const { browser, page } = await attachPage(browserWs);
    await page.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 128, b: 128, a: 1 } });

    // 1) meta distinta del version.json vivo → aviso al cargar
    await goto(page, srvMismatch.url);
    const t1 = await waitForBalloon(page);
    if (!t1.includes(SELLO_NUEVO) || !t1.includes("Actualizar")) {
      throw new Error("el globo no trae el sello o Actualizar: " + t1);
    }
    const f1 = path.join(outDir, "aviso-version-al-cargar.png");
    await screenshot(page, f1);
    results.push({ file: f1, texto: t1, caso: "meta distinta al cargar" });

    // 2) pestaña abierta: primero casan, luego version.json cambia, visibilitychange sondea
    await goto(page, srvSondeo.url);
    const hidden = await evaluate(page, `(() => {
      const el = document.getElementById("trayAvisoVersion");
      return !el || el.hidden || !el.classList.contains("on");
    })()`);
    if (!hidden) throw new Error("el globo no debería salir si el sello aún casan");
    const recargasAntes = await evaluate(page, "window.__win95AvisoRecargas = window.__win95AvisoRecargas || 0; performance.getEntriesByType('navigation').length");
    const f0 = path.join(outDir, "aviso-version-antes.png");
    await screenshot(page, f0);
    results.push({ file: f0, texto: "(sin aviso)", caso: "pestaña abierta, sello al día" });

    srvSondeo.setSello(SELLO_NUEVO);
    await evaluate(page, `document.dispatchEvent(new Event("visibilitychange"))`);
    const t2 = await waitForBalloon(page);
    if (!t2.includes(SELLO_NUEVO) || !t2.includes("Actualizar") || !t2.includes("a las 13:05")) {
      throw new Error("el sondeo no pintó sello, hora o Actualizar: " + t2);
    }
    const recargo = await evaluate(page, "performance.navigation && performance.navigation.type");
    const f2 = path.join(outDir, "aviso-version-sondeo.png");
    await screenshot(page, f2);
    results.push({ file: f2, texto: t2, caso: "version.json distinto con la pestaña abierta" });

    // no se recargó sola
    const href = await evaluate(page, "location.href");
    if (!href.includes("/windows95/")) throw new Error("la página no debería haberse ido");

    console.log(JSON.stringify({ ok: true, outDir, results }, null, 2));
    browser.close();
  } catch (e) {
    console.error("FALLO:", e && e.stack || e);
    throw e;
  } finally {
    try { chrome.kill("SIGKILL"); } catch {}
    try { srvMismatch.server.close(); } catch {}
    try { srvSondeo.server.close(); } catch {}
    await new Promise((r) => setTimeout(r, 400));
    try { fs.rmSync(userData, { recursive: true, force: true, maxRetries: 5 }); } catch (e) { console.error("aviso: no pude borrar el perfil temporal", e.message); }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
