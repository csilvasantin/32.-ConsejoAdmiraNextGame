#!/usr/bin/env node
/* Prueba de navegador de Inicio → Documentos → Presentaciones (Carlos 17-dic-2026, t1346u: «siempre deja las
 * presentaciones en su sitio dentro de win95 de admira.live»). Sin login real: sirve el árbol del repo, sustituye
 * auth-gate por un stub de sesión y responde 404 a /api/*. Abre el menú, comprueba AdmiraNeXT y PortAventuraNeXT,
 * abre las dos presentaciones y comprueba que PortAventuraNeXT sigue en Demos. Opcional: capturas.
 * Uso: PLAYWRIGHT_CORE=/ruta/a/playwright-core CHROME=/usr/bin/google-chrome \
 *      node tools/win95-presentaciones-headless.mjs [puerto] [carpeta-de-capturas]
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = +process.argv[2] || 8841;
const CAPS = process.argv[3] || "";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".gif": "image/gif", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
const AUTH_STUB = 'document.documentElement.classList.remove("gate-locked");window.admiraGateUser=function(){return{email:"prueba@admira.live",agent:false,readOnly:false}};window.admiraGateCsrf=function(){return"test"};window.admiraGateCredential=function(){return""};window.admiraGateLogout=function(){return Promise.resolve()};';

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/auth-gate.js") { res.writeHead(200, { "content-type": "text/javascript" }); res.end(AUTH_STUB); return; }
  if (u.pathname.startsWith("/api/")) { res.writeHead(404, { "content-type": "application/json" }); res.end('{"ok":false}'); return; }
  const p = path.join(ROOT, decodeURIComponent(u.pathname === "/" ? "/windows95/index.html" : u.pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const pwPath = process.env.PLAYWRIGHT_CORE || "playwright-core";
const { chromium } = await import(pwPath.startsWith("/") ? pathToFileURL(path.join(pwPath, "index.mjs")).href : pwPath);
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox", "--hide-scrollbars", "--mute-audio"] });
const fallos = [];
const ok = (cond, msg) => { console.log((cond ? "PASS " : "FAIL ") + msg); if (!cond) fallos.push(msg); };
try {
  const pg = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  pg.on("pageerror", (e) => console.log("pageerror:", String(e).slice(0, 200)));
  await pg.goto("http://127.0.0.1:" + PORT + "/windows95/index.html", { waitUntil: "load" });
  await pg.waitForFunction(() => window.Win95Presentaciones && window.Win95Demos, null, { timeout: 30000 });
  await pg.waitForTimeout(1500);
  // el globo de ayuda del escritorio tapa la barra de la ventana en las capturas
  await pg.addStyleTag({ content: "#hint{display:none!important}" });
  const abrirCarpeta = async (nombre) => {
    await pg.keyboard.press("Escape").catch(() => {});
    await pg.click("#start");
    await pg.waitForTimeout(300);
    await pg.hover("#mi-docs");
    await pg.waitForTimeout(400);
    await pg.locator("#sub .mi", { hasText: new RegExp("^\\s*" + nombre + "\\s*▶?\\s*$") }).first().hover();
    await pg.waitForTimeout(500);
  };
  // 1) Presentaciones: AdmiraNeXT y PortAventuraNeXT
  await abrirCarpeta("Presentaciones");
  const filas = await pg.$$eval("#sub2 .mi[data-pres]", (xs) => xs.map((x) => ({ id: x.getAttribute("data-pres"), t: x.textContent.trim(), ico: x.querySelector("[data-ico]").getAttribute("data-ico") })));
  ok(JSON.stringify(filas.map((f) => f.t)) === JSON.stringify(["AdmiraNeXT", "PortAventuraNeXT"]), "Presentaciones lista AdmiraNeXT y PortAventuraNeXT: " + JSON.stringify(filas.map((f) => f.t)));
  ok((filas.find((f) => f.id === "portaventuranext") || {}).ico === "demoPan", "PortAventuraNeXT con su icono demoPan");
  if (CAPS) await pg.screenshot({ path: path.join(CAPS, "win95-menu-presentaciones-pan.png") });
  // 2) abrir PortAventuraNeXT desde el menú
  await pg.click('#sub2 .mi[data-pres="portaventuranext"]');
  await pg.waitForSelector('#presw[data-presentacion="portaventuranext"]', { state: "visible", timeout: 10000 });
  await pg.waitForTimeout(2500);
  const pan = await pg.evaluate(() => ({
    titulo: document.querySelector("#presw .tb .t").textContent,
    ico: document.querySelector("#presw .tb [data-ico]").getAttribute("data-ico"),
    pasos: document.querySelectorAll("#prPasos .pr-paso").length,
    nombre: document.querySelector("#prNombre").textContent,
    hora: document.querySelector("#prHora").textContent,
    captura: document.querySelector("#prCaptura").getAttribute("src"),
    capturaOk: document.querySelector("#prCaptura").naturalWidth > 0,
    enlaces: [...document.querySelectorAll("#prEnlaces .pr-enlace")].map((a) => a.getAttribute("href") || a.getAttribute("data-demo")),
    tarea: [...document.querySelectorAll(".task")].some((t) => /Presentación · PortAventuraNeXT/.test(t.textContent)),
  }));
  ok(pan.titulo === "Presentación · PortAventuraNeXT", "título de la ventana: " + pan.titulo);
  ok(pan.ico === "demoPan", "icono de la ventana demoPan");
  ok(pan.pasos === 16, "16 bloques en la escaleta: " + pan.pasos);
  ok(pan.nombre === "Steve Jobs" && pan.hora === "0:00–0:07", "primer bloque Steve Jobs 0:00–0:07: " + pan.nombre + " " + pan.hora);
  ok(/portaventuranext\/consejo\.jpg$/.test(pan.captura) && pan.capturaOk, "captura del Consejo cargada: " + pan.captura);
  ok(JSON.stringify(pan.enlaces) === JSON.stringify(["https://www.portaventuranext.com/dmz/presentacion/?demo=15#consejo", "portaventuranext"]), "enlaces web oficial y demo Win95: " + JSON.stringify(pan.enlaces));
  ok(pan.tarea, "botón en la barra de tareas");
  if (CAPS) await pg.screenshot({ path: path.join(CAPS, "win95-presentacion-pan-abierta.png") });
  // 3) saltar a «Tokenizada» desde la escaleta
  await pg.click('#prPasos [data-paso="14"]');
  await pg.waitForTimeout(800);
  const esc = await pg.evaluate(() => ({ n: document.querySelector("#prNombre").textContent, h: document.querySelector("#prHora").textContent, img: document.querySelector("#prCaptura").getAttribute("src") }));
  ok(esc.n === "Steve Jobs" && esc.h === "11:00–13:30" && /escenario\.jpg$/.test(esc.img), "bloque Tokenizada: " + JSON.stringify(esc));
  // el enlace «Demo Win95» pausa la presentación y abre Inicio → Documentos → Demos → PortAventuraNeXT
  await pg.click('#prEnlaces [data-enlace="demo"]');
  await pg.waitForTimeout(800);
  const demo = await pg.evaluate(() => ({ visible: getComputedStyle(document.querySelector("#pandemo")).display !== "none", pausa: document.querySelector("#prPausa").textContent }));
  ok(demo.visible && /Seguir/.test(demo.pausa), "el enlace abre la Demo PortAventuraNeXT y pausa: " + JSON.stringify(demo));
  await pg.evaluate(() => { const b = document.querySelector('#pandemo [data-close="pandemo"]'); if (b) b.click(); });
  await pg.click("#prSalir");
  await pg.waitForTimeout(400);
  // 4) AdmiraNeXT sigue igual
  await abrirCarpeta("Presentaciones");
  await pg.click('#sub2 .mi[data-pres="admiranext"]');
  await pg.waitForSelector('#presw[data-presentacion="admiranext"]', { state: "visible", timeout: 10000 });
  await pg.waitForTimeout(800);
  const adm = await pg.evaluate(() => ({ pasos: document.querySelectorAll("#prPasos .pr-paso").length, nombre: document.querySelector("#prNombre").textContent, enl: document.querySelector("#prEnlaces").hidden, ico: document.querySelector("#presw .tb [data-ico]").getAttribute("data-ico") }));
  ok(adm.pasos === 9 && adm.nombre === "Elon Musk" && adm.enl === true && adm.ico === "demoAdmira", "AdmiraNeXT intacta: " + JSON.stringify(adm));
  await pg.click("#prSalir");
  // 5) PortAventuraNeXT sigue en Demos
  await abrirCarpeta("Demos");
  const demos = await pg.$$eval("#sub2 .mi[data-app]", (xs) => xs.map((x) => x.getAttribute("data-app")));
  ok(demos.includes("portaventuranext") && demos.includes("tienda-stranger-things"), "Demos conserva PortAventuraNeXT y la tienda: " + demos.slice(0, 4).join(","));
} finally {
  await browser.close();
  server.close();
}
console.log(fallos.length ? "RESULTADO: " + fallos.length + " fallos" : "RESULTADO: todo PASS");
process.exit(fallos.length ? 1 : 0);
