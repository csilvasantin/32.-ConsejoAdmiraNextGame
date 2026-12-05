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
const LUCAS = lib.CONSEJEROS.find((c) => c.persona === "Lucas");
const it = (id, extra = {}) => ({ id, ts: AHORA - 100 * id % 5000, from_name: "status-web · Carlos", target_persona: "Jobs", status: "done", text: `Encargo ${id} para probar la tarjeta`, etiqueta: `#${id}.12.05`, project_id: null, ...extra });

test("los cuatro leyendas, con su rol y el dominio de su misión principal", () => {
  assert.deepEqual(lib.LEYENDAS.map((c) => [c.nombre, c.rol, c.proyecto]),
    [["Jobs", "CEO", "admira.live"], ["Woz", "CTO", "xpaceos.com"], ["Lucas", "CSO", "pixeria.com"], ["Walt", "CCO", "admira.app"]]);
  assert.equal(lib.CONSEJEROS.length, 8);
});

const pres = (persona, focus, task, haceS) => ({ persona, machine: "GrokBot", runtime: "Grok", focus, task, updated: String(AHORA - haceS) });

test("ahora: un encargo propio abierto y viejo (el #8080 de Woz) NUNCA es «ahora»; va a Abiertos", () => {
  const propios = [it(8080, { target_persona: "Wozniak", status: "in_progress", ack_at: AHORA - 3 * 86400, ts: AHORA - 3 * 86400, text: "Mejorar los asistentes de Admira" }), it(2, { target_persona: "Wozniak", status: "blocked" })];
  assert.equal(lib.ahora(WOZ, { modo: "reposo", mision: "3 mejoras Alsea", at: AHORA - 13 * 3600 }, [], AHORA), null);
  const f = lib.ficha(WOZ, propios, {}, { modo: "reposo", mision: "3 mejoras Alsea", at: AHORA - 13 * 3600 }, {}, AHORA, []);
  assert.equal(f.ahora, null);
  assert.equal(f.abiertos.total, 2); assert.equal(f.abiertos.bloqueados, 1); assert.ok(f.abiertos.recientes.some((r) => r.encargo === 8080 && r.titulo === "Mejorar los asistentes de Admira"));
  assert.doesNotMatch(JSON.stringify(f.ahora), /8080|asistentes/);
});

test("ahora: solo una tarea declarada hace < 30 min (latido con misión o estado con foco)", () => {
  const l = (min, extra = {}) => ({ modo: "trabajando", mision: "Compra de un termostato", at: AHORA - min * 60, caducado: false, ...extra });
  assert.equal(lib.ahora(WOZ, l(5), [], AHORA).texto, "Compra de un termostato");
  assert.equal(lib.ahora(WOZ, l(29), [], AHORA).fuente, "latido (consejero_latido)");
  assert.equal(lib.ahora(WOZ, l(31), [], AHORA), null, "31 min: ya no es ahora");
  // caducado a los 10 min pero declarado hace 20: sigue siendo una tarea declarada fresca
  assert.equal(lib.ahora(WOZ, l(20, { modo: "reposo", caducado: true }), [], AHORA).texto, "Compra de un termostato");
  // reposo explícito: ha acabado
  assert.equal(lib.ahora(WOZ, l(2, { modo: "reposo", caducado: false }), [], AHORA), null);
  // sin misión (solo actividad): no hay tarea declarada
  assert.equal(lib.ahora(JOBS, { modo: "trabajando", mision: null, origen: "actividad agente_encargar", at: AHORA - 10 }, [], AHORA), null);
  // estado (yokup_presencia): foco fresco de su persona; el de otro consejero no cuenta
  const ps = [pres("Disney", "Mapa 3D de PortAventura", "Acuse viejo", 10 * 60), pres("Lucas", "Vídeo Ferrari Land", "", 5 * 60)];
  const a = lib.ahora(WALT, null, ps, AHORA);
  assert.equal(a.texto, "Mapa 3D de PortAventura"); assert.match(a.fuente, /yokup_presencia/);
  assert.equal(lib.ahora(WALT, null, [pres("Disney", "Mapa 3D", "", 45 * 60)], AHORA), null);
  // gana la declaración más reciente
  assert.equal(lib.ahora(WALT, l(20), [pres("Disney", "Mapa 3D de PortAventura", "", 2 * 60)], AHORA).texto, "Mapa 3D de PortAventura");
});

test("ahora: un encargo reciente a un DeepAgent o en su bandeja tampoco es «ahora» si él no declaró nada", () => {
  const deAgentes = { Oraculo: [it(10, { target_persona: "Oraculo", from_name: "status-web · Jobs", status: "in_progress", ts: AHORA - 60 })] };
  const f = lib.ficha(JOBS, [it(11, { target_persona: "Jobs", status: "in_progress", ts: AHORA - 30 })], deAgentes, null, {}, AHORA, []);
  assert.equal(f.ahora, null);
});

test("último: lo más reciente con hora (latido, estado o histórico) o null si no hay nada", () => {
  const hist = [{ titulo: "Cierra tu #8144", ts: AHORA - 4000, hecho: AHORA - 3000, dir: "encargado", encargo: 8146 }];
  const u = lib.ultimo(JOBS, { mision: "3 mejoras", at: AHORA - 90000 }, [pres("Jobs", "Reposo tras parte", "", 80000)], hist);
  assert.equal(u.texto, "Cierra tu #8144"); assert.equal(u.ts, AHORA - 3000);
  const u2 = lib.ultimo(JOBS, { mision: "3 mejoras Alsea", at: AHORA - 50 }, [], hist);
  assert.equal(u2.texto, "3 mejoras Alsea"); assert.equal(u2.encargo, null);
  assert.equal(lib.ultimo(WALT, null, [], []), null);
  assert.doesNotMatch(JSON.stringify(lib.presenciaDe(WALT, [pres("Disney", "Escribe a carlos@admira.com ahora", "", 60)]) || {}), /carlos@/);
});

