import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGENTES_MISIONES, TIPO_ES, tipoEsDirecta, MARCA_ASUNTO, DIRECTA_URL,
  agentePorIdONombre, agenteIdDeNombre, estadoDirecta, validarDirecta,
  itemDirecta, listaDirectas, upsertDirecta, contarMisionesAgente,
  esMisionDeAgente, mezclarDirectas, idDirectaOk,
  parejasDirecta, cuerpoAvisoConsejero,
} from "./win95-misiones-directas-lib.mjs";
import { onRequestGet, onRequestPost } from "./functions/api/win95/misiones/directa.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const AHORA = Date.parse("2026-12-01T08:20:00Z"); // 09:20 Madrid

function memKV() {
  const m = new Map();
  return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); }, m };
}
const TOKEN = "s3creto-de-maquina-super-largo";
const envDe = (kv) => ({ CONSUMOS_KV: kv, CONSUMOS_LECTURAS_TOKEN: TOKEN });
const post = (body, headers = {}) => new Request("https://www.admira.live/api/win95/misiones/directa", {
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(body),
});
const get = (q = "", headers = {}) => new Request("https://www.admira.live/api/win95/misiones/directa" + q, {
  headers: { accept: "application/json", ...headers },
});

test("censo: Trinity, Neo, Oráculo, Morfeo y Smith (CLI desde AdmiraNeXT03, t499u)", () => {
  assert.deepEqual(AGENTES_MISIONES.map((a) => a.id), ["trinity", "neo", "oraculo", "morfeo", "smith"]);
  assert.equal(agentePorIdONombre("Smith").id, "smith");
  assert.equal(agenteIdDeNombre("Smith · AdmiraNeXT03"), "smith");
  assert.equal(agentePorIdONombre("Trinity").id, "trinity");
  assert.equal(agentePorIdONombre("oráculo").nombre, "Oráculo");
  assert.equal(agenteIdDeNombre("Trinity · AdmiraNeXT01"), "trinity");
});

test("validarDirecta: agente, máquina, encargo y sin secretos", () => {
  assert.equal(validarDirecta({ agente: "jobs", maquina: "AdmiraNeXT01", encargo: "haz esto ahora" }).ok, false);
  assert.equal(validarDirecta({ agente: "Trinity", maquina: "", encargo: "haz esto ahora" }).ok, false);
  assert.equal(validarDirecta({ agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "hey" }).ok, false);
  assert.equal(validarDirecta({ agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "conecta a 192.168.1.20 ya" }).ok, false);
  const v = validarDirecta({
    agente: "Trinity", maquina: "AdmiraNeXT01",
    origen: "app de escritorio", de: "Arquitecto",
    encargo: "  Peticiones directas del Arquitecto se anotan en Misiones a DeepAgents  ",
    estado: "en curso",
  }, { ahora: AHORA });
  assert.equal(v.ok, true);
  assert.equal(v.agente.id, "trinity");
  assert.equal(v.maquina, "AdmiraNeXT01");
  assert.match(v.encargo, /Peticiones directas/);
  assert.equal(v.estado, "in_progress");
  assert.ok(idDirectaOk(v.id));
});

test("itemDirecta: marcada como petición directa del Arquitecto", () => {
  const v = validarDirecta({
    agente: "Trinity", maquina: "AdmiraNeXT01",
    encargo: "Peticiones directas del Arquitecto se anotan en Misiones a DeepAgents",
    estado: "en curso", id: "dir-prueba1",
  }, { ahora: AHORA });
  const it = itemDirecta(v, { ahora: AHORA });
  assert.equal(it.directa, true);
  assert.equal(it.de, "Carlos Silva");
  assert.equal(it.tipoEs, tipoEsDirecta("Carlos Silva"));
  assert.equal(it.origen, "app de escritorio");
  assert.equal(it.agenteId, "trinity");
  assert.equal(it.equipo, "AdmiraNeXT01");
  assert.equal(it.estadoEs, "en curso");
  assert.match(it.asunto, new RegExp(MARCA_ASUNTO));
  assert.match(it.cuerpo, /petición directa de Carlos Silva/i);
  assert.match(it.cuerpo, /Encargo de Carlos Silva:/);
  assert.doesNotMatch(JSON.stringify(it), /192\.168\.|ghp_|Bearer /);
});


