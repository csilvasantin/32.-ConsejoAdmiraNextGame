import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  normalizarParte, limpiarConsumo, fraseDeConsumo, fechaValida, rejillaMes, mesVecino, fusionarGuardado, indiceCon,
  aplicarEleccion, deshacerEleccion, marcarEnPanel, elegidaVigente, KEY_INDICE, keyParte, diaSiguiente,
} from "./win95-calendario-lib.mjs";
import { parteHtml, mesHtml, mejorasHtml } from "./win95-calendario-ui.mjs";
import { normalizarDocumento, aplicarPeticion, KEY_OBJETIVOS_ABC } from "./consejo-objetivos-abc-lib.mjs";
import { onRequestGet as calGet, onRequestPost as calPost } from "./functions/api/win95/calendario.js";
import { onRequestGet as parteGet, onRequestPost as partePost } from "./functions/api/win95/calendario/parte.js";
import { emitir, COOKIE } from "./functions/_puerta.js";

const FIRMA = "x".repeat(48);
const TOKEN = "token-del-consejo-de-prueba-1234567890";
const cookie = async () => COOKIE + "=" + (await emitir(FIRMA, "persona", "carlos")).valor;
function kvMem() { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); } }; }
const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");

const PARTE = {
  fecha: "2026-12-12",
  resumen: "Día de poca operación. Trinity gastó el 85 % de su cuota. Se cerraron 17 encargos.",
  kpis: [
    { valor: "18", etiqueta: "encargos nuevos" },
    { valor: "62 %", etiqueta: "uso de la suscripción" },
    { valor: "1,2 M", etiqueta: "tokens gastados" },
  ],
  agentes: [{ agente: "Neo", estado: "Parado", tono: "warning", texto: "Solo cerró #8210; en consumos sale parado." }],
  webs: [{ web: "admira.tv", visitas: 165, paginas: 167, carga: 1.47 }, { web: "yokup.com", visitas: null, paginas: null, carga: null }],
  maquinas: [{ nombre: "Mac mini", estado: "En línea", tono: "success" }],
  mejoras: { a: { titulo: "Cerrar el player del Fold", detalle: "Woz mide 10 minutos.", quien: "Woz" }, b: { titulo: "Barrido de bandejas" }, c: { titulo: "Medir webs" } },
  tokens: 999999, consumo: { trinity: 85 },
};

test("normalizarParte: lista blanca, sin cifras de consumo ni porcentajes", () => {
  const n = normalizarParte(PARTE);
  assert.equal(n.ok, true);
  const s = JSON.stringify(n.parte);
  assert.doesNotMatch(s, /%/);
  assert.doesNotMatch(s, /tokens?/i);
  assert.doesNotMatch(s, /999999/);
  assert.equal(n.parte.kpis.length, 1);
  assert.match(n.parte.resumen, /Se cerraron 17 encargos/);
  assert.doesNotMatch(n.parte.resumen, /cuota/);
  assert.equal(n.parte.agentes[0].tono, "aviso");
  assert.equal(n.parte.maquinas[0].tono, "bien");
  assert.equal(n.parte.mejoras.para, "2026-12-13");
  assert.equal(n.parte.webs[1].visitas, null);
});

test("normalizarParte rechaza fecha mala o parte vacío", () => {
  assert.equal(normalizarParte({ fecha: "2026-13-01", resumen: "x" }).ok, false);
  assert.equal(normalizarParte({ fecha: "2026-12-12" }).ok, false);
  assert.equal(normalizarParte(null).ok, false);
  assert.equal(normalizarParte({ resumen: "hola" }, "2026-12-10").parte.fecha, "2026-12-10");
});