test("captura: el tipo va al principio del título; sin tipo, sin imagen de Yokup o de otro dominio no cuenta; gana la más reciente", () => {
  assert.equal(lib.tipoCaptura("Resultado · página /consejeros r492"), "resultado");
  assert.equal(lib.tipoCaptura("encargo: pantallazo en Grok Bot, 13:30"), "encargo");
  assert.equal(lib.tipoCaptura("Conversacion — con Carlos"), "conversación");
  assert.equal(lib.tipoCaptura("highscore cierre"), null);
  assert.equal(lib.tipoCaptura("Resultados varios"), null);
  const ev = (titulo, ts, image = "https://api.yokup.com/media/x.png") => ({ titulo, captured_at: ts, image });
  const d = [{ id: 1, evidencias: [ev("Encargo · a", 1796473000000), ev("Resultado · b", 1796473500000), ev("Resultado · c", 1796473999999, "https://evil.example/x.png"), ev("sin tipo", 1796474000000)] }, { id: 2, evidencias: [ev("Conversación · d", 1796470000000)] }];
  const c = lib.capturaDe(d);
  assert.equal(c.tipo, "resultado"); assert.equal(c.titulo, "b"); assert.equal(c.encargo, 1); assert.equal(c.ts, 1796473500);
  assert.equal(lib.capturaDe([]), null); assert.equal(lib.capturaDe(null), null);
  assert.doesNotMatch(JSON.stringify(lib.capturaDe([{ id: 3, evidencias: [ev("Resultado · escribe a carlos@admira.com", 1796473500000)] }])), /carlos@/);
  const dos = lib.capturasDe(d);
  assert.equal(dos.resultado.titulo, "b"); assert.equal(dos.resultado.encargo, 1);
  assert.equal(dos.encargo.tipo, "encargo"); assert.equal(dos.encargo.titulo, "a");
  const conv = lib.capturasDe([{ id: 9, evidencias: [ev("Conversación · con Carlos", 1796474000000)] }]);
  assert.equal(conv.encargo.tipo, "conversación"); assert.equal(conv.resultado, null);
  assert.deepEqual(lib.capturasDe([]), { encargo: null, resultado: null });
});

test("hoyDe: (x/y) del día de Madrid, sin repetir y sin contar lo de ayer; una declaración sin número suma a y", () => {
  assert.equal(lib.diaMadrid(AHORA * 1000), "2026-12-05");
  const ayer = AHORA - 86400;
  const propios = [
    it(10, { target_persona: "Jobs", status: "done", ts: AHORA - 100, done_at: AHORA - 50, text: "Parte del día" }),
    it(11, { target_persona: "Jobs", status: "in_progress", ts: AHORA - 200, text: "Abierto hoy" }),
    it(12, { target_persona: "Jobs", status: "done", ts: ayer, done_at: ayer, text: "Cerrado ayer" }),
    it(13, { target_persona: "Jobs", status: "done", ts: ayer, done_at: AHORA - 30, text: "Recibido ayer, cerrado hoy" }),
  ];
  const deAgentes = { Neo: [it(10, { target_persona: "Neo", from_name: "status-web · Jobs", status: "done", ts: AHORA - 100, done_at: AHORA - 50 }), it(20, { target_persona: "Neo", from_name: "status-web · Jobs", status: "pending", ts: AHORA - 80 })] };
  const hoyM = [
    { mision: "Página Consejeros", encargo: 10, cuando: AHORA - 90 },
    { mision: "Casilla de captura", encargo: null, cuando: AHORA - 40 },
    { mision: "De ayer", encargo: 99, cuando: ayer },
  ];
  const h = lib.hoyDe(JOBS, propios, deAgentes, hoyM, AHORA);
  // y: 10 y 11 recibidos hoy, 20 enviado hoy, declaración sin número; 10 no se repite. 12/13/99 no son de hoy en y (13 se recibió ayer).
  assert.equal(h.y, 4); assert.equal(h.x, 2); // 10 cerrado hoy y 13 cerrado hoy (recibido ayer)
  assert.ok(h.cerradas.includes(10) && h.cerradas.includes(13));
  assert.equal(h.declaradas, 1);
  const cero = lib.hoyDe(WALT, [], {}, [], AHORA);
  assert.deepEqual(cero, { x: 0, y: 0, cerradas: [], recibidas: [], declaradas: 0 });
  const f = lib.ficha(JOBS, propios, deAgentes, null, {}, AHORA, [], hoyM);
  assert.equal(f.hoy.x, 2); assert.equal(f.hoy.y, 4);
});

