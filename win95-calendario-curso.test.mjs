// Prueba del «trabajo en curso» del Diario por horas (Carlos t517u, 14-dic-2026).
import test from "node:test";
import assert from "node:assert/strict";
import { consejeroCanonico, normalizarCurso, aplicarCurso, bitacoraDeCurso, cursoDeConsejeros, entradasCurso } from "./win95-calendario-curso-lib.mjs";
import { diarioHtml } from "./win95-calendario-ui.mjs";

const AHORA = Date.parse("2026-12-14T10:30:00Z"); // 11:30 Madrid

test("nombres canónicos", () => {
  assert.equal(consejeroCanonico("Huang"), "Jensen");
  assert.equal(consejeroCanonico("TrinityAdmiraNeXT03"), "Mira");
  assert.equal(consejeroCanonico("Ive"), "Jony");
  assert.equal(consejeroCanonico("Lasseter"), "Lasseter");
  assert.equal(consejeroCanonico("nadie"), "");
});

test("el inicio es obligatorio al empezar", () => {
  assert.equal(normalizarCurso({ consejero: "Jobs", tema: "StreamDeck" }, AHORA).ok, false);
  const n = normalizarCurso({ consejero: "Jobs", tema: "StreamDeck", maquina: "AdmiraNeXT01", interfaz: "Grok Bot", inicio: "10:05" }, AHORA);
  assert.equal(n.ok, true);
  assert.equal(n.parte.inicio, Date.parse("2026-12-14T09:05:00Z"));
});

test("sin señal si nadie declara; en curso si hay parte o latido", () => {
  const latido = { consejeros: { Jobs: { modo: "reposo", desde: AHORA / 1000 - 3600, at: AHORA / 1000 - 3600 }, Huang: { modo: "trabajando", caducado: false, mision: "Consumo", desde: AHORA / 1000 - 1800, at: AHORA / 1000 } } };
  let partes = {};
  let r = aplicarCurso(partes, normalizarCurso({ consejero: "Trinity", tema: "Mejoras de Win95", maquina: "AdmiraNeXT03", interfaz: "Grok Bot", inicio: "10:43" }, AHORA).parte, AHORA);
  partes = r.almacen;
  const c = cursoDeConsejeros({ partes, latido, bitacora: [], fecha: "2026-12-14", ahora: AHORA });
  const por = Object.fromEntries(c.filas.map((f) => [f.consejero, f]));
  assert.equal(por.Jobs.estado, "sin señal");
  assert.equal(por.Jensen.estado, "en curso");
  assert.equal(por.Jensen.tema, "Consumo");
  assert.equal(por.Mira.estado, "en curso");
  assert.equal(por.Mira.inicioHora, "10:43");
  assert.equal(por.Mira.maquina, "AdmiraNeXT03");
  assert.equal(por.Jony.estado, "sin señal");
  assert.equal(por.Lasseter.estado, "sin señal");
  const e = entradasCurso(c, "2026-12-14");
  assert.equal(e.length, 2);
  assert.ok(e.every((x) => x.tipo === "curso" && x.estado === "en curso"));
  const html = diarioHtml({ ok: true, hoy: true, fecha: "2026-12-14", generadoHora: "11:30", entradas: e, fuentes: [], curso: c }, { hora: "todo" });
  assert.match(html, /Trabajo en curso ahora/);
  assert.match(html, /sin señal/);
  assert.match(html, /AdmiraNeXT03 · Grok Bot/);
  assert.match(html, /desde las 10:43/);
  // Terminar: deja de estar en curso
  const t = aplicarCurso(partes, normalizarCurso({ accion: "terminar", consejero: "Mira", resultado: "Publicado" }, AHORA + 60000).parte, AHORA + 60000);
  const c2 = cursoDeConsejeros({ partes: t.almacen, latido, bitacora: [], fecha: "2026-12-14", ahora: AHORA + 60000 });
  assert.equal(c2.filas.find((f) => f.consejero === "Mira").estado, "sin señal");
  assert.equal(bitacoraDeCurso(t.registro, "hecho").estado, "hecho");
  // Vencido sin renovar: sin señal
  const c3 = cursoDeConsejeros({ partes, latido, bitacora: [], fecha: "2026-12-14", ahora: AHORA + 91 * 60000 });
  assert.equal(c3.filas.find((f) => f.consejero === "Mira").estado, "sin señal");
});