test("limpiarConsumo y fechas", () => {
  assert.equal(limpiarConsumo("Hola. Usó el 85 % de tokens. Fin."), "Hola. Fin.");
  assert.equal(fraseDeConsumo("Neo sale parado en consumos"), false);
  assert.equal(fraseDeConsumo("Consumo de Trinity: 45"), true);
  assert.equal(fechaValida("2026-02-30"), "");
  assert.equal(diaSiguiente("2026-12-31"), "2027-01-01");
  const g = rejillaMes("2026-12");
  assert.equal(g[0][0], null); // 1-dic-2026 es martes
  assert.equal(g[0][1], "2026-12-01");
  assert.equal(mesVecino("2026-12", 1), "2027-01");
});

test("elegir, cambiar y deshacer conservan el parte; la rutina no borra la elección", () => {
  const p = normalizarParte(PARTE).parte;
  const e = aplicarEleccion(p, "b", { ahora: 5 });
  assert.equal(e.ok, true);
  assert.equal(e.parte.eleccion.letra, "b");
  assert.equal(aplicarEleccion(p, "z").ok, false);
  const f = fusionarGuardado(e.parte, p, 9);
  assert.equal(f.eleccion.letra, "b");
  const d = deshacerEleccion(f);
  assert.equal(d.parte.eleccion, null);
  assert.equal(d.anterior, "b");
  assert.deepEqual(indiceCon(["2026-12-11", "x"], "2026-12-12"), ["2026-12-11", "2026-12-12"]);
});

test("panel Día a día: la marca no toca los textos ni las firmas, y caduca si el titular reescribe", () => {
  let doc = normalizarDocumento(null);
  doc = aplicarPeticion(doc, { autor: "jobs", id: "dia-a-dia", objetivos: { a: "A", b: "B", c: "C" } }, 100).doc;
  const m = marcarEnPanel(doc, { letra: "b", titulo: "B", por: "Carlos", actualizado: 200, para: "2026-12-13" }, "2026-12-12");
  const doc2 = normalizarDocumento(m.doc);
  const dd = doc2.proyectos.find((x) => x.id === "dia-a-dia");
  assert.equal(dd.elegida.letra, "b");
  assert.equal(dd.objetivos.b, "B");
  assert.equal(dd.firmas.b.autor, "Jobs");
  assert.equal(elegidaVigente(dd, "b"), true);
  // El titular escribe el día siguiente: la marca deja de valer para esa letra
  const doc3 = aplicarPeticion(doc2, { autor: "jobs", id: "dia-a-dia", objetivos: { a: "A2", b: "B2", c: "C2" } }, 300).doc;
  const dd3 = doc3.proyectos.find((x) => x.id === "dia-a-dia");
  assert.equal(elegidaVigente(dd3, "b"), false);
  // Carlos editando en /objetivos no pierde la marca
  const doc4 = aplicarPeticion(doc2, { autor: "carlos", proyectos: doc2.proyectos.map((p) => ({ id: p.id, nombre: p.nombre, objetivos: p.objetivos })) }, 400).doc;
  assert.equal(doc4.proyectos.find((x) => x.id === "dia-a-dia").elegida.letra, "b");
  const sin = marcarEnPanel(doc2, null, "2026-12-12");
  assert.equal(normalizarDocumento(sin.doc).proyectos.find((x) => x.id === "dia-a-dia").elegida, undefined);
});

test("parte/: la rutina guarda con el token; sin token 401", async () => {
  const KV = kvMem(), env = { CONSUMOS_KV: KV, CONSUMOS_LECTURAS_TOKEN: TOKEN };
  const url = "https://www.admira.live/api/win95/calendario/parte";
  let r = await partePost({ request: new Request(url, { method: "POST", body: JSON.stringify(PARTE) }), env });
  assert.equal(r.status, 401);
  r = await partePost({ request: new Request(url, { method: "POST", headers: { "X-Council-Token": TOKEN }, body: JSON.stringify(PARTE) }), env, ahora: 1000 });
  const j = await r.json();
  assert.equal(j.ok, true);
  assert.equal(j.nuevo, true);
  assert.deepEqual(JSON.parse(KV.m.get(KEY_INDICE)), ["2026-12-12"]);
  assert.doesNotMatch(KV.m.get(keyParte("2026-12-12")), /%|tokens?/i);
  r = await parteGet({ request: new Request(url + "?dia=2026-12-12", { headers: { Authorization: "Bearer " + TOKEN } }), env });
  assert.equal((await r.json()).parte.fecha, "2026-12-12");
  r = await partePost({ request: new Request(url, { method: "POST", headers: { "X-Council-Token": TOKEN }, body: "{" }), env });
  assert.equal(r.status, 400);
});

