// /consejeros (antes /asignaciones) — Carlos, 5-dic-2026 12:42: los 4 consejeros, qué hacen ahora y su histórico.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as lib from "./consejeros-lib.mjs";
import * as api from "./functions/api/consejeros/estado.js";
import { emitir, cookieDe } from "./functions/_puerta.js";
import vm from "node:vm";
const ctx = { globalThis: null }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("./assets/consejeros-estado.js", import.meta.url), "utf8"), ctx);
const CE = ctx.ConsejerosEstado;

const AHORA = 1796471627;
const JOBS = lib.CONSEJEROS.find((c) => c.persona === "Jobs");
const WOZ = lib.CONSEJEROS.find((c) => c.persona === "Wozniak");
const WALT = lib.CONSEJEROS.find((c) => c.persona === "Disney");
const it = (id, extra = {}) => ({ id, ts: AHORA - 100 * id % 5000, from_name: "status-web · Carlos", target_persona: "Jobs", status: "done", text: `Encargo ${id} para probar la tarjeta`, etiqueta: `#${id}.12.05`, project_id: null, ...extra });

test("los cuatro leyendas, con su rol y el dominio de su misión principal", () => {
  assert.deepEqual(lib.CONSEJEROS.map((c) => [c.nombre, c.rol, c.proyecto]),
    [["Jobs", "CEO", "admira.live"], ["Woz", "CTO", "xpaceos.com"], ["Lucas", "CSO", "pixeria.com"], ["Walt", "CCO", "admira.app"]]);
});

test("ahora: encargo propio en curso manda; cuenta los otros abiertos", () => {
  const propios = [it(1, { target_persona: "Wozniak", status: "in_progress", ack_at: AHORA - 50, text: "Mejorar los asistentes de Admira" }),
    it(2, { target_persona: "Wozniak", status: "in_progress", ts: AHORA - 9 }), it(3, { target_persona: "Wozniak", status: "done" })];
  const a = lib.ahora(WOZ, propios, {}, { modo: "reposo", mision: "otra cosa" }, AHORA);
  assert.equal(a.encargo, 2); assert.equal(a.estado, "en curso"); assert.equal(a.otrosEnCurso, 1);
  assert.match(a.fuente, /bandeja/);
});

test("ahora: sin encargo propio, un encargo reciente suyo a un DeepAgent aún abierto", () => {
  const deAgentes = { Oraculo: [it(10, { target_persona: "Oraculo", from_name: "status-web · Jobs", status: "pending", text: "Dibuja la bandera de Chipre en ASCII" })] };
  const a = lib.ahora(JOBS, [], deAgentes, null, AHORA);
  assert.match(a.texto, /^Esperando a Oraculo: /); assert.equal(a.encargo, 10);
  // uno de hace más de 24 h no cuenta como «ahora»
  const viejo = { Oraculo: [it(11, { target_persona: "Oraculo", from_name: "JobsGrokBot", status: "pending", ts: AHORA - 3 * 86400 })] };
  assert.equal(lib.ahora(JOBS, [], viejo, null, AHORA), null);
});

test("ahora: latido trabajando vigente; reposo = última misión; sin nada = null (sin inventar)", () => {
  const trab = lib.ahora(JOBS, [], {}, { modo: "trabajando", mision: null, origen: "actividad agente_encargar", at: AHORA - 10, caducado: false }, AHORA);
  assert.equal(trab.estado, "trabajando"); assert.match(trab.texto, /DeepAgent/);
  const cad = lib.ahora(JOBS, [], {}, { modo: "trabajando", mision: null, at: AHORA - 9999, caducado: true }, AHORA);
  assert.equal(cad, null);
  const rep = lib.ahora(WOZ, [], {}, { modo: "reposo", mision: "3 mejoras Alsea", encargo: 8140, at: AHORA - 5000 }, AHORA);
  assert.equal(rep.estado, "en reposo"); assert.equal(rep.encargo, 8140);
  assert.equal(lib.ahora(WALT, [], {}, null, AHORA), null);
});

