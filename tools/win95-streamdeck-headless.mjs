#!/usr/bin/env node
/* Servidor local para probar la Demo StreamDeck de Win95 con Chrome headless (sin login real):
 *  - sirve el árbol del repo y sustituye auth-gate por un stub de sesión;
 *  - /api/win95/streamdeck usa el servidor REAL (functions/api/win95/streamdeck.js) con sesión firmada de prueba
 *    y lee de verdad admira.store (vía curl); /__sim?modo=activo|reposo|caido|real simula transiciones para ver el registro;
 *  - /api/win95/equipos lee el registro público de la flota (solo nombres y estados) para el mando Flota Terminator.
 * Uso: node tools/win95-streamdeck-headless.mjs 8830
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { onRequestGet } from "../functions/api/win95/streamdeck.js";
import { emitir, COOKIE } from "../functions/_puerta.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = +process.argv[2] || 8830;
const FIRMA = "firma-de-prueba-win95-streamdeck-headless-0123456789";
const cookie = `${COOKIE}=${(await emitir(FIRMA, "persona", "arquitecto")).valor}`;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8" };
const AUTH_STUB = `document.documentElement.classList.remove("gate-locked");window.admiraGateUser=function(){return{email:"prueba@admira.live",agent:false,readOnly:false}};window.admiraGateCsrf=function(){return"test"};window.admiraGateCredential=function(){return""};window.admiraGateLogout=function(){return Promise.resolve()};`;
let sim = { modo: "real", n: 0 };

function curl(url) {
  return execFileSync("curl", ["-s", "-m", "20", "-D", "/dev/stderr", url], { maxBuffer: 8 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
}
function curlJson(url) { return JSON.parse(execFileSync("curl", ["-s", "-m", "20", url], { maxBuffer: 8 * 1024 * 1024 }).toString()); }
const fetchImpl = async (url) => {
  if (String(url).endsWith("/api/estado")) {
    const e = curlJson(url);
    const ahora = Date.now();
    if (sim.modo === "real") return new Response(JSON.stringify(e), { status: 200 });
    e.ahora = ahora; e.visto = ahora - 700;
    if (sim.modo === "activo") { sim.n++; e.reposo = { estado: "activo", desde: ahora - 300, ts: ahora, fuente: "streamdeck-xl" }; if (sim.n % 2) e.hash = "aaaaaaaaaaaaaaaa"; }
    if (sim.modo === "caido") { e.visto = ahora - 60000; e.enLinea = false; }
    return new Response(JSON.stringify(e), { status: 200 });
  }
  const png = execFileSync("curl", ["-s", "-m", "20", url], { maxBuffer: 8 * 1024 * 1024 });
  return new Response(png, { status: 200, headers: { "content-type": "image/png", etag: '"x"' } });
};

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/__sim") { sim = { modo: u.searchParams.get("modo") || "real", n: 0 }; res.end("ok " + sim.modo); return; }
  if (u.pathname === "/auth-gate.js") { res.writeHead(200, { "content-type": "text/javascript" }); res.end(AUTH_STUB); return; }
  if (u.pathname === "/api/win95/streamdeck") {
    const r = await onRequestGet({ request: new Request("https://www.admira.live" + req.url, { headers: { Cookie: cookie } }), env: { PUERTA_FIRMA: FIRMA }, fetchImpl });
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  if (u.pathname === "/api/win95/equipos") { res.writeHead(200, { "content-type": "application/json" }); res.end(execFileSync("curl", ["-s", "-m", "20", "https://www.admira.live/api/win95/equipos"])); return; }
  if (u.pathname.startsWith("/api/")) { res.writeHead(404, { "content-type": "application/json" }); res.end('{"ok":false}'); return; }
  let p = path.join(ROOT, decodeURIComponent(u.pathname === "/" || u.pathname === "/win95" ? "/windows95/index.html" : u.pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end("no"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(p).pipe(res);
}).listen(PORT, "127.0.0.1", () => console.log("listo http://127.0.0.1:" + PORT));
