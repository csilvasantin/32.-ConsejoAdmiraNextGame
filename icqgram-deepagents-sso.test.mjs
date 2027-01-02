// ICQGram · grupo DeepAgents sin segundo login (Carlos, 29-12-2026):
// «si ya estoy loginado en win95 no me tengo que volver a loginar para acceder a los deepagents de ICQGram».
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from "./functions/_puerta.js";
import { onRequestGet as sesionGet } from "./functions/api/chat/sesion.js";
import { onRequestGet as salaGet } from "./functions/api/chat/sala-comun.js";

const html = fs.readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
const cliente = fs.readFileSync(new URL("./assets/chat-hilo-client.js", import.meta.url), "utf8");

function almacen() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
function cargarCliente({ sesionServidor, localStorage = almacen() }) {
  const llamadas = [];
  const listeners = {};
  const ctx = {
    localStorage, sessionStorage: almacen(),
    location: { hostname: "localhost" },
    document: { head: { appendChild() {} }, createElement: () => ({}) },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
    addEventListener(t, f) { (listeners[t] ||= []).push(f); },
    dispatchEvent(e) { (listeners[e.type] || []).forEach((f) => f(e)); },
    fetch: async (url) => {
      llamadas.push(String(url));
      const st = sesionServidor ? 200 : 401;
      return { ok: st === 200, status: st, json: async () => (sesionServidor ? { ok: true, email: "csilva@admira.com", nombre: "Carlos" } : { ok: false }) };
    },
    setTimeout, clearTimeout,
  };
  ctx.window = ctx;
  vm.runInNewContext(cliente, ctx);
  return { C: ctx.ChatHiloClient, llamadas, ctx };
}

test("cliente: comprobarSesion pregunta al servidor aunque falte la pista local y reconoce la sesión de Win95", async () => {
  const { C, llamadas } = cargarCliente({ sesionServidor: true });
  assert.equal(C.credencial(), "", "sin pista local ni ID token");
  assert.equal(await C.comprobarSesion(), true);
  assert.ok(llamadas.some((u) => u.includes("/api/chat/sesion")));
  assert.equal(C.credencial(), "sesion", "tras confirmar el servidor, la credencial es la sesión (cookie HttpOnly)");
});

test("cliente: sin sesión en el servidor comprobarSesion devuelve false y no inventa credencial", async () => {
  const { C } = cargarCliente({ sesionServidor: false });
  assert.equal(await C.comprobarSesion(), false);
  assert.equal(C.credencial(), "");
});

test("cliente: la sesión confirmada vale aunque localStorage esté bloqueado", async () => {
  const bloqueado = { getItem() { throw new Error("bloqueado"); }, setItem() { throw new Error("bloqueado"); }, removeItem() { throw new Error("bloqueado"); } };
  const { C } = cargarCliente({ sesionServidor: true, localStorage: bloqueado });
  assert.equal(await C.comprobarSesion(), true);
  assert.equal(C.credencial(), "sesion");
});

test("Win95: DeepAgents comprueba la sesión del servidor antes de pedir login y se actualiza sola", () => {
  const prompt = html.slice(html.indexOf("function loginPrompt(cg){"), html.indexOf("function loginMostrar(cg){"));
  assert.match(prompt, /icqComprobarSesion\(\)/);
  assert.doesNotMatch(prompt, /cargarGoogle/, "no se lanza Google One Tap antes de saber si hay sesión");
  assert.match(html, /if\(ok\)\{ icqReabrir\(cg\); return; \}/);
  assert.match(html, /function openSalaChat\(modo\)[\s\S]*?if\(!C\|\|!C\.credencial\(\)\)\{ loginPrompt\(salaContacto\(\)\); return; \}/);
  assert.match(html, /window\.addEventListener\('chat-hilo-sesion',icqSesionRevisar\)/);
  assert.match(html, /window\.addEventListener\('storage'/);
  assert.match(html, /\/assets\/chat-hilo-client\.js\?v=20270102-1a1v2/);
});

const FIRMA = "firma-prueba-icqgram-sso-0123456789abcdef0123456789";
const env = { PUERTA_FIRMA: FIRMA, CONSUMOS_LECTURAS_TOKEN: "x".repeat(32) };
async function cookie(tipo, sujeto) {
  const c = await emitirPuerta(FIRMA, tipo, sujeto);
  return COOKIE_PUERTA + "=" + c.valor;
}
const get = (ruta, ck) => new Request("https://www.admira.live" + ruta, { headers: { ...(ck ? { Cookie: ck } : {}), Authorization: "Bearer sesion" } });

test("servidor: sesión Win95 de persona => /api/chat/sesion ok (DeepAgents sin login)", async () => {
  const r = await sesionGet({ request: get("/api/chat/sesion", await cookie("persona", "csilva@admira.com")), env });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.ok, true);
  assert.equal(d.email, "csilva@admira.com");
});

test("servidor: sin sesión => 401 (se pide login)", async () => {
  const r = await sesionGet({ request: get("/api/chat/sesion", ""), env });
  assert.equal(r.status, 401);
});

test("servidor fail-closed: kiosco, dispositivo, invitado y agente no abren la sesión del chat ni la sala DeepAgents", async () => {
  for (const [tipo, sujeto] of [["kiosco", "kiosco-1"], ["dispositivo", "admiranext03:1"], ["invitado", "win95-next"], ["agente", "neo"]]) {
    const ck = await cookie(tipo, sujeto);
    const s = await sesionGet({ request: get("/api/chat/sesion", ck), env });
    assert.equal(s.status, 401, tipo + " en /api/chat/sesion");
    const sala = await salaGet({ request: get("/api/chat/sala-comun?limite=80&sala=deepagents", ck), env });
    assert.equal(sala.status, 401, tipo + " en sala DeepAgents");
  }
  const anon = await salaGet({ request: get("/api/chat/sala-comun?limite=80&sala=deepagents", ""), env });
  assert.equal(anon.status, 401);
});
