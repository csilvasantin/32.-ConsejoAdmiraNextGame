import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { onRequestGet, onRequestPost } from "./functions/api/win95/energia.js";
import { emitir, COOKIE } from "./functions/_puerta.js";

const FIRMA = "firma-de-prueba-win95-energia-avisos-0123456789";
const U = "https://www.admira.live/api/win95/energia";
test("Energía: las sesiones rechazadas reciben el motivo y no encolan órdenes", async () => {
  const m = new Map();
  const env = { PUERTA_FIRMA: FIRMA, WIN95_ENERGIA_REAL: "1", CHAT_KV: { get: async (k) => m.get(k) ?? null, put: async (k, v) => m.set(k, v) } };
  const casos = [[null, "", 401, "sin-sesion", /No hay una sesión personal/], ["dispositivo", "pc-03.1", 401, "dispositivo", /sesión de equipo de AdmiraNeXT03/],
    ["kiosco", "k", 403, "kiosco", /kiosco/], ["invitado", "i", 401, "invitado", /invitado/]];
  for (const [tipo, s, status, codigo, re] of casos) {
    const cookie = tipo ? COOKIE + "=" + (await emitir(FIRMA, tipo, s)).valor : "";
    const g = await onRequestGet({ request: new Request(U, { headers: { cookie } }), env, fetchImpl: async () => new Response("{}", { status: 404 }) });
    // Se conserva el permiso de lectura que ya tenía el kiosco; escribir sigue prohibido.
    if (tipo === "kiosco") assert.equal(g.status, 200);
    else {
      assert.equal(g.status, 401, String(tipo));
      assert.equal((await g.json()).codigo, codigo);
    }
    const p = await onRequestPost({ request: new Request(U, { method: "POST", headers: { cookie, origin: "https://www.admira.live", "content-type": "application/json" }, body: JSON.stringify({ accion: "encender", pcs: ["admiranext01"], pin: "0000", confirmar: true }) }), env, fetchImpl: async () => new Response("{}", { status: 404 }) });
    assert.equal(p.status, status);
    const d = await p.json();
    assert.match(d.detalle, re);
    assert.equal(d.pcs, undefined);
  }
  assert.equal(m.size, 0);
});

test("Energía UI: sin acceso no dice que el servidor esté en simulación ni que el ejecutor no dé datos", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  const fn = (n) => { const i = html.indexOf("function " + n + "("); assert.ok(i >= 0, n); return html.slice(i, html.indexOf("\n}\n", i) + 3); };
  const els = {};
  const qs = (k) => els[k] ||= { textContent: "", hidden: false, style: {}, classList: { toggle() {}, remove() {}, add() {} }, setAttribute() {}, addEventListener() {}, value: "1234" };
  let envios = 0;
  const ctx = { qs, window: {}, location: {}, ENERGIA_PCS: ["admiranext01"], energiaEtiqueta: (x) => x, ENERGIA: { datos: null, fallo: null, pedido: { accion: "encender", pcs: ["admiranext01"] } }, fetch: () => { envios++; } };
  vm.createContext(ctx);
  for (const n of ["energiaEntrarConGoogle", "energiaErrorRespuesta", "energiaAviso", "energiaServidorReal", "energiaPintarToggle", "energiaPedirTextos", "energiaEnviar"]) vm.runInContext(fn(n), ctx);
  ctx.ENERGIA.fallo = ctx.energiaErrorRespuesta({ status: 401 }, { error: "sesion", detalle: "Esta es la sesión de equipo de AdmiraNeXT03.", requiereLogin: true });
  ctx.energiaPintarToggle(); ctx.energiaAviso(); ctx.energiaEnviar();
  assert.match(qs("#energiaPedirAviso").textContent, /AdmiraNeXT03/);
  assert.doesNotMatch(qs("#energiaPedirAviso").textContent, /simulación/);
  assert.equal(qs("#energiaLogin").hidden, false);
  assert.equal(qs("#energiaPedirLoginFila").hidden, false, "el cuadro de confirmación ofrece Entrar con Google");
  assert.equal(envios, 0);
  ctx.ENERGIA.fallo = null; ctx.ENERGIA.datos = { ok: true, modo: "simulacion", ejecutor: { vivo: false, ultimo: "09:00" } };
  ctx.energiaPintarToggle(); ctx.energiaAviso();
  assert.equal(qs("#energiaPedirLoginFila").hidden, true);
  assert.match(qs("#energiaPedirAviso").textContent, /solo simulación/);
  assert.match(qs("#energiaAvisoTexto").textContent, /DGX Spark/);
  ctx.ENERGIA.datos = { ok: true, modo: "real", ejecutor: { vivo: true } };
  ctx.energiaPintarToggle(); ctx.energiaAviso();
  assert.match(qs("#energiaPedirAviso").textContent, /REAL/);
  assert.equal(qs("#energiaAvisoAcceso").hidden, true);
});
