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

test("resúmenes por semana, mes y trimestre: periodos y suma de partes (pt1588u)", async () => {
  const L = await import("./win95-calendario-lib.mjs");
  assert.deepEqual(L.semanaIso("2026-12-13"), { anio: 2026, semana: 50, lunes: "2026-12-07", domingo: "2026-12-13" });
  assert.equal(L.semanaIso("2027-01-01").semana, 53);
  assert.equal(L.semanaIso("2026-01-01").anio, 2026);
  const s = L.rangoResumen({ tipo: "semana", semana: "2026-W50" });
  assert.equal(s.desde, "2026-12-07"); assert.equal(s.hasta, "2026-12-13");
  const q1 = L.rangoResumen({ tipo: "trimestre", anio: "2026", q: "1" });
  assert.equal(q1.desde, "2026-01-01"); assert.equal(q1.hasta, "2026-03-31"); assert.match(q1.titulo, /^Trimestre Q1 de 2026/);
  const q4 = L.rangoResumen({ tipo: "trimestre", anio: "2026", q: "Q4" });
  assert.equal(q4.desde, "2026-10-01"); assert.equal(q4.hasta, "2026-12-31");
  assert.equal(L.rangoResumen({ tipo: "mes", mes: "2026-02" }).hasta, "2026-02-28");
  assert.equal(L.rangoResumen({ tipo: "otro" }).ok, false);
  const p11 = normalizarParte({ fecha: "2026-12-11", resumen: "a", kpis: [{ valor: "9", etiqueta: "encargos nuevos" }, { valor: "8", etiqueta: "encargos cerrados" }],
    agentes: [{ agente: "Walt", texto: "Cerró #8192 y #8205, mejoras de PortAventuraNeXT." }], webs: [{ web: "admira.tv", visitas: 10 }, { web: "yokup.com", visitas: null }],
    parado: [{ ref: "#8196", titulo: "Mando físico" }], mejoras: { a: { titulo: "A" }, b: { titulo: "B" }, c: { titulo: "C" } } }).parte;
  const p12 = normalizarParte({ fecha: "2026-12-12", resumen: "b", kpis: [{ valor: "18", etiqueta: "encargos nuevos" }, { valor: "17", etiqueta: "encargos cerrados" }],
    misiones: [{ numero: "#8208", titulo: "Mejoras de AdmiraNeXT", quien: "Lucas" }], webs: [{ web: "admira.tv", visitas: 20 }],
    parado: [{ ref: "#8187", titulo: "Canal de Cypher" }], mejoras: { a: { titulo: "A2" } } }).parte;
  p12.eleccion = { letra: "a", titulo: "A2", por: "Carlos" };
  const r = L.agregarResumen(L.rangoResumen({ tipo: "semana", dia: "2026-12-09" }), [p12, p11], { cambios: [{ fecha: "2026-12-08", texto: "x" }, { fecha: "2026-11-01", texto: "fuera" }], publicaciones: [] });
  assert.equal(r.diasPeriodo, 7); assert.equal(r.diasConParte, 2);
  assert.equal(r.encargos.nuevos, 27); assert.equal(r.encargos.cerrados, 25);
  assert.equal(r.misiones.length, 3);
  assert.deepEqual(r.agentes.map((a) => [a.quien, a.total]), [["Walt", 2], ["Lucas", 1]]);
  assert.equal(r.tramos.length, 7);
  assert.equal(r.webs.find((w) => w.web === "admira.tv").suma, 30);
  assert.equal(r.webs.find((w) => w.web === "admira.tv").media, 15);
  assert.equal(r.webs.find((w) => w.web === "yokup.com").suma, null);
  assert.equal(r.parado[0].ref, "#8187");
  assert.equal(r.mejoras.find((m) => m.fecha === "2026-12-12").elegida.letra, "a");
  assert.equal(r.historial.cambios, 1);
  const marzo = L.agregarResumen(L.rangoResumen({ tipo: "mes", mes: "2026-03" }), [p11, p12], {});
  assert.equal(marzo.diasConParte, 0); assert.equal(marzo.encargos.nuevos, null);
  const { resumenHtml } = await import("./win95-calendario-ui.mjs");
  assert.match(resumenHtml({ ok: true, ...marzo, primerParte: "2026-12-11" }), /Sin partes guardados en este periodo/);
  const h = resumenHtml({ ok: true, ...r });
  assert.match(h, /Todas las misiones del periodo/);
  assert.doesNotMatch(h.replace(/style="[^"]*"/g, ""), /%|tokens/i);
});


// ---------- Diario por horas (pt1592u) ----------
test("diario: frase clara con reglas fijas, limpieza y fechas de Madrid (pt1592u)", async () => {
  const D = await import("./win95-calendario-diario-lib.mjs");
  assert.equal(D.fraseClara("Calendario de Win95: diario (Carlos pt1592u 10:47)").texto, "Calendario de Win95: diario");
  assert.equal(D.fraseClara("feat(ui): Calendario con diario (#850)").texto, "Novedad (ui): Calendario con diario");
  assert.equal(D.fraseClara("Add button to calendar").texto, "Añade button to calendar");
  assert.equal(D.fraseClara("Mac 1984 #idea: la misión la escribe Grok").texto, "Mac 1984 · la misión la escribe Grok");
  const t = D.fraseClara("fix: retry when the network is down and the page is not ready");
  assert.equal(t.tecnico, true); assert.match(t.texto, /^Cambio técnico \(arreglo\): /);
  const sucio = D.limpiarDiario("Escribe a carlos@admira.com desde 192.168.1.20 con ABCDEF0123456789ABCDEF0123456789ABCD, gastó 85 % de tokens. Fin.");
  assert.doesNotMatch(sucio, /@|192\.168|ABCDEF0123456789|85 ?%|tokens/i);
  assert.equal(D.fechaDeTs(Date.parse("2026-12-12T23:30:00Z")), "2026-12-13");
  assert.equal(D.horaDeTs(Date.parse("2026-12-12T23:30:00Z")), "00:30");
  assert.equal(D.fechaDeTs(Date.parse("2026-07-01T22:30:00Z")), "2026-07-02");
  for (const [f, h] of [["2026-12-13", "10:47"], ["2026-07-01", "00:05"], ["2026-03-29", "03:30"]]) assert.equal(D.horaDeTs(D.tsDeMadrid(f, h)), h);
});

test("diario: una publicación y su PR son una sola entrada; el mismo PR de git y de GitHub, también; sin duplicar conversaciones (pt1592u)", async () => {
  const D = await import("./win95-calendario-diario-lib.mjs");
  const sha = "a".repeat(40);
  const ts = (h) => Date.parse("2026-12-13T" + h + ":00+01:00");
  const rel = [
    { version: "v.13.12.2026.r577.10:03", deployedAt: new Date(ts("10:03")).toISOString(), quien: "Carlos Silva (Grok Bot)", gitFull: sha, novedades: ["Admirito en la bandeja"] },
    { version: "v.13.12.2026.r578.10:20", deployedAt: new Date(ts("10:20")).toISOString(), quien: "Carlos Silva (Grok Bot)", gitFull: "b".repeat(40), novedades: ["Otra cosa sin PR"] },
    { version: "v.12.12.2026.r500.09:00", deployedAt: new Date(ts("09:00") - 86400000).toISOString(), novedades: ["Ayer"] },
  ];
  const cam = { repo: "csilvasantin/32.-ConsejoAdmiraNextGame", cambios: [{ ts: ts("10:01"), sha, tipo: "pr", pr: 845, titulo: "XpaceOS: Admirito en la bandeja", quien: "Carlos Silva (Grok Bot)" }] };
  const prs = [{ repo: cam.repo, numero: 845, titulo: "XpaceOS: Admirito en la bandeja entre la bandeja de entrada e ICQGram", mergedAt: new Date(ts("10:01")).toISOString() }, { repo: cam.repo, numero: 846, titulo: "Nuevo PR solo en GitHub", mergedAt: new Date(ts("10:30")).toISOString() }];
  const inbox = [1, 2, 3].map((i) => ({ id: 900 + i, ts: ts("10:05") / 1000 + i * 30, target_persona: "Jobs", from_name: "status-web · Admira.live · chat/jobs", text: "[chat-coetaneos] Carlos Silva → Steve Jobs · algo privado con carlos@admira.com", status: "done", done_at: ts("10:06") / 1000 }));
  inbox.push({ id: 950, ts: ts("09:00") / 1000, done_at: ts("09:40") / 1000, target_persona: "Neo", from_name: "x", text: "Equipo=macstudio agente=neo modo=cli", status: "done" });
  const e = D.unirEntradas([...D.entradasPublicaciones(rel, "2026-12-13"), ...D.entradasCambios(cam, "2026-12-13"), ...D.entradasPrs(prs, "2026-12-13"), ...D.entradasEncargos(inbox, "2026-12-13")]);
  const prs845 = e.filter((x) => x.ref.includes("PR #845"));
  assert.equal(prs845.length, 1);
  assert.equal(prs845[0].version, "r577");
  assert.match(prs845[0].titulo, /ICQGram/, "el título real del PR gana");
  assert.equal(e.filter((x) => x.tipo === "version").length, 1, "solo queda la versión sin PR");
  assert.equal(e.filter((x) => /PR #846/.test(x.ref)).length, 1);
  const conv = e.filter((x) => /^Conversación con Jobs/.test(x.titulo));
  assert.equal(conv.length, 1); assert.match(conv[0].titulo, /3 mensajes/);
  assert.doesNotMatch(JSON.stringify(e), /privado|@/);
  assert.deepEqual(e.map((x) => x.ts), [...e.map((x) => x.ts)].sort((a, b) => a - b));
  assert.ok(e.some((x) => x.titulo === "Encargo abierto: Arrancar a Neo en macstudio") && e.some((x) => /^Encargo cerrado: Arrancar a Neo/.test(x.titulo)));
  assert.ok(!e.some((x) => /Ayer/.test(x.titulo)), "otro día no entra");
  const r = D.resumirDiario(e, "2026-12-13", ts("10:40"));
  assert.equal(r.horas.length, 24); assert.equal(r.horas[10] > 0, true); assert.equal(r.hoy, true); assert.equal(r.horaActual, "10:40");
  assert.equal(D.actividadDelMes(rel, cam, "2026-12", inbox)["2026-12-13"], e.length - 1, "el mes cuenta lo mismo salvo los PR que solo están en GitHub");
});

test("diario: endpoint de solo lectura con sesión, caché corta, fuentes reales y sin consumo (pt1592u)", async () => {
  const { onRequestGet: diarioGet } = await import("./functions/api/win95/calendario/diario.js");
  const KV = kvMem(), env = { CONSUMOS_KV: KV, CONSUMOS_LECTURAS_TOKEN: TOKEN, PUERTA_FIRMA: FIRMA };
  const hoy = "2026-12-13", ahora = Date.parse("2026-12-13T10:40:00+01:00");
  const rel = [{ version: "v.13.12.2026.r579.10:30", deployedAt: "2026-12-13T09:30:00Z", quien: "Carlos Silva (Grok Bot)", gitFull: "c".repeat(40), novedades: ["Admirito vectorial, gasta 90 % de la cuota"] }];
  const cam = { repo: "csilvasantin/32.-ConsejoAdmiraNextGame", cambios: [{ ts: Date.parse("2026-12-13T09:27:00Z"), sha: "c".repeat(40), tipo: "pr", pr: 847, titulo: "XpaceOS: Admirito vectorial", quien: "Carlos Silva (Grok Bot)" }] };
  const llamadas = [];
  const fetchImpl = async (u) => {
    const s = String(u && u.url ? u.url : u); llamadas.push(s);
    if (s.endsWith("/releases.json")) return new Response(JSON.stringify(rel), { status: 200 });
    if (s.endsWith("/calendario-cambios.json")) return new Response(JSON.stringify(cam), { status: 200 });
    if (/bot\.yokup\.com/.test(s)) return new Response(JSON.stringify({ ok: true, items: [{ id: 7, ts: Date.parse("2026-12-13T00:10:00+01:00") / 1000, target_persona: "Jobs", text: "Parte del día y 3 mejoras", status: "open" }] }), { status: 200 });
    return new Response("{}", { status: 500 });
  };
  const url = "https://www.admira.live/api/win95/calendario/diario";
  let r = await diarioGet({ request: new Request(url + "?dia=" + hoy), env, fetchImpl, ahora });
  assert.equal(r.status, 401);
  const c = await cookie();
  r = await diarioGet({ request: new Request(url + "?dia=malo", { headers: { Cookie: c } }), env, fetchImpl, ahora });
  assert.equal(r.status, 400);
  r = await diarioGet({ request: new Request(url + "?dia=" + hoy, { headers: { Cookie: c } }), env, fetchImpl, ahora });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /private, max-age=60/);
  const j = await r.json();
  assert.equal(j.ok, true); assert.equal(j.hoy, true); assert.equal(j.fecha, hoy);
  assert.equal(j.generadoHora, "10:40");
  assert.equal(j.entradas.length, 2, "PR + versión = una; más el encargo de las 00:10");
  assert.deepEqual(j.entradas.map((x) => x.hora), ["00:10", "10:27"]);
  assert.equal(j.entradas[0].tipo, "encargo");
  assert.equal(j.entradas[1].version, "r579");
  assert.equal(j.horas.length, 24);
  assert.doesNotMatch(JSON.stringify(j), /%|cuota|tokens/i);
  assert.equal(llamadas.filter((u) => /arquitecto|mision|lanzadera/.test(u)).length, 0);
  assert.ok(j.avisos.some((a) => /GitHub/.test(a)), "avisa si GitHub no responde");
  // El mes marca los días con diario aunque no tengan parte.
  const { onRequestGet: mesGet } = await import("./functions/api/win95/calendario.js");
  r = await mesGet({ request: new Request("https://www.admira.live/api/win95/calendario?mes=2026-12", { headers: { Cookie: c } }), env, fetchImpl, ahora });
  const m = await r.json();
  assert.equal(m.dias.length, 0); assert.ok(m.actividad[hoy] >= 2);
});

test("diario: la vista pinta contadores, 24 barras, línea de tiempo por horas y marca los días solo con diario (pt1592u)", async () => {
  const { diarioHtml, diarioIzqHtml, mesHtml } = await import("./win95-calendario-ui.mjs");
  const d = { ok: true, fecha: "2026-12-13", hoy: true, generadoHora: "10:40", hayParte: false, primera: "00:10", ultima: "10:27", horas: Array.from({ length: 24 }, (_, i) => (i === 0 ? 1 : i === 10 ? 1 : 0)),
    contadores: { entradas: 2, versiones: 1, cambios: 1, encargosAbiertos: 1, encargosCerrados: 0, decisiones: 0, misiones: 0 },
    entradas: [{ ts: 1, hora: "00:10", tipo: "encargo", titulo: "Encargo abierto: Parte", quien: "Jobs", ref: "encargo #7", url: "", detalle: "" },
      { ts: 2, hora: "10:27", tipo: "cambio", titulo: "XpaceOS: Admirito vectorial", quien: "Carlos Silva (Grok Bot)", ref: "PR #847", url: "https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/847", version: "r579", detalle: "Publicada como r579 a las 10:30." }],
    fuentes: [{ id: "versiones", nombre: "versiones publicadas", ok: true, n: 1 }, { id: "encargos", nombre: "encargos", ok: false, n: 0 }], avisos: ["GitHub no ha respondido"] };
  // pt1593u: la derecha enseña el detalle de una hora; contadores y gráfica, a la izquierda.
  const h = diarioHtml(d, { sinParte: true });
  assert.match(h, /en vivo/); assert.match(h, /Diario por horas/);
  assert.doesNotMatch(h, /data-cal-diario="kpis"|data-cal-diario="horas"/, "la derecha ya no repite contadores ni gráfica");
  assert.match(h, /· 10:00–10:59/, "por defecto, la hora más reciente con actividad (la actual, 10, la tiene)");
  assert.match(h, /href="https:\/\/github\.com\/csilvasantin\/[^"]+\/pull\/847"/);
  assert.doesNotMatch(h, /Encargo abierto: Parte/, "solo la hora elegida");
  const h00 = diarioHtml(d, { sinParte: true, hora: "00" });
  assert.match(h00, /· 00:00–00:59/); assert.match(h00, /Encargo abierto: Parte/); assert.doesNotMatch(h00, /Admirito vectorial/);
  const ht = diarioHtml(d, { sinParte: true, hora: "todo" });
  assert.match(ht, /· todo el día/); assert.match(ht, /<h4 class="cal-hh" data-hora="00">00:00/); assert.match(ht, /data-hora="10">10:00/);
  assert.match(h, /data-cal-todo/);
  assert.match(h, /Sin datos ese día: encargos/); assert.match(h, /GitHub no ha respondido/);
  assert.doesNotMatch(h.replace(/style="[^"]*"/g, ""), /%|tokens/i);
  assert.match(diarioHtml({ ...d, entradas: [{ ...d.entradas[1], url: "javascript:alert(1)" }] }), /<td>PR #847 · r579<\/td>/);
  const iz = diarioIzqHtml(d, null);
  assert.equal((iz.match(/data-cal-hora="/g) || []).length, 24 + 2, "24 barras y una fila por hora con actividad");
  assert.match(iz, /data-cal-vision/); assert.match(iz, /cal-ov-k/); assert.match(iz, /data-cal-todo/);
  assert.match(iz, /<b>00:00<\/b> · 1 entrada/); assert.match(iz, /<b>10:00<\/b> · 1 entrada/);
  assert.match(iz, /class="cal-oh sel" data-cal-hora="10"/, "la hora por defecto va resaltada");
  assert.match(diarioIzqHtml(d, "00"), /class="cal-oh sel" data-cal-hora="00"/);
  assert.match(diarioIzqHtml(d, "todo"), /class="cal-oh todo sel"/);
  assert.match(diarioIzqHtml({ ok: true, entradas: [] }, null), /Sin actividad registrada ese día/);
  const U = await import("./win95-calendario-ui.mjs");
  assert.equal(U.horaPorDefecto({ ...d, generadoHora: "11:05" }), "10", "si la hora actual no tiene actividad, la más reciente que la tenga");
  assert.equal(U.horaPorDefecto({ ...d, hoy: false }), "10");
  assert.equal(U.horaEfectiva(d, "00"), "00"); assert.equal(U.horaEfectiva(d, "05"), "10", "una hora elegida sin actividad vuelve a la de por defecto");
  const mes = mesHtml("2026-12", [{ fecha: "2026-12-12", titulo: "Parte del 12-dic" }], { hoy: "2026-12-13", actividad: { "2026-12-13": 3, "2026-12-12": 9 } });
  assert.match(mes, /<td class="dd hoy" data-dia="2026-12-13" title="Diario por horas"/);
  assert.match(mes, /<td class="con" data-dia="2026-12-12" title="Parte del 12-dic"/);
  assert.match(mes, /data-dia="2026-12-09" title="Sin parte ese día"/);
});

test("ventanas: #desk no crea capa propia y el contador de primer plano renumera también las ventanas fuera de #desk (pt1594u)", () => {
  assert.doesNotMatch(html, /#desk{[^}]*z-index:s*[1-9]/, "#desk sin z-index propio");
  assert.doesNotMatch(html, /theme-matrix #desk{z-index:s*[1-9]/);
  assert.ok(html.includes("#desk .win, #desk .skin, #stage > .win, #stage > .skin"));
});

test("diario: Silicio / Carbono, versión sin PR unida por hora y cambios = versiones (pt1594u)", async () => {
  const D = await import("./win95-calendario-diario-lib.mjs");
  const UI = await import("./win95-calendario-ui.mjs");
  const ts = (h) => Date.parse("2026-12-13T" + h + ":00+01:00");
  assert.deepEqual(D.clasificar({ tipo: "cambio", quien: "Carlos Silva (Grok Bot)" }), { clase: "silicio", etiqueta: "Grok Bot por Carlos" });
  assert.equal(D.clasificar({ tipo: "cambio", quien: "Carlos Silva" }).clase, "carbono");
  assert.equal(D.clasificar({ tipo: "cambio", quien: "Carlos Silva Santin" }).clase, "carbono");
  assert.equal(D.clasificar({ tipo: "cambio", quien: "PortAventuraNeXT (Disney)" }).clase, "silicio");
  assert.equal(D.clasificar({ tipo: "cambio", quien: "Trinity" }).clase, "silicio");
  assert.equal(D.clasificar({ tipo: "eleccion", quien: "Carlos" }).clase, "carbono");
  assert.equal(D.clasificar({ tipo: "encargo", titulo: "Conversación con Jobs", de: "status-web · Admira.live · chat/jobs" }).clase, "carbono");
  assert.equal(D.clasificar({ tipo: "encargo", titulo: "Conversación con Cypher", de: "status-web · JobsGrokBot" }).clase, "silicio");
  assert.equal(D.clasificar({ tipo: "encargo", titulo: "Encargo abierto: x", de: "status-web · Disney" }).clase, "silicio");
  const rel = [{ version: "v.13.12.2026.r590.11:05", deployedAt: new Date(ts("11:05")).toISOString(), quien: "Carlos Silva (Grok Bot)", novedades: ["Algo publicado"] }];
  const prs = [{ repo: "csilvasantin/32.-ConsejoAdmiraNextGame", numero: 860, titulo: "Título distinto del PR", mergedAt: new Date(ts("11:01")).toISOString(), quien: "Carlos Silva (Grok Bot)" }];
  const e = D.unirEntradas([...D.entradasPublicaciones(rel, "2026-12-13"), ...D.entradasPrs(prs, "2026-12-13")]);
  assert.equal(e.length, 1, "versión y PR unidos");
  assert.equal(e[0].tipo, "cambio"); assert.equal(e[0].clase, "silicio"); assert.equal(e[0].quienEtiqueta, "Grok Bot por Carlos");
  const solo = D.unirEntradas([...D.entradasPublicaciones(rel, "2026-12-13")]);
  const r = D.resumirDiario(solo, "2026-12-13", ts("12:00"));
  assert.equal(r.contadores.versiones, 1); assert.equal(r.contadores.cambios, 1);
  const d = { ok: true, fecha: "2026-12-13", entradas: [
    { ts: 1, hora: "11:01", tipo: "cambio", titulo: "a", quien: "Carlos Silva (Grok Bot)", clase: "silicio", quienEtiqueta: "Grok Bot por Carlos", version: "r590" },
    { ts: 2, hora: "14:00", tipo: "cambio", titulo: "b", quien: "Carlos Silva", clase: "carbono", version: "r586" },
  ] };
  Object.assign(d, ((x) => ({ horas: x.horas, contadores: x.contadores, primera: x.primera, ultima: x.ultima }))(D.resumirDiario(d.entradas, d.fecha, ts("15:00"))));
  assert.equal(UI.filtrarDiario(d, "ambos"), d);
  const c = UI.filtrarDiario(d, "carbono");
  assert.equal(c.entradas.length, 1); assert.equal(c.contadores.entradas, 1); assert.equal(c.primera, "14:00");
  assert.equal(UI.filtrarDiario(d, "silicio").contadores.entradas, 1);
  const izq = UI.diarioIzqHtml(d, null);
  assert.match(izq, /cal-clase carbono/); assert.match(izq, /cal-clase silicio/); assert.match(izq, /cal-horario/);
  const der = UI.diarioHtml(d, { sinParte: true, hora: "todo" });
  assert.doesNotMatch(der, />Publicada</); assert.match(der, /Grok Bot por Carlos/);
});

test("diario: proyectos trabajados con reglas fijas, y «Hoy» vuelve siempre a la vista Día (pt1595u)", async () => {
  const D = await import("./win95-calendario-diario-lib.mjs");
  const UI = await import("./win95-calendario-ui.mjs");
  assert.deepEqual(D.proyectosDe({ tipo: "cambio", titulo: "Win95 Calendario: Diario por horas" }), ["Calendario", "Win95"]);
  assert.deepEqual(D.proyectosDe({ tipo: "cambio", titulo: "Calendario de Win95: columnas ajustables" }), ["Calendario"]);
  assert.deepEqual(D.proyectosDe({ tipo: "cambio", titulo: "XpaceOS: Admirito en la bandeja entre la bandeja de entrada e ICQGram" }), ["Win95", "Admirito"]);
  assert.deepEqual(D.proyectosDe({ tipo: "cambio", titulo: "Mac1984 · pestaña Tags" }), ["Mac 1984"]);
  assert.deepEqual(D.proyectosDe({ tipo: "cambio", titulo: "ICQGram: contacto «Importador Stock» que pide a Stock de admira.studio la descarga" }), ["ICQGram", "Stock", "admira.studio"]);
  assert.deepEqual(D.proyectosDe({ tipo: "cambio", titulo: "Cambio sin nombre", ficheros: ["mac-idea.js", "mac-idea.test.mjs"] }), ["Mac 1984"]);
  assert.deepEqual(D.proyectosDe({ tipo: "cambio", titulo: "Cambio sin nombre", rama: "csilvasantin/feat/admirito-demos-20261213" }), ["Admirito"]);
  assert.deepEqual(D.proyectosDe({ tipo: "encargo", titulo: "Encargo abierto: Arrancar a Trinity en macstudio", quien: "Trinity" }), ["Otros"]);
  assert.deepEqual(D.proyectosDe({ tipo: "encargo", titulo: "Encargo abierto: revisar demos", quien: "Walt" }), ["PortAventuraNeXT"]);
  assert.deepEqual(D.contarProyectos([{ proyectos: ["Admirito"] }, { proyectos: ["Admirito", "Win95"] }]).map((p) => p.nombre + p.n), ["Admirito2", "Win951"]);
  const d = { ok: true, fecha: "2026-12-13", hoy: true, generadoHora: "14:00", entradas: [
    { ts: 1, hora: "14:00", tipo: "cambio", titulo: "Admirito: x", quien: "Woz", clase: "silicio", proyectos: ["Admirito"] },
    { ts: 2, hora: "14:05", tipo: "cambio", titulo: "ICQGram: y", quien: "Carlos Silva", clase: "carbono", proyectos: ["ICQGram", "Stock"] },
  ] };
  Object.assign(d, ((x) => ({ horas: x.horas, contadores: x.contadores, primera: x.primera, ultima: x.ultima }))(D.resumirDiario(d.entradas, d.fecha, Date.parse("2026-12-13T14:30:00+01:00"))));
  const izq = UI.diarioIzqHtml(d, null);
  assert.match(izq, /14:00<\/b> · 2 entradas · 2 proyectos|14:00<\/b> · 2 entradas · 3 proyectos/);
  assert.match(izq, /Todo el día · 2 entradas · 3 proyectos/);
  assert.match(izq, /proyectos<\/span>|proyectos/);
  assert.match(UI.diarioHtml(d, { sinParte: true, hora: "14" }), /cal-proy/);
  const carb = UI.filtrarDiario(d, "carbono");
  assert.match(UI.diarioIzqHtml(carb, null), /Todo el día · 1 entrada · 2 proyectos/);
  const src = readFileSync(new URL("./win95-calendario-ui.mjs", import.meta.url), "utf8");
  const hoy = src.slice(src.indexOf('if (act === "hoy")'), src.indexOf('if (act === "hoy")') + 900);
  assert.match(hoy, /st\.vista = "dia"/); assert.doesNotMatch(hoy, /verResumen/);
});

test("diario: chips de proyecto pulsables y vista de proyecto del día; leyenda y contadores compactos (pt1596u)", async () => {
  const UI = await import("./win95-calendario-ui.mjs");
  const d = { ok: true, fecha: "2026-12-13", hoy: true, generadoHora: "15:00", primera: "10:01", ultima: "14:36", horas: Array(24).fill(0), contadores: { entradas: 3 }, entradas: [
    { ts: 3, hora: "14:36", tipo: "cambio", titulo: "ICQGram: y", quien: "Carlos Silva", clase: "carbono", proyectos: ["ICQGram"] },
    { ts: 1, hora: "10:01", tipo: "cambio", titulo: "Admirito: x", quien: "Woz", clase: "silicio", proyectos: ["Admirito", "Win95"] },
    { ts: 2, hora: "14:00", tipo: "cambio", titulo: "Admirito: z", quien: "Woz", clase: "silicio", proyectos: ["Admirito"] },
  ] };
  d.horas[10] = 1; d.horas[14] = 2;
  const der = UI.diarioHtml(d, { sinParte: true, hora: "14", proyecto: "Admirito" });
  assert.match(der, /<h2>Proyecto Admirito <span/); assert.doesNotMatch(der, /diciembre de 2026/);
  assert.match(der, /2 entradas de todo el día/);
  assert.match(der, /data-cal-volver/);
  assert.ok(der.indexOf('<td class="h">10:01') < der.indexOf('<td class="h">14:00'), "orden cronológico");
  assert.doesNotMatch(der, /ICQGram: y/);
  assert.match(der, /cal-proy activo/);
  const izq = UI.diarioIzqHtml(d, "14", "Admirito");
  assert.match(izq, /data-cal-proy="Admirito"/); assert.match(izq, /cal-proy activo/);
  assert.match(izq, /cal-ov-k denso/); assert.match(izq, /entr\./);
  const vacio = UI.diarioHtml({ ...d, filtro: "carbono", entradas: [d.entradas[0]] }, { sinParte: true, hora: "14", proyecto: "Admirito" });
  assert.match(vacio, /Con este filtro no hay entradas de Admirito/);
  const src = readFileSync(new URL("./win95-calendario-ui.mjs", import.meta.url), "utf8");
  assert.match(src, /data-cal-proy/); assert.match(src, /con diario<\/span>/);
});

test("diario: el título de la derecha sin fecha y proyectos del día junto a «Todo el día» (pt1597u)", async () => {
  const UI = await import("./win95-calendario-ui.mjs");
  const d = { ok: true, fecha: "2026-12-13", hoy: true, generadoHora: "15:00", primera: "10:01", ultima: "14:36", horas: Array(24).fill(0), contadores: { entradas: 3 }, entradas: [
    { ts: 1, hora: "10:01", tipo: "cambio", titulo: "Admirito: x", quien: "Woz", clase: "silicio", proyectos: ["Admirito"] },
    { ts: 2, hora: "14:00", tipo: "cambio", titulo: "Admirito: z", quien: "Woz", clase: "silicio", proyectos: ["Admirito"] },
    { ts: 3, hora: "14:36", tipo: "cambio", titulo: "ICQGram: y", quien: "Carlos Silva", clase: "carbono", proyectos: ["ICQGram"] },
  ] };
  d.horas[10] = 1; d.horas[14] = 2;
  const h = UI.diarioHtml(d, { sinParte: true, hora: "14" });
  assert.match(h, /<h2>Diario por horas · 14:00–14:59/); assert.doesNotMatch(h, /diciembre/);
  assert.ok(h.indexOf("data-cal-todo") < h.indexOf("data-cal-proyectos-dia"), "proyectos a la derecha de Todo el día");
  const pd = h.slice(h.indexOf("data-cal-proyectos-dia"));
  assert.match(pd, /data-cal-proy="Admirito"[^>]*>Admirito <small>2<\/small>/); assert.match(pd, /data-cal-proy="ICQGram"[^>]*>ICQGram <small>1<\/small>/);
  const todo = UI.diarioHtml(d, { sinParte: true, hora: "todo" });
  assert.match(todo, /<h2>Diario por horas · todo el día/); assert.doesNotMatch(todo, /diciembre/);
  const carb = UI.diarioHtml({ ...d, filtro: "carbono", entradas: [d.entradas[2]] }, { sinParte: true, hora: "14" });
  const pc = carb.slice(carb.indexOf("data-cal-proyectos-dia"));
  assert.match(pc, /ICQGram/); assert.doesNotMatch(pc, /Admirito/);
  const proy = UI.diarioHtml(d, { sinParte: true, hora: "14", proyecto: "Admirito" });
  assert.match(proy, /data-cal-proyectos-dia/);
});


test('Calendario: categoría Idea a las 08:00 del día de la tanda', async () => {
  const { entradasIdeas, resumirDiario, tsOchoMadrid } = await import('./win95-calendario-diario-lib.mjs');
  const { todasLasIdeas } = await import('./ideas-consejeros-lib.mjs');
  const kv = { v: 1, ideas: [{ pieza: 3302, dia: '2026-12-30', consejero: 'Elon Musk', hora: '2026-12-30T10:50:00+01:00', titulo: 'Puerta determinista', stockId: '1798623685533-kfp9ch', pdf: '/windows95/presentaciones/ideaia/ideaia-3302-puerta-determinista.pdf' }] };
  const ahora = Date.parse('2026-12-30T12:00:00+01:00');
  const e29 = entradasIdeas(todasLasIdeas(null), '2026-12-29', ahora);
  assert.equal(e29.length, 10);
  assert.ok(e29.every((e) => e.tipo === 'idea' && e.hora === '08:00'));
  const e30 = entradasIdeas(todasLasIdeas(kv), '2026-12-30', ahora);
  assert.equal(e30.length, 1);
  assert.match(e30[0].titulo, /Mac 1984 · Idea #3302 · Elon Musk · Puerta determinista/);
  assert.deepEqual(e30[0].enlaces.map((l) => l.texto), ['PDF', 'Stock', 'Ideas del Consejo']);
  assert.equal(new Date(tsOchoMadrid('2026-12-30')).toISOString(), '2026-12-30T07:00:00.000Z');
  assert.equal(entradasIdeas(todasLasIdeas(kv), '2026-12-30', Date.parse('2026-12-30T07:30:00+01:00')).length, 0);
  assert.equal(resumirDiario(e29, '2026-12-29', ahora).contadores.ideas, 10);
  const ui = readFileSync(new URL('./win95-calendario-ui.mjs', import.meta.url), 'utf8');
  assert.match(ui, /idea: \["Idea", "t-idea"\]/);
});