test("listasHoy y pulsarContador: x recorre finalizadas, y las encargadas o recibidas, ( y ) avanzan, 0 no navega", () => {
  const ayer = AHORA - 86400;
  const propios = [
    it(10, { target_persona: "Jobs", status: "done", ts: AHORA - 100, done_at: AHORA - 50, text: "Parte del día" }),
    it(11, { target_persona: "Jobs", status: "in_progress", ts: AHORA - 200, text: "Abierto hoy" }),
    it(12, { target_persona: "Jobs", status: "done", ts: ayer, done_at: ayer, text: "Cerrado ayer" }),
    it(13, { target_persona: "Jobs", status: "done", ts: ayer, done_at: AHORA - 30, text: "Recibido ayer, cerrado hoy" }),
  ];
  const deAgentes = { Neo: [it(10, { target_persona: "Neo", from_name: "status-web · Jobs", status: "done", ts: AHORA - 100, done_at: AHORA - 50 }), it(20, { target_persona: "Neo", from_name: "status-web · Jobs", status: "pending", ts: AHORA - 80 })] };
  const hoyM = [
    { mision: "Página Consejeros", encargo: 10, cuando: AHORA - 90 },
    { mision: "Casilla de captura", encargo: null, cuando: AHORA - 40 },
    { mision: "De ayer", encargo: 99, cuando: ayer },
  ];
  const f = lib.ficha(JOBS, propios, deAgentes, null, {}, AHORA, [], hoyM);
  assert.equal(f.hoy.x, 2); assert.equal(f.hoy.y, 4);
  assert.deepEqual(f.hoy.finalizadas.map((m) => m.encargo), [13, 10]); // por done_at, lo más reciente primero
  assert.deepEqual(f.hoy.encargadas.map((m) => m.encargo), [null, 20, 10, 11]);
  assert.match(f.hoy.encargadas[0].titulo, /Casilla de captura/);
  assert.equal(f.hoy.encargadas[0].dir, "declarada");

  let n = lib.pulsarContador(f.hoy, null, 0, "x");
  assert.equal(n.modo, "x"); assert.equal(n.item.encargo, 13); assert.equal(n.pos, "1 de 2 · finalizadas");
  assert.equal(n.hayPrev, false); assert.equal(n.haySig, true);
  n = lib.pulsarContador(f.hoy, "x", 0, "sig");
  assert.equal(n.item.encargo, 10); assert.equal(n.pos, "2 de 2 · finalizadas"); assert.equal(n.haySig, false);
  n = lib.pulsarContador(f.hoy, "x", 1, "sig"); // al final no envuelve
  assert.equal(n.item.encargo, 10); assert.equal(n.pos, "2 de 2 · finalizadas");
  n = lib.pulsarContador(f.hoy, "x", 1, "prev");
  assert.equal(n.item.encargo, 13);
  n = lib.pulsarContador(f.hoy, "x", 0, "x"); // pulsar x otra vez cancela
  assert.equal(n.modo, null); assert.equal(n.item, null); assert.equal(n.pos, null);

  n = lib.pulsarContador(f.hoy, null, 0, "y");
  assert.equal(n.modo, "y"); assert.equal(n.item.encargo, null); assert.equal(n.pos, "1 de 4 · encargadas o recibidas");
  n = lib.pulsarContador(f.hoy, "y", 0, "sig");
  assert.equal(n.item.encargo, 20);
  n = lib.pulsarContador(f.hoy, null, 0, "prev"); // sin selección, los paréntesis no navegan
  assert.equal(n.modo, null);

  const cero = lib.ficha(WALT, [], {}, null, {}, AHORA, [], []).hoy;
  const zx = lib.pulsarContador(cero, null, 0, "x");
  const zy = lib.pulsarContador(cero, null, 0, "y");
  assert.equal(zx.modo, null); assert.equal(zy.modo, null);

  // La máquina de la página (CE) coincide con la del lib.
  const ce = CE.pulsarContador(f.hoy, "x", 0, "sig");
  assert.equal(ce.pos, "2 de 2 · finalizadas"); assert.equal(ce.item.encargo, 10);
});

test("listasHoy: Lucas #8142 aparece en finalizadas con su Resultado · Ferrari Land v2", () => {
  const titulo = "Resultado · Ferrari Land × Stranger Things v2 · cima Red Force en el Upside Down";
  const propios = [it(8142, { target_persona: "Lucas", status: "done", ts: 1796427053, done_at: 1796427113, text: "3 mejoras AdmiraNeXT para hoy", from_name: "status-web · LucasGrokBot" })];
  const det = { 8142: { id: 8142, evidencias: [{ image: "https://api.yokup.com/media/fleet/2506262ae803e580.jpeg", titulo, captured_at: 1796474468489, inbox_id: 8142, owner: "LucasGrokBot" }] } };
  const hoyM = [{ mision: "Vídeo Ferrari Land × Stranger Things (Red Force en Hawkins) para PortAventuraNeXT · v3", encargo: null, cuando: 1796474446 }];
  const f = lib.ficha(LUCAS, propios, {}, { mision: hoyM[0].mision, encargo: null, at: 1796474446, modo: "reposo" }, det, AHORA, [], hoyM);
  assert.equal(f.hoy.x, 1); assert.ok(f.hoy.y >= 1);
  const fin = f.hoy.finalizadas.find((m) => m.encargo === 8142);
  assert.ok(fin); assert.equal(fin.capturas.resultado.encargo, 8142);
  assert.match(fin.capturas.resultado.titulo, /Ferrari Land × Stranger Things v2/);
  const n = lib.pulsarContador(f.hoy, null, 0, "x");
  assert.equal(n.item.encargo, 8142); assert.equal(n.pos, "1 de 1 · finalizadas");
  assert.equal(n.item.capturas.resultado.encargo, 8142);
});

test("vistaProyecto y canonicoProyecto: valor de Jobs, reserva de dominio, alias, sin inventar en actuales", () => {
  assert.equal(lib.canonicoProyecto("walt"), "Disney");
  assert.equal(lib.canonicoProyecto("Elon Musk"), "Musk");
  assert.equal(lib.canonicoProyecto("Ive"), null);
  const jobs = lib.vistaProyecto(JOBS, { valor: "Lanzadera AdmiraXperience Planeta", actualizado_por: "sistema · valor inicial", actualizado_en: AHORA });
  assert.equal(jobs.visible, "Lanzadera AdmiraXperience Planeta");
  assert.equal(jobs.definido, true);
  assert.equal(jobs.reserva, "admira.live");
  const woz = lib.vistaProyecto(WOZ, { valor: "" });
  assert.equal(woz.visible, "xpaceos.com");
  assert.equal(woz.definido, false);
  const elon = lib.CONSEJEROS.find((c) => c.persona === "Musk");
  const ev = lib.vistaProyecto(elon, null);
  assert.equal(ev.visible, "");
  assert.equal(ev.definido, false);
});

