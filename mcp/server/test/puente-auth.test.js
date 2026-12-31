import test from "node:test";
import assert from "node:assert/strict";
import { manejar } from "../src/index.js";
import { claveFlota } from "../src/yokup.js";
import { onRequestGet, onRequestPost } from "../../../functions/api/win95/maquinas.js";
import { COOKIE, emitir } from "../../../functions/_puerta.js";
import { leerRegistro } from "../../../functions/_puente-maquinas.js";

function memoria() {
  const m = new Map();
  return { get: async k => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); }, list: async () => ({ keys: [...m.keys()].map(name => ({ name })) }) };
}

async function montar({ bloquearIdentidad = false } = {}) {
  const k = n => "prueba-" + n + "-" + "x".repeat(24);
  const mech = {
    MCP_KEY: k("general"), MCP_KEY_PERSONA: "Wozniak",
    MCP_KEYS: JSON.stringify({ [k("jobs")]: { persona: "Jobs" }, [k("musk")]: { persona: "Musk" } }),
    MCP_KEY_HUANG: k("huang"), MCP_KEY_CONSEJO: k("consejo"),
    MCP_FLOTA_SEED: k("flota"), COUNCIL_MACHINE_TOKEN: k("council"),
    CONSEJERO_MENSAJES_TOKEN: k("mensajes"),
    AVISOS_SANDBOX_KEY: k("sandbox"), SITIO: "https://www.admira.live",
  };
  mech.ADMIRA_LIVE_DESDE = memoria();
  // Como producción: Pages no tiene COUNCIL_MACHINE_TOKEN.
  const pages = { RECORTE_KV: memoria(), PUERTA_FIRMA: "firma".repeat(10), CONSEJERO_MENSAJES_TOKEN: k("mensajes") };
  const paginasFetch = async (url, init) => {
    if (bloquearIdentidad) throw new Error("sin conexión");
    return manejar(new Request(url, init), mech, {});
  };
  const llamadas = [];
  const mcpFetch = async (url, init) => {
    const r = new Request(url, init);
    if (r.url.startsWith("https://www.admira.live/api/win95/maquinas")) {
      const res = await (r.method === "POST" ? onRequestPost : onRequestGet)({ request: r, env: pages, fetchImpl: paginasFetch });
      llamadas.push(res.status);
      return res;
    }
    return new Response("{}", { status: 404 });
  };
  async function llamar(key, name, args = {}, extra = {}) {
    const headers = { "content-type": "application/json", accept: "application/json, text/event-stream", ...extra };
    if (key) headers.authorization = "Bearer " + key;
    const r = await manejar(new Request("https://mcp.admira.live/mcp", {
      method: "POST", headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    }), mech, { fetch: mcpFetch });
    if (r.status !== 200) return { http: r.status };
    const j = await r.json();
    const t = j.result?.content?.[0]?.text;
    try { return { http: 200, ...JSON.parse(t) }; } catch { return { http: 200, errorMcp: t || JSON.stringify(j) }; }
  }
  return { mech, pages, llamar, paginasFetch, llamadas, k };
}