test("itemDirecta: De conserva John / Morfeo y Jony / Arquitecto; Carlos Silva es el defecto", () => {
  const john = itemDirecta(validarDirecta({
    agente: "Morfeo", maquina: "AdmiraNeXT05", de: "John / Morfeo", origen: "CLI",
    encargo: "Pasa el encargo #8112 por la CLI de Morfeo", id: "dir-8112-john-morfeo-cli",
  }, { ahora: AHORA }), { ahora: AHORA });
  assert.equal(john.de, "John / Morfeo");
  assert.equal(john.tipoEs, "petición directa de John / Morfeo");
  assert.match(john.cuerpo, /Encargo de John \/ Morfeo:/);
  const jony = itemDirecta(validarDirecta({
    agente: "Neo", maquina: "AdmiraNeXT02", de: "Jony / Arquitecto",
    encargo: "Revisa el gemelo del 02 con Jony", id: "dir-jony-arq-neo",
  }, { ahora: AHORA }), { ahora: AHORA });
  assert.equal(jony.de, "Jony / Arquitecto");
  assert.equal(jony.tipoEs, "petición directa de Jony / Arquitecto");
  const legado = itemDirecta(validarDirecta({
    agente: "Trinity", maquina: "AdmiraNeXT01", de: "Arquitecto",
    encargo: "Una petición antigua firmada solo Arquitecto", id: "dir-legado-arq",
  }, { ahora: AHORA }), { ahora: AHORA });
  assert.equal(legado.de, "Arquitecto");
  assert.equal(legado.tipoEs, "petición directa de Arquitecto");
});

test("upsert y contar: se actualiza la misma entrada al cerrar", () => {
  const alta = itemDirecta(validarDirecta({
    agente: "Trinity", maquina: "AdmiraNeXT01",
    encargo: "Anotar peticiones directas en Misiones a DeepAgents",
    id: "dir-prueba2", estado: "en curso",
  }, { ahora: AHORA }), { ahora: AHORA });
  let list = upsertDirecta([], alta);
  assert.equal(list.length, 1);
  const cierre = itemDirecta(validarDirecta({
    agente: "Trinity", maquina: "AdmiraNeXT01",
    encargo: "Anotar peticiones directas en Misiones a DeepAgents",
    id: "dir-prueba2", estado: "hecho", resultado: "Anotada y visible en su carpeta",
  }, { ahora: AHORA + 1000 }), { ahora: AHORA + 1000, previa: list[0] });
  list = upsertDirecta(list, cierre);
  assert.equal(list.length, 1);
  assert.equal(list[0].estado, "done");
  assert.match(list[0].resultado, /Anotada/);
  const tallies = contarMisionesAgente(list);
  assert.equal(tallies.counts.trinity, 1);
  assert.equal(esMisionDeAgente(list[0], "trinity"), true);
  assert.equal(esMisionDeAgente(list[0], "neo"), false);
});

test("mezclarDirectas: las directas no se caen del tope y van con las misiones", () => {
  const directas = [itemDirecta(validarDirecta({
    agente: "Neo", maquina: "MacStudio", encargo: "Una petición directa de prueba xx", id: "dir-mix1",
  }, { ahora: AHORA }), { ahora: AHORA })];
  const normales = Array.from({ length: 5 }, (_, i) => ({
    id: "arq-" + (i + 1), encargo: i + 1, estado: "pending", directa: false,
    nombre: "Trinity", equipo: "MacStudio", enviadoMs: AHORA - (i + 1) * 1000, agenteId: "trinity",
  }));
  const out = mezclarDirectas({ ok: true, items: normales, aviso: "" }, directas, { maxItems: 3 });
  assert.equal(out.directas, 1);
  assert.equal(out.items.filter((x) => x.directa).length, 1);
  assert.ok(out.items.length <= 4);
  assert.ok(out.items.some((x) => x.id === "dir-mix1"));
});

test("listaDirectas ignora basura y ids raros", () => {
  assert.deepEqual(listaDirectas("no-json"), []);
  assert.deepEqual(listaDirectas({ items: [{ id: "arq-1", directa: true }] }), []);
  assert.equal(listaDirectas({ items: [{ id: "dir-abcd", directa: true, accion: "ok" }] }).length, 1);
});

test("API: sin sesión ni token → 401; con token de máquina crea y lista", async () => {
  const kv = memKV();
  const env = envDe(kv);
  assert.equal((await onRequestGet({ request: get(), env })).status, 401);
  assert.equal((await onRequestPost({ request: post({ agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "texto de prueba suficiente" }), env })).status, 401);
  const r = await onRequestPost({
    request: post({
      agente: "Trinity", maquina: "AdmiraNeXT01", origen: "app de escritorio", de: "Arquitecto",
      encargo: "Peticiones directas del Arquitecto se anotan en Misiones a DeepAgents",
      estado: "en curso", id: "dir-live1",
    }, { "X-Council-Token": TOKEN }),
    env,
  });
  assert.equal(r.status, 201);
  const creado = await r.json();
  assert.equal(creado.ok, true);
  assert.equal(creado.id, "dir-live1");
  assert.equal(creado.agente, "trinity");
  assert.equal(creado.tipoEs, tipoEsDirecta("Arquitecto"));
  const g = await onRequestGet({ request: get("?agente=Trinity", { "X-Council-Token": TOKEN }), env });
  assert.equal(g.status, 200);
  const d = await g.json();
  assert.equal(d.ok, true);
  assert.equal(d.items.length, 1);
  assert.equal(d.items[0].directa, true);
  assert.equal(d.items[0].equipo, "AdmiraNeXT01");
  const up = await onRequestPost({
    request: post({
      agente: "Trinity", maquina: "AdmiraNeXT01",
      encargo: "Peticiones directas del Arquitecto se anotan en Misiones a DeepAgents",
      estado: "hecho", resultado: "Registrada en la carpeta de Trinity", id: "dir-live1",
    }, { "X-Council-Token": TOKEN }),
    env,
  });
  assert.equal(up.status, 200);
  assert.equal((await up.json()).creado, false);
});