test("grupos: leyendas por defecto, actuales son Musk Huang Murati Lasseter, sin inventar proyecto", () => {
  assert.equal(lib.grupoDe(null), "leyendas"); assert.equal(lib.grupoDe("actuales"), "actuales"); assert.equal(lib.grupoDe("otro"), "leyendas");
  assert.deepEqual(lib.delGrupo("actuales").map((c) => c.persona), ["Musk", "Huang", "Murati", "Lasseter"]);
  assert.deepEqual(lib.LEYENDAS.map((c) => c.nombre), ["Jobs", "Woz", "Lucas", "Walt"]);
  assert.ok(lib.ACTUALES.every((c) => c.proyecto === ""));
});

test("idsParaDetalle y captura incluyen el encargo declarado en el latido (caso Walt #8145, destinatario Cypher)", () => {
  const ids = lib.idsParaDetalle(WALT, [], {}, 5, { encargo: 8145, modo: "trabajando", at: AHORA }, []);
  assert.ok(ids.includes(8145));
  const det = { 8145: { id: 8145, evidencias: [{ image: "https://api.yokup.com/media/fleet/mapa.png", titulo: "Encargo · Mapa 3D PortAventura v3 a los 12 s, Ferrari Land en curso", captured_at: (AHORA - 30) * 1000, inbox_id: 8145 }] } };
  const f = lib.ficha(WALT, [], {}, { encargo: 8145, modo: "trabajando", at: AHORA, mision: "Mapa 3D" }, det, AHORA, []);
  assert.equal(f.captura.tipo, "encargo"); assert.equal(f.captura.encargo, 8145);
  assert.match(f.captura.titulo, /Mapa 3D PortAventura/);
});

test("Lucas #8142: el Resultado · Ferrari Land v2 se pinta aunque el encargo quede fuera de los 5 más recientes y la misión de hoy no lleve número", () => {
  const titulo = "Resultado · Ferrari Land × Stranger Things v2 · cima Red Force en el Upside Down";
  assert.equal(lib.tipoCaptura(titulo), "resultado");
  assert.equal(lib.tipoCaptura("Resultado·Ferrari Land sin espacios"), "resultado");
  const masNuevos = Array.from({ length: 8 }, (_, i) => it(9000 + i, { target_persona: "Lucas", status: "done", ts: AHORA - i, done_at: AHORA - i, from_name: "status-web · Carlos" }));
  const propios = [...masNuevos, it(8142, { target_persona: "Lucas", status: "done", ts: 1796427053, done_at: 1796427113, text: "3 mejoras AdmiraNeXT para hoy", from_name: "status-web · LucasGrokBot" })];
  const hoyM = [{ mision: "Vídeo Ferrari Land × Stranger Things (Red Force en Hawkins) para PortAventuraNeXT · v3", encargo: null, cuando: 1796474446 }];
  const latido = { mision: hoyM[0].mision, encargo: null, at: 1796474446, modo: "reposo", caducado: true };
  // Sin los ids de hoy, los 8 más nuevos desplazan el #8142 fuera de CON_DETALLE=5.
  const soloHist = lib.historico(LUCAS, propios, {}, {}, 5).map((e) => e.encargo);
  assert.equal(soloHist.includes(8142), false);
  const ids = lib.idsParaDetalle(LUCAS, propios, {}, 5, latido, [], hoyM, AHORA);
  assert.ok(ids.includes(8142), "el #8142 de hoy tiene que seguir pidiéndose el detalle");
  const det = { 8142: { id: 8142, evidencias: [{ image: "https://api.yokup.com/media/fleet/2506262ae803e580.jpeg", titulo, captured_at: 1796474468489, inbox_id: 8142, owner: "LucasGrokBot" }] } };
  const f = lib.ficha(LUCAS, propios, {}, latido, det, AHORA, [], hoyM);
  assert.equal(f.capturas.resultado.encargo, 8142);
  assert.match(f.capturas.resultado.titulo, /Ferrari Land × Stranger Things v2/);
  assert.equal(f.capturas.encargo, null);
});

test("misionDeclarada: ignora el auto-latido de yokup_evidencia y el de acusar un encargo", () => {
  assert.equal(lib.misionDeclarada("Mapa 3D PortAventura: Ferrari Land con logos"), "Mapa 3D PortAventura: Ferrari Land con logos");
  assert.equal(lib.misionDeclarada("encargo #8145.12.05 · evidencia registrada"), "");
  assert.equal(lib.misionDeclarada("misión FLT-1 · evidencia registrada"), "");
  assert.equal(lib.misionDeclarada("encargo #8148"), "");
  assert.equal(lib.latidoDe({ mision: "encargo #8145.12.05 · evidencia registrada", at: AHORA, modo: "trabajando" }), null);
});