test("calendario: con sesión se ve el mes y el día, se elige (refleja en el panel) y se deshace; nunca lanza nada", async () => {
  const KV = kvMem(), env = { CONSUMOS_KV: KV, CONSUMOS_LECTURAS_TOKEN: TOKEN, PUERTA_FIRMA: FIRMA };
  await partePost({ request: new Request("https://www.admira.live/api/win95/calendario/parte", { method: "POST", headers: { "X-Council-Token": TOKEN }, body: JSON.stringify(PARTE) }), env });
  const base = "https://www.admira.live/api/win95/calendario";
  const llamadas = [];
  const fetchImpl = async (u) => { llamadas.push(String(u)); return new Response("{}", { status: 500 }); };
  let r = await calGet({ request: new Request(base + "?mes=2026-12"), env, fetchImpl });
  assert.equal(r.status, 401);
  const c = await cookie();
  r = await calGet({ request: new Request(base + "?mes=2026-12", { headers: { Cookie: c } }), env, fetchImpl });
  let j = await r.json();
  assert.equal(j.dias.length, 1);
  r = await calGet({ request: new Request(base + "?dia=2026-12-12", { headers: { Cookie: c } }), env, fetchImpl });
  j = await r.json();
  assert.equal(j.parte.mejoras.a.titulo, "Cerrar el player del Fold");
  // Otro origen: fuera
  r = await calPost({ request: new Request(base, { method: "POST", headers: { Cookie: c, Origin: "https://malo.example" }, body: JSON.stringify({ accion: "elegir", fecha: "2026-12-12", letra: "a" }) }), env, fetchImpl });
  assert.equal(r.status, 403);
  // Sin sesión: fuera (el token de máquina no vale para elegir)
  r = await calPost({ request: new Request(base, { method: "POST", headers: { "X-Council-Token": TOKEN }, body: JSON.stringify({ accion: "elegir", fecha: "2026-12-12", letra: "a" }) }), env, fetchImpl });
  assert.equal(r.status, 401);
  r = await calPost({ request: new Request(base, { method: "POST", headers: { Cookie: c, Origin: "https://www.admira.live" }, body: JSON.stringify({ accion: "elegir", fecha: "2026-12-12", letra: "a" }) }), env, fetchImpl, ahora: 2000 });
  j = await r.json();
  assert.equal(j.ok, true);
  assert.equal(j.eleccion.letra, "a");
  assert.equal(j.panel.reflejado, true);
  assert.equal(j.lanzado, false);
  const panel = JSON.parse(KV.m.get(KEY_OBJETIVOS_ABC));
  assert.equal(panel.proyectos.find((p) => p.id === "dia-a-dia").elegida.letra, "a");
  r = await calPost({ request: new Request(base, { method: "POST", headers: { Cookie: c }, body: JSON.stringify({ accion: "deshacer", fecha: "2026-12-12" }) }), env, fetchImpl });
  j = await r.json();
  assert.equal(j.eleccion, null);
  assert.equal(normalizarDocumento(JSON.parse(KV.m.get(KEY_OBJETIVOS_ABC))).proyectos.find((p) => p.id === "dia-a-dia").elegida, undefined);
  assert.equal(llamadas.filter((u) => /arquitecto|encargo|mision|lanzadera/.test(u)).length, 0);
});