test("API: token malo no cuela; un secreto en el encargo se rechaza", async () => {
  const env = envDe(memKV());
  assert.equal((await onRequestPost({
    request: post({ agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "haz esto ahora si" }, { "X-Council-Token": "no" }),
    env,
  })).status, 401);
  const r = await onRequestPost({
    request: post({ agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "usa el token ghp_abcdefghijklmnopqrstuv" }, { "X-Council-Token": TOKEN }),
    env,
  });
  assert.equal(r.status, 400);
});

test("API: el token de flota (FLEET_TOKEN) también autentica", async () => {
  const kv = memKV();
  const env = { CONSUMOS_KV: kv, FLEET_TOKEN: "fleet-secret-value-xxxx" };
  assert.equal((await onRequestGet({ request: get(), env })).status, 401);
  assert.equal((await onRequestGet({ request: get("", { "X-Council-Token": "no" }), env })).status, 401);
  const r = await onRequestPost({
    request: post({
      agente: "Trinity", maquina: "AdmiraNeXT01", origen: "app de escritorio", de: "Arquitecto",
      encargo: "Peticiones directas del Arquitecto se anotan en Misiones a DeepAgents",
      estado: "en curso", id: "dir-fleet1",
    }, { Authorization: "Bearer fleet-secret-value-xxxx" }),
    env,
  });
  assert.equal(r.status, 201);
  const g = await onRequestGet({ request: get("?agente=Trinity", { "X-Council-Token": "fleet-secret-value-xxxx" }), env });
  assert.equal(g.status, 200);
  const d = await g.json();
  assert.equal(d.ok, true);
  assert.equal(d.items.length, 1);
  assert.equal(d.items[0].id, "dir-fleet1");
});

test("API: token de flota válido en yokup autentica aunque no haya FLEET_TOKEN en env", async () => {
  const kv = memKV();
  const env = { CONSUMOS_KV: kv };
  const fetchImpl = async (url) => {
    if (String(url).includes("fleet.yokup.com/machines/beat")) return { status: 404 };
    throw new Error("fetch inesperado");
  };
  const r = await onRequestPost({
    request: post({
      agente: "Trinity", maquina: "AdmiraNeXT01", origen: "app de escritorio", de: "Arquitecto",
      encargo: "Peticiones directas del Arquitecto se anotan en Misiones a DeepAgents",
      estado: "en curso", id: "dir-fleet2",
    }, { Authorization: "Bearer fleet-machine-token-xxxx" }),
    env, fetchImpl,
  });
  assert.equal(r.status, 201);
  const g = await onRequestGet({
    request: get("?agente=Trinity", { "X-Council-Token": "fleet-machine-token-xxxx" }),
    env, fetchImpl,
  });
  assert.equal(g.status, 200);
  assert.equal((await g.json()).items[0].id, "dir-fleet2");
  const bad = await onRequestGet({
    request: get("?agente=Trinity", { "X-Council-Token": "fleet-machine-token-xxxx" }),
    env, fetchImpl: async () => ({ status: 401 }),
  });
  assert.equal(bad.status, 401);
});