test("histórico: une recibidos y encargados a DeepAgents, sin repetidos y por fecha", () => {
  const propios = [it(5, { target_persona: "Jobs", ts: AHORA - 500 })];
  const deAgentes = {
    Neo: [it(6, { target_persona: "Neo", from_name: "status-web · Jobs", ts: AHORA - 100 }), it(7, { target_persona: "Neo", from_name: "status-web · Huang", ts: AHORA - 50 })],
    Trinity: [it(5, { target_persona: "Jobs", from_name: "JobsGrokBot", ts: AHORA - 500 })],
  };
  const h = lib.historico(JOBS, propios, deAgentes);
  assert.deepEqual(h.map((e) => e.encargo), [6, 5]); // el 7 es de Huang
  assert.equal(h[0].dir, "encargado"); assert.equal(h[0].con, "Neo");
  assert.equal(h.filter((e) => e.encargo === 5).length, 1);
});

test("histórico: máximo 12 entradas y la evidencia solo si es una captura de api.yokup.com", () => {
  const muchos = Array.from({ length: 30 }, (_, i) => it(100 + i, { ts: AHORA - i * 10 }));
  assert.equal(lib.historico(JOBS, muchos, {}).length, lib.MAX_HISTORICO);
  const det = { 5: { evidencias: [{ image: "https://evil.example/x.png", captured_at: 9 }, { image: "https://api.yokup.com/media/ok.png", titulo: "Bandera", captured_at: 3 }] } };
  const h = lib.historico(JOBS, [it(5)], {}, det);
  assert.equal(h[0].evidencia.image, "https://api.yokup.com/media/ok.png");
  assert.equal(lib.evidenciaDe({ evidencias: [{ image: "https://evil.example/x.png" }] }), null);
});

test("nada privado en la página: ni IPs, ni correos, ni claves en los títulos ni en el remitente", () => {
  const sucio = it(20, { text: "Entra por ssh a 192.168.1.5 con la clave", from_name: "status-web · jobs@admira.com" });
  const e = lib.entrada(sucio, "recibido");
  assert.equal(e.titulo, "(contenido reservado)"); assert.equal(e.con, null);
  assert.equal(lib.titulo("Escribe a carlos@admira.com hoy"), "");
  assert.equal(lib.remitenteVisible("status-web · Jobs"), "Jobs");
  assert.doesNotMatch(JSON.stringify(lib.entrada(it(21, { text: "Usa el token ghp_abcdef123456 aquí" }), "recibido")), /ghp_/);
});

test("título: 3-8 palabras, sin la línea [entrega] ni canal ni fragmentos cortados", () => {
  assert.equal(lib.titulo("[entrega] equipo=macbookpro16 agente=oraculo modo=cli\nCierra tu #8144 (bandera de Chipre ASCII). Ya está"), "Cierra tu #8144");
  assert.equal(lib.titulo("[chat-coetaneos] Carlos Silva → Steve Jobs · hilo compartido admira.live"), "Carlos Silva → Steve Jobs · hilo compartido…");
  assert.doesNotMatch(lib.titulo("Prueba interna Jobs → Oráculo (Carlos, 5-dic 12:11 Madrid): d"), /: d$/);
});

// ── API ─────────────────────────────────────────────────────────────────────────────────────────────────────
const FIRMA = "f".repeat(40);
function remoto({ detalle = true } = {}) {
  const vistos = [];
  const f = async (u) => {
    u = String(u); vistos.push(u);
    if (u.includes("/consejeros/latido")) return new Response(JSON.stringify({ ok: true, consejeros: { Jobs: { modo: "reposo", mision: "Lanzadera", at: AHORA - 60, caducado: false } } }), { status: 200 });
    if (u.includes("/api/bot-inbox/")) {
      if (!detalle) return new Response("no", { status: 500 });
      const id = Number(u.split("/").pop());
      return new Response(JSON.stringify({ ok: true, item: { id, text: `Texto completo ${id}`, evidencias: [{ image: "https://api.yokup.com/media/p.png", titulo: "Resultado", captured_at: 5 }] } }), { status: 200 });
    }
    const p = new URL(u).searchParams.get("persona");
    const items = p === "Jobs" ? [it(30, { target_persona: "Jobs", status: "in_progress", text: "Parte del día" })]
      : p === "Oraculo" ? [it(31, { target_persona: "Oraculo", from_name: "status-web · Jobs", text: "Dibujar bandera de Chipre en ASCII" })] : [];
    return new Response(JSON.stringify({ ok: true, items }), { status: 200 });
  };
  return { f, vistos };
}