test("tras reposo, Último y la captura salen del diario de hoy (caso Walt #8145/#8147), no de «evidencia registrada»", () => {
  const hoy = [
    { mision: "Mapa 3D PortAventura: Ferrari Land con logos y enlaces en portaventuranext.com/3D (MBP16)", encargo: 8145, cuando: AHORA - 84 * 60 },
    { mision: "encargo #8145.12.05 · evidencia registrada", encargo: 8145, cuando: AHORA - 46 * 60 },
    { mision: "Mapa 3D PortAventura: leyenda con árboles como obstáculo y etiquetas sin solaparse", encargo: 8147, cuando: AHORA - 19 * 60 },
  ];
  const latidoReposo = { modo: "reposo", mision: null, encargo: null, at: AHORA - 5 * 60, caducado: false };
  // El encargo ya no está en el latido vigente, pero sí en el diario.
  const ids = lib.idsParaDetalle(WALT, [], {}, 5, latidoReposo, [], hoy);
  assert.ok(ids.includes(8145) && ids.includes(8147));
  const det = { 8145: { id: 8145, evidencias: [{ image: "https://api.yokup.com/media/fleet/63c6045b7205bee1.jpeg", titulo: "Encargo · Mapa 3D PortAventura v4 con Ferrari Land a los 12 s, modo leyenda en curso", captured_at: (AHORA - 46 * 60) * 1000, inbox_id: 8145, owner: "DisneyGrokBot" }] } };
  const f = lib.ficha(WALT, [], {}, latidoReposo, det, AHORA, [], hoy);
  assert.equal(f.ahora, null, "reposo explícito: no es Ahora, aunque la misión de #8147 tenga menos de 30 min");
  assert.equal(f.ultimo.texto, "Mapa 3D PortAventura: leyenda con árboles como obstáculo y etiquetas sin solaparse");
  assert.equal(f.ultimo.encargo, 8147);
  assert.equal(f.ultimo.ts, AHORA - 19 * 60);
  assert.doesNotMatch(f.ultimo.texto, /evidencia registrada/);
  assert.equal(f.captura.tipo, "encargo"); assert.equal(f.captura.encargo, 8145);
  assert.match(f.captura.titulo, /v4 con Ferrari Land/);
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
    if (u.includes("/consejeros/latido")) return new Response(JSON.stringify({ ok: true, consejeros: { Jobs: { modo: "trabajando", mision: "Página Consejeros con datos reales", at: AHORA - 60, caducado: false } } }), { status: 200 });
    if (u.includes("/consejeros/proyecto")) return new Response(JSON.stringify({ ok: true, consejeros: { Jobs: { persona: "Jobs", valor: "Lanzadera AdmiraXperience Planeta", actualizado_en: AHORA - 10, actualizado_por: "sistema · valor inicial", historico: [] }, Wozniak: { persona: "Wozniak", valor: "", actualizado_en: null, actualizado_por: null, historico: [] } } }), { status: 200 });
    if (u.includes("/api/presence")) return new Response(JSON.stringify({ ok: true, presence: [pres("Disney", "Mapa 3D de PortAventura", "", 120), pres("Wozniak", "misión FLT-102989: Mejorar los asistentes de Admira", "Cierre bloqueado", 3 * 86400)], now: AHORA }), { status: 200 });
    if (u.includes("/api/bot-inbox/")) {
      if (!detalle) return new Response("no", { status: 500 });
      const id = Number(u.split("/").pop());
      return new Response(JSON.stringify({ ok: true, item: { id, text: `Texto completo ${id}`, evidencias: [{ image: "https://api.yokup.com/media/p.png", titulo: "Resultado", captured_at: 5 }, ...(id === 30 ? [{ image: "https://api.yokup.com/media/c.png?yk_exp=1", titulo: "Conversación · Carlos pide el pantallazo · 13:31 Madrid", captured_at: (AHORA - 120) * 1000 }, { image: "https://api.yokup.com/media/h.png", titulo: "highscore inicio", captured_at: (AHORA - 5) * 1000 }] : [])] } }), { status: 200 });
    }
    const p = new URL(u).searchParams.get("persona");
    const items = p === "Jobs" ? [it(30, { target_persona: "Jobs", status: "in_progress", text: "Parte del día" })]
      : p === "Oraculo" ? [it(31, { target_persona: "Oraculo", from_name: "status-web · Jobs", text: "Dibujar bandera de Chipre en ASCII" })] : [];
    return new Response(JSON.stringify({ ok: true, items }), { status: 200 });
  };
  return { f, vistos };
}

test("API: 8 fichas (4 leyendas + 4 actuales) con ahora, histórico y proof of play; la llave de panel no sale en la respuesta", async () => {
  const { f, vistos } = remoto();
  const d = await api.construir({ env: { ADMIRA_TELEGRAM_PANEL_KEY: "LLAVE-SECRETA-123" }, fetchImpl: f, ahoraS: AHORA });
  assert.equal(d.ok, true);
  assert.deepEqual(d.consejeros.map((c) => c.nombre), ["Jobs", "Woz", "Lucas", "Walt", "Elon", "Jensen", "Mira", "Lasseter"]);
  assert.deepEqual(d.consejeros.map((c) => c.grupo), ["leyendas", "leyendas", "leyendas", "leyendas", "actuales", "actuales", "actuales", "actuales"]);
  const jobs = d.consejeros[0];
  assert.equal(jobs.proyecto_principal.visible, "Lanzadera AdmiraXperience Planeta");
  assert.equal(jobs.proyecto_principal.definido, true);
  assert.equal(jobs.proyecto_principal.reserva, "admira.live");
  assert.equal(d.consejeros[1].proyecto_principal.visible, "xpaceos.com"); // Woz: sin definir, dominio de reserva
  assert.equal(d.consejeros[1].proyecto_principal.definido, false);
  assert.equal(jobs.ahora.texto, "Página Consejeros con datos reales"); assert.equal(jobs.ahora.estado, "declarado");
  assert.equal(jobs.abiertos.total, 1); // su encargo #30 en curso va a Abiertos, no a «ahora»
  assert.equal(d.consejeros[3].ahora.texto, "Mapa 3D de PortAventura"); // Walt: estado declarado fresco
  assert.equal(d.presencia_ok, true);
  assert.deepEqual(jobs.historico.map((e) => [e.encargo, e.dir]).sort((a, b) => a[0] - b[0]), [[30, "recibido"], [31, "encargado"]]);
  assert.ok(jobs.historico.every((e) => e.evidencia && e.evidencia.image.startsWith("https://api.yokup.com/media/")));
  assert.equal(jobs.con_proof, 2);
  assert.equal(d.consejeros[1].ahora, null); // Woz: su estado declarado es de hace 3 días → no es «ahora», no inventado
  assert.match(d.consejeros[1].ultimo.texto, /Mejorar los asistentes/); assert.ok(d.consejeros[1].ultimo.ts < AHORA - 86400);
  assert.equal(d.consejeros[2].ultimo, null); // Lucas sin nada → null
  // casilla de captura: Jobs tiene una de conversación (ms → s); las sin tipo (highscore, «Resultado» pelado) no cuentan; el resto, null
  assert.deepEqual(jobs.captura, { image: "https://api.yokup.com/media/c.png?yk_exp=1", tipo: "conversación", titulo: "Carlos pide el pantallazo · 13:31 Madrid", ts: AHORA - 120, encargo: 30 });
  assert.deepEqual(d.consejeros.filter((c) => c.persona !== "Jobs").every((c) => c.captura == null), true);
  assert.equal(d.consejeros.find((c) => c.persona === "Murati").ahora, null);
  assert.equal(d.consejeros.find((c) => c.persona === "Lasseter").ultimo, null);
  assert.doesNotMatch(JSON.stringify(d), /LLAVE-SECRETA/);
  assert.ok(vistos.length <= 20, "pocas subpeticiones");
});