test("la vista del parte pinta indicadores, barras y mejoras pulsables sin cifras de consumo", () => {
  const p = normalizarParte(PARTE).parte;
  const h = parteHtml(p);
  assert.match(h, /cal-kpi/);
  assert.match(h, /cal-pista/);
  assert.match(h, /data-cal-mejora="a"/);
  assert.match(h, /Páginas vistas/);
  assert.doesNotMatch(h, /%<|tokens/i);
  const conf = mejorasHtml(p, { confirmar: "b" });
  assert.match(conf, /¿Eliges la mejora b\?/);
  assert.match(conf, /No se lanza ningún agente ni encargo/);
  const el = mejorasHtml(aplicarEleccion(p, "c", { ahora: 1 }).parte);
  assert.match(el, /✓ Elegida por Carlos/);
  assert.match(el, /data-cal="deshacer"/);
  const m = mesHtml("2026-12", [{ fecha: "2026-12-12", titulo: "Parte", eleccion: "b" }], { sel: "2026-12-12", hoy: "2026-12-13" });
  assert.match(m, /class="con sel" data-dia="2026-12-12"/);
  assert.match(m, /class="hoy" data-dia="2026-12-13"/);
  assert.match(m, /cal-l">b</);
});

test("Win95: doble clic en la hora, Inicio → Programas → Calendario y ?abrir=calendario", () => {
  assert.match(html, /qs\('#clock'\)\.addEventListener\('dblclick',function\(e\)\{[^}]*abrirCalendario\(\)/);
  assert.match(html, /\{id:'calendario',ico:'calendario',label:'Calendario'/);
  assert.match(html, /a==='calendario'\) abrirCalendario\(\{dia:/);
  assert.match(html, /import \* as Win95CalendarioUI from '\/win95-calendario-ui\.mjs/);
  assert.match(html, /calendario:'<svg/);
  assert.match(html, /win95-calendario-ready'\)\);\s*<\/script>/);
});

test("misiones del día: campo opcional guardado y deducción desde partes antiguos (pt1587u)", async () => {
  const { misionesDelParte } = await import("./win95-calendario-lib.mjs");
  const { misionesHtml } = await import("./win95-calendario-ui.mjs");
  const conCampo = normalizarParte({ fecha: "2026-12-12", resumen: "x", misiones: [{ numero: "#8208", titulo: "Mejoras de AdmiraNeXT", quien: "Lucas", hora: "" }] }).parte;
  assert.deepEqual(conCampo.misiones, [{ numero: "#8208", titulo: "Mejoras de AdmiraNeXT", quien: "Lucas", hora: "" }]);
  assert.equal(misionesDelParte(conCampo)[0].numero, "#8208");
  const sinCampo = normalizarParte({
    fecha: "2026-12-12", resumen: "x",
    agentes: [
      { agente: "Lucas", texto: "Cerró #8208, mejoras de AdmiraNeXT; #8020 sigue sin publicar." },
      { agente: "Trinity", texto: "Contestó #8201 y bloqueó #8202; delegó en Niobe, que cerró #8203 y #8204 (vinculación de PlayerTazaAdmira)." },
      { agente: "Jobs", texto: "9 chats de admira.live contestados (#8213 a #8221, de 14:44 a 21:06)." },
    ],
    entregado: ["Registro de cambios de Win95, versión r527."],
  }).parte;
  assert.equal("misiones" in sinCampo, false);
  const ms = misionesDelParte(sinCampo);
  assert.deepEqual(ms.map((m) => m.numero), ["#8208", "#8203 a #8204", "#8213 a #8221", "r527"]);
  assert.equal(ms[1].quien, "Niobe");
  assert.equal(ms[1].titulo, "Vinculación de PlayerTazaAdmira");
  assert.equal(ms[2].hora, "14:44–21:06");
  assert.ok(!ms.some((m) => m.numero === "#8202" || m.numero === "#8020"));
  assert.match(misionesHtml(sinCampo, -1), /data-cal-mision="0"/);
  assert.match(misionesHtml({ fecha: "2026-12-10", resumen: "nada" }, -1), /Sin misiones registradas ese día/);
});