test("API: 4 fichas con ahora, histórico y proof of play; la llave de panel no sale en la respuesta", async () => {
  const { f, vistos } = remoto();
  const d = await api.construir({ env: { ADMIRA_TELEGRAM_PANEL_KEY: "LLAVE-SECRETA-123" }, fetchImpl: f, ahoraS: AHORA });
  assert.equal(d.ok, true);
  assert.deepEqual(d.consejeros.map((c) => c.nombre), ["Jobs", "Woz", "Lucas", "Walt"]);
  const jobs = d.consejeros[0];
  assert.equal(jobs.ahora.encargo, 30); assert.equal(jobs.ahora.estado, "en curso");
  assert.deepEqual(jobs.historico.map((e) => [e.encargo, e.dir]).sort((a, b) => a[0] - b[0]), [[30, "recibido"], [31, "encargado"]]);
  assert.ok(jobs.historico.every((e) => e.evidencia && e.evidencia.image.startsWith("https://api.yokup.com/media/")));
  assert.equal(jobs.con_proof, 2);
  assert.equal(d.consejeros[1].ahora, null); // Woz sin datos → null, no inventado
  assert.doesNotMatch(JSON.stringify(d), /LLAVE-SECRETA/);
  assert.ok(vistos.length <= 20, "pocas subpeticiones");
});

test("API: sin llave de panel no hay capturas y lo dice (sin_detalle = -1); sin bandeja, ok=false", async () => {
  const d = await api.construir({ env: {}, fetchImpl: remoto().f, ahoraS: AHORA });
  assert.equal(d.sin_detalle, -1); assert.ok(d.consejeros[0].historico.every((e) => e.evidencia === null));
  const roto = await api.construir({ env: {}, fetchImpl: async () => new Response("x", { status: 503 }), ahoraS: AHORA });
  assert.equal(roto.ok, false); assert.equal(roto.consejeros[0].ahora, null); assert.equal(roto.latido_ok, false);
});

test("API: es privada: sin cookie 401; con la cookie de la puerta de una persona, 200", async () => {
  const env = { PUERTA_FIRMA: FIRMA };
  const req = (h = {}) => new Request("https://www.admira.live/api/consejeros/estado", { headers: h });
  const r401 = await api.onRequestGet({ request: req(), env, fetchImpl: remoto().f });
  assert.equal(r401.status, 401);
  const c = await emitir(FIRMA, "persona", "prueba");
  const cookie = cookieDe(c.valor, c.maxAge);
  const r = await api.onRequestGet({ request: req({ cookie: cookie.split(";")[0] }), env, fetchImpl: remoto().f });
  assert.equal(r.status, 200); assert.equal((await r.json()).consejeros.length, 4);
});