test("todas las claves válidas del MCP usan el puente sin COUNCIL_MACHINE_TOKEN en Pages", async () => {
  const t = await montar();
  const flota = await claveFlota(t.mech, "Arquitecto", "CursorCloud");
  const casos = [
    [t.mech.MCP_KEY, "WozniakGrokBot"],
    [t.k("jobs"), "JobsGrokBot"],
    [t.k("musk"), "MuskGrokBot"],
    [t.mech.MCP_KEY_HUANG, "HuangGrokBot"],
    [t.mech.MCP_KEY_CONSEJO, "MCP admira.live (clave compartida)"],
    [flota, "ArquitectoCursorCloud"],
  ];
  for (const [key, quien] of casos) {
    const antes = t.llamadas.length;
    const e = await t.llamar(key, "maquina_estado");
    assert.equal(e.status, 200, quien);
    assert.equal(e.ok, true);
    assert.equal(t.llamadas.length, antes + 1);
    const l = await t.llamar(key, "maquina_ejecutar", { maquina: "MBP14", comando: "sw_vers", espera: 0 });
    assert.equal(l.status, 200, quien);
    assert.equal(l.trabajo.estado, "en_cola");
    assert.equal(l.trabajo.quien, quien);
    const w = await t.llamar(key, "maquina_ejecutar", { maquina: "MBP14", comando: "mkdir /tmp/prueba-auth-puente", espera: 0 });
    assert.equal(w.trabajo.estado, "pendiente_aprobacion", quien);
    const d = await t.llamar(key, "maquina_ejecutar", { maquina: "MacStudio", comando: "shutdown -h now", espera: 0 });
    assert.equal(d.status, 403, quien);
    const ap = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/maquinas", {
      method: "POST", headers: { authorization: "Bearer " + key, "x-puente-origen": "MCP" },
      body: JSON.stringify({ accion: "aprobar", id: w.trabajo.id }),
    }), env: t.pages, fetchImpl: t.paginasFetch });
    assert.equal(ap.status, 403);
  }
  const reg = await leerRegistro(t.pages);
  assert.ok(reg.some(x => x.quien === "ArquitectoCursorCloud" && x.interfaz === "MCP admira.live · CursorCloud · Cursor"));
  const guardado = JSON.stringify(reg);
  for (const [key] of casos) assert.ok(!guardado.includes(key));
});

test("anónimos, claves falsas, kiosco, dispositivo, invitado y sandbox siguen sin acceso", async () => {
  const t = await montar();
  assert.equal((await t.llamar("", "maquina_estado")).http, 401);
  assert.equal((await t.llamar(t.k("falsa"), "maquina_ejecutar", { maquina: "03", comando: "hostname" })).http, 401);
  const cabeceras = [
    {},
    { authorization: "Bearer " + t.k("falsa") },
    { "x-puente-quien": "Carlos", "x-puente-origen": "MCP" },
    { authorization: "Bearer " + t.mech.AVISOS_SANDBOX_KEY },
    { authorization: "Bearer " + t.mech.COUNCIL_MACHINE_TOKEN, "x-council-token": t.mech.COUNCIL_MACHINE_TOKEN },
  ];
  for (const tipo of ["kiosco", "dispositivo", "invitado", "agente"]) {
    try {
      const c = await emitir(t.pages.PUERTA_FIRMA, tipo, "prueba");
      cabeceras.push({ cookie: COOKIE + "=" + c.valor });
    } catch { /* tipo de sesión inexistente */ }
  }
  for (const headers of cabeceras) {
    const g = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/maquinas?estado=1", { headers }), env: t.pages, fetchImpl: t.paginasFetch });
    assert.equal(g.status, 401, JSON.stringify(Object.keys(headers)));
    const p = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/maquinas", {
      method: "POST", headers, body: JSON.stringify({ accion: "ejecutar", maquina: "MBP14", comando: "sw_vers", espera: 0 }),
    }), env: t.pages, fetchImpl: t.paginasFetch });
    assert.equal(p.status, 401);
  }
  const antes = t.llamadas.length;
  const sb = await t.llamar(t.mech.AVISOS_SANDBOX_KEY, "maquina_estado", {}, { "x-sandbox-persona": "Jobs" });
  assert.ok(sb.errorMcp || sb.status === 401);
  assert.equal(t.llamadas.length, antes);
});

test("si Pages no puede consultar al MCP, el MCP usa el token interno que admite Pages", async () => {
  const t = await montar({ bloquearIdentidad: true });
  const e = await t.llamar(t.k("jobs"), "maquina_ejecutar", { maquina: "MBP16", comando: "mkdir /tmp/prueba-auth-fallback", espera: 0 });
  assert.equal(e.status, 200);
  assert.equal(e.trabajo.estado, "pendiente_aprobacion");
  assert.equal(e.trabajo.quien, "JobsGrokBot");
  assert.deepEqual(t.llamadas, [401, 401, 200]);
  delete t.pages.CONSEJERO_MENSAJES_TOKEN;
  const no = await t.llamar(t.k("jobs"), "maquina_estado");
  assert.equal(no.status, 401);
});