test("API: sin llave de panel no hay capturas y lo dice (sin_detalle = -1); sin bandeja, ok=false", async () => {
  const d = await api.construir({ env: {}, fetchImpl: remoto().f, ahoraS: AHORA });
  assert.equal(d.sin_detalle, -1); assert.ok(d.consejeros[0].historico.every((e) => e.evidencia === null));
  const roto = await api.construir({ env: {}, fetchImpl: async () => new Response("x", { status: 503 }), ahoraS: AHORA });
  assert.equal(roto.ok, false); assert.equal(roto.consejeros[0].ahora, null); assert.equal(roto.consejeros[0].ultimo, null); assert.equal(roto.latido_ok, false); assert.equal(roto.presencia_ok, false);
});

test("API: es privada: sin cookie 401; con la cookie de la puerta de una persona, 200", async () => {
  const env = { PUERTA_FIRMA: FIRMA };
  const req = (h = {}) => new Request("https://www.admira.live/api/consejeros/estado", { headers: h });
  const r401 = await api.onRequestGet({ request: req(), env, fetchImpl: remoto().f });
  assert.equal(r401.status, 401);
  const c = await emitir(FIRMA, "persona", "prueba");
  const cookie = cookieDe(c.valor, c.maxAge);
  const r = await api.onRequestGet({ request: req({ cookie: cookie.split(";")[0] }), env, fetchImpl: remoto().f });
  assert.equal(r.status, 200); assert.equal((await r.json()).consejeros.length, 8);
});