test("Win95: carpetas por DeepAgent y marca visual de petición directa", () => {
  assert.match(html, /id="mfArq"/);
  assert.match(html, /id="mfArqSubs"/);
  assert.match(html, /function renderArqTree\(/);
  assert.match(html, /data-arq-agente/);
  assert.match(html, /win95-misiones-directas-lib\.mjs/);
  assert.match(html, /petición directa de /);
  assert.match(html, /m\.from\|\|m\.de\|\|'Carlos Silva'/);
  assert.match(html, /#mlList \.lvr\.directa/);
  assert.match(html, new RegExp(DIRECTA_URL.replace(/\//g, "\\/")));
  assert.doesNotMatch(html, /cursor\s*:\s*none/);
});

test("consejero en copia: validar, carpetas de pareja y aviso sin secretos", () => {
  assert.match(validarDirecta({ agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "Hola mundo" }).error || "ok", /ok/);
  const bad = validarDirecta({ agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "Hola mundo", consejero: "Nadie" });
  assert.equal(bad.ok, false);
  const v = validarDirecta({ agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "Revisa las subcarpetas de Com. DeepAgents", consejero: "Jobs", de: "Arquitecto" }, { ahora: AHORA });
  assert.equal(v.ok, true);
  assert.equal(v.consejero.id, "jobs");
  assert.equal(v.consejero.nombre, "Jobs");
  const it = itemDirecta(v, { ahora: AHORA });
  assert.match(it.cuerpo, /CC: Carlos Silva · Jobs/);
  assert.equal(it.consejeroNombre, "Jobs");
  const pares = parejasDirecta(it).map((x) => x.nombre);
  assert.deepEqual(pares, ["Arquitecto · Trinity", "Jobs · Trinity"]);
  const aviso = cuerpoAvisoConsejero({
    consejero: v.consejero, agente: v.agente, encargo: v.encargo,
    estadoEs: "en curso", de: "Arquitecto", id: it.id, maquina: "AdmiraNeXT01",
  });
  assert.equal(aviso.target_persona, "Jobs");
  assert.equal(aviso.materialize_mission, false);
  assert.match(aviso.text, /Jobs · Trinity/);
  assert.ok(!/token|192\.168|Bearer /i.test(JSON.stringify(aviso)));
});

test("API: con consejero anota la pareja, avisa una vez y el GET lo muestra", async () => {
  const kv = memKV();
  const env = { ...envDe(kv), ADMIRA_TELEGRAM_PANEL_KEY: "llave-de-panel-de-prueba-no-real" };
  let avisos = 0;
  const fetchImpl = async (url, opts = {}) => {
    if (String(url).includes("bot-inbox") && String((opts.method || "GET")).toUpperCase() === "POST") {
      avisos += 1;
      return new Response(JSON.stringify({ ok: true, id: 8058 }), { status: 201, headers: { "content-type": "application/json" } });
    }
    return new Response("{}", { status: 404 });
  };
  const r = await onRequestPost({
    request: post({ agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "Alinea esto con Jobs", consejero: "Jobs", estado: "en curso" }, { origin: "https://www.admira.live", "X-Council-Token": TOKEN }),
    env, fetchImpl,
  });
  assert.equal(r.status, 201);
  const d = await r.json();
  assert.equal(d.ok, true);
  assert.equal(d.consejero, "Jobs");
  assert.deepEqual(d.parejas, ["Carlos Silva · Trinity", "Jobs · Trinity"]);
  assert.equal(d.avisoConsejero, "enviado");
  assert.equal(avisos, 1);
  const r2 = await onRequestPost({
    request: post({ id: d.id, agente: "Trinity", maquina: "AdmiraNeXT01", encargo: "Alinea esto con Jobs", consejero: "Jobs", estado: "hecho", resultado: "Listo" }, { origin: "https://www.admira.live", "X-Council-Token": TOKEN }),
    env, fetchImpl,
  });
  const d2 = await r2.json();
  assert.equal(d2.ok, true);
  assert.equal(d2.avisoConsejero, "ya_enviado");
  assert.equal(avisos, 1);
  const g = await onRequestGet({ request: get("", { "X-Council-Token": TOKEN }), env, fetchImpl });
  const lista = await g.json();
  const it = lista.items.find((x) => x.id === d.id);
  assert.ok(it);
  assert.equal(it.consejeroNombre, "Jobs");
  assert.deepEqual(it.parejas.map((x) => x.nombre), ["Carlos Silva · Trinity", "Jobs · Trinity"]);
  assert.match(it.cc, /Jobs/);
});

test("Smith (CLI desde AdmiraNeXT03, t499u): se anota con interfaz CLI, hora de inicio y su carpeta", () => {
  const ahora = Date.UTC(2026, 11, 3, 10, 30);
  const v = validarDirecta({ agente: "Smith", maquina: "AdmiraNeXT03", origen: "CLI de Smith (subSmith) · ventana de solo lectura en AdmiraNeXT03", de: "Mira", encargo: "Prueba: responde OK con la hora", estado: "in_progress" }, { ahora });
  assert.equal(v.ok, true);
  const it = itemDirecta(v, { ahora });
  assert.equal(it.agenteId, "smith");
  assert.equal(it.nombre, "Smith");
  assert.equal(it.equipo, "AdmiraNeXT03");
  assert.match(it.origen, /CLI/);
  assert.ok(it.inicioMs > 0, "lleva hora de inicio");
  assert.match(it.cuerpo, /Para: Smith · AdmiraNeXT03/);
  assert.ok(esMisionDeAgente(it, "smith"));
  assert.equal(esMisionDeAgente(it, "neo"), false);
});