test("endpoints: parte en curso con token, bitácora y diario de hoy", async () => {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const { onRequestGet: cursoGet, onRequestPost: cursoPost } = await import("./functions/api/win95/calendario/curso.js");
  const { onRequestGet: diarioGet } = await import("./functions/api/win95/calendario/diario.js");
  const { onRequestGet: bitGet } = await import("./functions/api/win95/calendario/bitacora.js");
  const m = new Map();
  const KV = { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); } };
  const FIRMA = "x".repeat(48), TOKEN = "token-del-consejo-de-prueba-1234567890";
  const env = { CONSUMOS_KV: KV, CONSUMOS_LECTURAS_TOKEN: TOKEN, PUERTA_FIRMA: FIRMA };
  const cookie = COOKIE + "=" + (await emitir(FIRMA, "persona", "carlos")).valor;
  const ahora = Date.parse("2026-12-14T10:30:00Z");
  const latido = { consejeros: { Jobs: { modo: "reposo", at: ahora / 1000 - 40000 }, Huang: { modo: "reposo", at: ahora / 1000 - 3000 } } };
  const fetchImpl = async (u) => {
    const s = String(u && u.url ? u.url : u);
    if (s.includes("consejeros/latido")) return new Response(JSON.stringify(latido), { status: 200 });
    return new Response("{}", { status: 404 });
  };
  const base = "https://www.admira.live/api/win95/calendario/curso";
  const post = (body, tok = true) => cursoPost({ request: new Request(base, { method: "POST", headers: { "content-type": "application/json", ...(tok ? { "X-Council-Token": TOKEN } : {}) }, body: JSON.stringify(body) }), env, fetchImpl, ahora });
  assert.equal((await post({ consejero: "Jobs", tema: "StreamDeck", inicio: "10:05" }, false)).status, 401);
  assert.equal((await post({ consejero: "Jobs", tema: "StreamDeck" })).status, 400);
  let r = await post({ consejero: "Jobs", tema: "StreamDeck", maquina: "AdmiraNeXT01", interfaz: "Grok Bot", inicio: "10:05" });
  assert.equal(r.status, 200);
  r = await post({ consejero: "TrinityAdmiraNeXT03", tema: "Mejoras de Win95", maquina: "AdmiraNeXT03", interfaz: "Grok Bot", inicio: "10:43" });
  assert.equal(r.status, 200);
  r = await cursoGet({ request: new Request(base, { headers: { Cookie: cookie } }), env, fetchImpl, ahora });
  let j = await r.json();
  const por = Object.fromEntries(j.curso.filas.map((f) => [f.consejero, f]));
  assert.equal(por.Jobs.estado, "en curso"); assert.equal(por.Mira.estado, "en curso"); assert.equal(por.Jensen.estado, "sin señal");
  r = await diarioGet({ request: new Request("https://www.admira.live/api/win95/calendario/diario?dia=2026-12-14", { headers: { Cookie: cookie } }), env, fetchImpl, ahora });
  j = await r.json();
  const cursos = j.entradas.filter((e) => e.tipo === "curso");
  assert.equal(cursos.length, 2);
  assert.deepEqual(cursos.map((e) => e.hora).sort(), ["10:05", "10:43"]);
  assert.ok(j.fuentes.some((f) => f.id === "curso"));
  assert.equal(j.curso.filas.length >= 5, true);
  r = await bitGet({ request: new Request("https://www.admira.live/api/win95/calendario/bitacora?dia=2026-12-14", { headers: { Cookie: cookie } }), env, fetchImpl, ahora });
  j = await r.json();
  assert.equal(j.entradas.filter((e) => e.estado === "en curso").length, 2);
  // Terminar: la bitácora pasa a hecho y el diario ya no lo enseña en curso
  r = await post({ accion: "terminar", consejero: "Jobs", resultado: "StreamDeck listo" });
  assert.equal(r.status, 200);
  r = await bitGet({ request: new Request("https://www.admira.live/api/win95/calendario/bitacora?dia=2026-12-14", { headers: { Cookie: cookie } }), env, fetchImpl, ahora });
  j = await r.json();
  const jobs = j.entradas.find((e) => e.autor === "Jobs");
  assert.equal(jobs.estado, "hecho");
  r = await diarioGet({ request: new Request("https://www.admira.live/api/win95/calendario/diario?dia=2026-12-14", { headers: { Cookie: cookie } }), env, fetchImpl, ahora });
  j = await r.json();
  assert.equal(j.entradas.filter((e) => e.tipo === "curso").length, 1);
  assert.ok(j.entradas.some((e) => e.bitacoraId && /Jobs/.test(e.quien || "") && e.estado === "hecho"));
});