test("API proyecto: GET público; POST solo con sesión de persona, y etiqueta Carlos · /consejeros", async () => {
  const proy = await import("./functions/api/consejeros/proyecto.js");
  const { onRequestGet, onRequestPost } = proy;
  const env = { PUERTA_FIRMA: FIRMA, ADMIRA_TELEGRAM_PANEL_KEY: "panel-key-de-prueba-32chars!!" };
  const vistas = [];
  const f = async (u, init = {}) => {
    vistas.push({ u: String(u), method: init.method || "GET", body: init.body, auth: (init.headers || {}).authorization });
    return new Response(JSON.stringify({ ok: true, persona: "Lucas", valor: "pixeria.com", actualizado_por: "Carlos · /consejeros", actualizado_en: AHORA, historico: [] }), { status: 200 });
  };
  const g = await onRequestGet({ request: new Request("https://www.admira.live/api/consejeros/proyecto?persona=Lucas"), env, fetchImpl: f });
  assert.equal(g.status, 200);
  const no = await onRequestPost({ request: new Request("https://www.admira.live/api/consejeros/proyecto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ persona: "Lucas", proyecto: "pixeria.com" }) }), env, fetchImpl: f });
  assert.equal(no.status, 401);
  const c = await emitir(FIRMA, "persona", "csilva@admira.com");
  const cookie = cookieDe(c.valor, c.maxAge);
  const ok = await onRequestPost({ request: new Request("https://www.admira.live/api/consejeros/proyecto", { method: "POST", headers: { "content-type": "application/json", cookie: cookie.split(";")[0] }, body: JSON.stringify({ persona: "Lucas", proyecto: "pixeria.com" }) }), env, fetchImpl: f });
  assert.equal(ok.status, 200);
  const post = vistas.find((x) => x.method === "POST");
  assert.ok(post && post.auth.startsWith("Bearer "));
  assert.match(post.body, /Carlos · \/consejeros/);
  const agente = await emitir(FIRMA, "agente", "Neo");
  const ag = await onRequestPost({ request: new Request("https://www.admira.live/api/consejeros/proyecto", { method: "POST", headers: { "content-type": "application/json", cookie: cookieDe(agente.valor, agente.maxAge).split(";")[0] }, body: JSON.stringify({ persona: "Jobs", proyecto: "x" }) }), env, fetchImpl: f });
  assert.equal(ag.status, 401);
});


// ── Vista del navegador ─────────────────────────────────────────────────────────────────────────────────────
test("vista: une ficha y tarjeta de la flota; lo que falta queda en null", () => {
  const ficha = { persona: "Jobs", nombre: "Jobs", rol: "CEO", proyecto: "admira.live", ahora: { texto: "x", estado: "declarado", ts: AHORA - 60 }, ultimo: { texto: "y", ts: AHORA - 60 }, abiertos: { total: 2, bloqueados: 1, recientes: [{ encargo: 1 }] }, latido: { ts: AHORA - 300 }, historico: [{ titulo: "a" }], con_proof: 1 };
  const t = { agente: "Jobs", maquina: "MacBookPro16", haceS: 400, abiertos: 5, bloqueados: 1, hechasHoy: [{}], appMaquinas: [{ corta: "MBP16" }, { corta: "Mini" }] };
  const v = CE.vista(ficha, t, AHORA);
  assert.equal(v.maquina, "MacBookPro16"); assert.equal(v.luz, null); assert.deepEqual(Array.from(v.appsAbiertas), ["MBP16", "Mini"]);
  assert.equal(v.ultimoLatido, AHORA - 300); assert.equal(v.ultimoLatidoEdad, "hace 5 min"); assert.equal(v.hechasHoy, 1); assert.equal(v.abiertos, 2); assert.equal(v.bloqueados, 1); assert.equal(v.abiertosRecientes.length, 1);
  const sinAhora = CE.vista(Object.assign({}, ficha, { ahora: null }), t, AHORA);
  assert.equal(sinAhora.luz, null); assert.equal(sinAhora.ahora, null); assert.equal(sinAhora.ultimo.texto, "y");
  const vacio = CE.vista({ persona: "Lucas", nombre: "Lucas", historico: [] }, null, AHORA);
  assert.equal(vacio.maquina, null); assert.equal(vacio.ultimoLatido, null); assert.equal(vacio.abiertos, null); assert.equal(vacio.luz, null);
  const conHoy = CE.vista(Object.assign({}, ficha, { hoy: { x: 2, y: 5 } }), t, AHORA);
  assert.equal(conHoy.hoy.x, 2); assert.equal(conHoy.hoy.y, 5); assert.equal(conHoy.hechasHoy, 2);
});

test("piloto de grupo: Grok Bot abierto enciende a los 4 leyendas; el que trabaja sale amarillo; los actuales siguen apagados", () => {
  const jobs = CE.vista({ persona: "Jobs", nombre: "Jobs", grupo: "leyendas", ahora: { texto: "Página Consejeros", ts: AHORA - 60 }, latido: { ts: AHORA - 60 } }, { agente: "Jobs", appMaquinas: [{ corta: "Mini" }] }, AHORA);
  const woz = CE.vista({ persona: "Wozniak", nombre: "Woz", grupo: "leyendas", ahora: null, latido: { ts: AHORA - 4000 } }, { agente: "Wozniak", appMaquinas: [{ corta: "Mini" }] }, AHORA);
  const lucas = CE.vista({ persona: "Lucas", nombre: "Lucas", grupo: "leyendas" }, { agente: "Lucas", appMaquinas: [{ corta: "Mini" }] }, AHORA);
  const walt = CE.vista({ persona: "Disney", nombre: "Walt", grupo: "leyendas" }, { agente: "Disney", abiertoApp: "Grok Bot abierto en Mini (cuenta Leyendas)", appMaquinas: [{ corta: "Mini" }] }, AHORA);
  const flota = { tarjetas: [
    { agente: "Jobs", abiertoApp: "Grok Bot abierto en Mini (cuenta Leyendas)", appMaquinas: [{ corta: "Mini" }] },
    { agente: "Musk", appMaquinas: [] },
  ] };
  const est = CE.estadoGrupo([jobs, woz, lucas, walt], flota, "leyendas", AHORA);
  assert.equal(est.luz, "verde"); assert.equal(est.rotulo, "Leyendas · en vivo"); assert.equal(est.abierto, true);
  assert.equal(CE.luzTarjeta(est, jobs, AHORA), "amarillo");
  assert.equal(CE.luzTarjeta(est, woz, AHORA), "verde");
  assert.equal(CE.luzTarjeta(est, lucas, AHORA), "verde");
  assert.equal(CE.luzTarjeta(est, walt, AHORA), "verde");
  const act = CE.estadoGrupo([CE.vista({ persona: "Musk", grupo: "actuales" }, null, AHORA)], flota, "actuales", AHORA);
  assert.equal(act.luz, "rojo"); assert.equal(act.rotulo, "Actuales · apagado");
  assert.equal(CE.luzTarjeta(act, { persona: "Musk" }, AHORA), "rojo");
  assert.doesNotMatch(JSON.stringify(est), /@admira\.com|@gmail\.com/);
});

test("piloto de grupo: sin Grok Bot ni señal de vida reciente no se inventa en vivo; un latido fresco sí enciende al grupo", () => {
  const muertos = ["Jobs", "Wozniak", "Lucas", "Disney"].map((p) => CE.vista({ persona: p, grupo: "leyendas", ahora: null, latido: { ts: AHORA - 4000 } }, null, AHORA));
  const off = CE.estadoGrupo(muertos, { tarjetas: [], appsGrokBot: [] }, "leyendas", AHORA);
  assert.equal(off.luz, "rojo"); assert.equal(off.abierto, false); assert.equal(off.rotulo, "Leyendas · apagado");
  const conVida = muertos.slice();
  conVida[1] = CE.vista({ persona: "Wozniak", grupo: "leyendas", ahora: null, latido: { ts: AHORA - 10 * 60 } }, null, AHORA);
  const vivo = CE.estadoGrupo(conVida, { tarjetas: [], appsGrokBot: [] }, "leyendas", AHORA);
  assert.equal(vivo.luz, "verde"); assert.equal(vivo.abierto, false, "hay vida, pero no se inventa un Grok Bot abierto");
  assert.equal(CE.luzTarjeta(vivo, conVida[1], AHORA), "verde");
  // pulso fresco de la cuenta de actuales (Murati hereda el grupo aunque no tenga ficha de app)
  const apps = { appsGrokBot: [{ maquina: "MacBookPro16", cuenta: "csilvasantin@gmail.com", haceS: 40, fuente: "app" }], tarjetas: [] };
  const murati = CE.vista({ persona: "Murati", grupo: "actuales" }, null, AHORA);
  const estA = CE.estadoGrupo([murati], apps, "actuales", AHORA);
  assert.equal(estA.luz, "verde"); assert.equal(estA.abierto, true);
  assert.equal(CE.luzTarjeta(estA, murati, AHORA), "verde");
  assert.doesNotMatch(estA.rotulo, /@/);
  // pulso viejo (> 15 min) no cuenta como abierto
  const viejo = CE.estadoGrupo([murati], { appsGrokBot: [{ maquina: "MacBookPro16", cuenta: "csilvasantin@gmail.com", haceS: 2000, fuente: "app" }], tarjetas: [] }, "actuales", AHORA);
  assert.equal(viejo.abierto, false); assert.equal(viejo.luz, "rojo");
});

test("trabajando: un encargo en curso de hace menos de 30 min pone la tarjeta en amarillo si el grupo está en vivo", () => {
  const v = CE.vista({ persona: "Wozniak", grupo: "leyendas", ahora: null, abiertos: { total: 1, bloqueados: 0, recientes: [{ encargo: 8148, estado: "en curso", ts: AHORA - 5 * 60, titulo: "XpaceOS" }] } }, { agente: "Wozniak", appMaquinas: [{ corta: "Mini" }] }, AHORA);
  assert.equal(CE.trabajando(v, AHORA), true);
  const est = CE.estadoGrupo([v], { tarjetas: [{ agente: "Wozniak", appMaquinas: [{ corta: "Mini" }], abiertoApp: "x" }] }, "leyendas", AHORA);
  assert.equal(CE.luzTarjeta(est, v, AHORA), "amarillo");
  const viejo = CE.vista({ persona: "Wozniak", ahora: null, abiertos: { recientes: [{ encargo: 8080, estado: "en curso", ts: AHORA - 3 * 86400, titulo: "viejo" }] } }, null, AHORA);
  assert.equal(CE.trabajando(viejo, AHORA), false);
});

test("vista: edad, hora de Madrid y filtro del histórico", () => {
  assert.equal(CE.edad(30), "hace 30 s"); assert.equal(CE.edad(7 * 60), "hace 7 min"); assert.equal(CE.edad(3 * 3600), "hace 3 h"); assert.equal(CE.edad(3 * 86400), "hace 3 días"); assert.equal(CE.edad(null), null);
  assert.match(CE.fecha(1796471627), /^0?5\/12,? 12:53$/);
  const h = [{ titulo: "Bandera de Chipre", etiqueta: "#1", estado: "done", con: "Oraculo" }, { titulo: "Alsea", etiqueta: "#2", estado: "blocked", con: "x" }];
  assert.equal(CE.filtrar(h, "oráculo").length, 1); assert.equal(CE.filtrar(h, "").length, 2); assert.equal(CE.filtrar(h, "zzz").length, 0);
});

// ── Página, barra y alias ───────────────────────────────────────────────────────────────────────────────────
test("página: el conmutador Consejeros pasa de leyendas a actuales y deja el grupo en la URL", () => {
  const html = readFileSync("consejeros/index.html", "utf8"), js = readFileSync("consejeros/consejeros.js", "utf8");
  assert.match(html, /id="cons-grupo"/);
  assert.match(html, /cons-leyenda/);
  assert.match(html, /verde disponible/);
  assert.match(html, /amarillo trabajando/);
  assert.match(html, /rojo apagado/);
  assert.match(js, /grupo=actuales/);
  assert.match(js, /estadoGrupo/);
  assert.match(js, /est\.rotulo/);
  assert.match(js, /en vivo|apagado/);
  assert.match(js, /armarConmutador/);
  assert.doesNotMatch(js, /<select|selector/);
});

test("página: Consejeros arriba y debajo lo de siempre (Consejo de 8 roles y máquinas)", () => {
  const h = readFileSync("consejeros/index.html", "utf8");
  assert.match(h, /<title>Consejeros · /); assert.match(h, /data-yk-title="CONSEJEROS"/); assert.match(h, /<h1>Consejeros /);
  assert.doesNotMatch(h, /<h1>Asignaciones/);
  assert.ok(h.indexOf('id="cons"') < h.indexOf('id="members"') && h.indexOf('id="members"') < h.indexOf('id="machines"'), "tarjetas → Consejo → máquinas");
  assert.match(h, /consejeros-estado\.js/); assert.match(h, /consejeros\/consejeros\.js/);
  const js = readFileSync("consejeros/consejeros.js", "utf8");
  assert.match(js, /\/api\/consejeros\/estado/); assert.match(js, /"Último"/); assert.match(js, /"Ahora"/); assert.match(js, /casillasCaptura/); assert.match(js, /sin captura de encargo/); assert.match(js, /sin resultado todavía/); assert.match(js, /cc-xy/); assert.match(js, /cerradas \/ recibidas o declaradas hoy/); assert.match(js, /pulsarContador/); assert.match(js, /cc-xy-pos/); assert.match(js, /cc-xy-activo/); assert.match(js, /"Finalizada"/);
  assert.match(js, /dblclick/); assert.match(js, /TOQUE_LARGO_MS/); assert.match(js, /cc-proy/); assert.match(js, /\/api\/consejeros\/proyecto/); assert.match(js, /"Enter"/); assert.match(js, /"Escape"/); assert.match(js, /yokup_evidencia/); assert.match(js, /grupo=actuales/); assert.match(js, /estadoGrupo/); assert.match(js, /armarConmutador/); assert.match(js, /Sin declarar/); assert.match(js, /\/api\/flota\/trabajando/);
  assert.doesNotMatch(js, /innerHTML\s*=/, "texto de datos siempre con textContent");
  const css = readFileSync("consejeros/consejeros.css", "utf8");
  assert.match(css, /min-width:\s*44px/); assert.match(css, /min-height:\s*44px/);
  assert.match(css, /\.cc-xy button\.cc-xy-activo/);
  assert.match(css, /\.cc-xy button\.cc-xy-activo[^}]*background:\s*#ffe44d/);
  assert.match(css, /\.cc-xy-par::before[^}]*width:\s*44px/);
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