// ── Vista del navegador ─────────────────────────────────────────────────────────────────────────────────────
test("vista: une ficha y tarjeta de la flota; lo que falta queda en null", () => {
  const ficha = { persona: "Jobs", nombre: "Jobs", rol: "CEO", proyecto: "admira.live", ahora: { texto: "x", estado: "trabajando" }, latido: { ts: AHORA - 300 }, historico: [{ titulo: "a" }], con_proof: 1 };
  const t = { agente: "Jobs", maquina: "MacBookPro16", haceS: 400, abiertos: 5, bloqueados: 1, hechasHoy: [{}], appMaquinas: [{ corta: "MBP16" }, { corta: "Mini" }] };
  const v = CE.vista(ficha, t, AHORA);
  assert.equal(v.maquina, "MacBookPro16"); assert.equal(v.luz, "verde"); assert.deepEqual(Array.from(v.appsAbiertas), ["MBP16", "Mini"]);
  assert.equal(v.ultimoLatido, AHORA - 300); assert.equal(v.ultimoLatidoEdad, "hace 5 min"); assert.equal(v.hechasHoy, 1);
  const vacio = CE.vista({ persona: "Lucas", nombre: "Lucas", historico: [] }, null, AHORA);
  assert.equal(vacio.maquina, null); assert.equal(vacio.ultimoLatido, null); assert.equal(vacio.abiertos, null); assert.equal(vacio.luz, "gris");
});

test("vista: edad, hora de Madrid y filtro del histórico", () => {
  assert.equal(CE.edad(30), "hace 30 s"); assert.equal(CE.edad(7 * 60), "hace 7 min"); assert.equal(CE.edad(3 * 3600), "hace 3 h"); assert.equal(CE.edad(3 * 86400), "hace 3 días"); assert.equal(CE.edad(null), null);
  assert.match(CE.fecha(1796471627), /^0?5\/12,? 12:53$/);
  const h = [{ titulo: "Bandera de Chipre", etiqueta: "#1", estado: "done", con: "Oraculo" }, { titulo: "Alsea", etiqueta: "#2", estado: "blocked", con: "x" }];
  assert.equal(CE.filtrar(h, "oráculo").length, 1); assert.equal(CE.filtrar(h, "").length, 2); assert.equal(CE.filtrar(h, "zzz").length, 0);
});

// ── Página, barra y alias ───────────────────────────────────────────────────────────────────────────────────
test("página: Consejeros arriba y debajo lo de siempre (Consejo de 8 roles y máquinas)", () => {
  const h = readFileSync("consejeros/index.html", "utf8");
  assert.match(h, /<title>Consejeros · /); assert.match(h, /data-yk-title="CONSEJEROS"/); assert.match(h, /<h1>Consejeros /);
  assert.doesNotMatch(h, /<h1>Asignaciones/);
  assert.ok(h.indexOf('id="cons"') < h.indexOf('id="members"') && h.indexOf('id="members"') < h.indexOf('id="machines"'), "tarjetas → Consejo → máquinas");
  assert.match(h, /consejeros-estado\.js/); assert.match(h, /consejeros\/consejeros\.js/);
  const js = readFileSync("consejeros/consejeros.js", "utf8");
  assert.match(js, /\/api\/consejeros\/estado/); assert.match(js, /\/api\/flota\/trabajando/);
  assert.doesNotMatch(js, /innerHTML\s*=/, "texto de datos siempre con textContent");
});

test("alias: /asignaciones sigue viva y lleva a /consejeros (redirección y respaldo en la propia página)", () => {
  assert.match(readFileSync("_redirects", "utf8"), /^\/asignaciones\/? +\/consejeros\/ +301$/m);
  const stub = readFileSync("asignaciones/index.html", "utf8");
  assert.match(stub, /location\.replace\("\/consejeros\/" \+ location\.search \+ location\.hash\)/);
  assert.match(stub, /http-equiv="refresh" content="0; url=\/consejeros\/"/);
});

test("barra: la pestaña se llama Consejeros / Counselors en las tres superficies y no queda «Asignaciones»", () => {
  const home = readFileSync("index.html", "utf8"), bar = readFileSync("admira-bar.js", "utf8"), marco = readFileSync("yk-frame.js", "utf8");
  assert.match(home, /data-en="🧩 Counselors">🧩 Consejeros<\/a>/); assert.match(bar, /t: "🧩 Consejeros",\s+en: "🧩 Counselors"/); assert.match(marco, /"🧩 Consejeros",\s+"🧩 Counselors"/);
  for (const f of [home, bar, marco]) assert.doesNotMatch(f, /🧩 Asignaciones|🧩 Assignments/);
});
