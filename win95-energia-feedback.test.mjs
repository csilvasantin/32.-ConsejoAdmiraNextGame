import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  estadoVacio, encolar, colaEjecutor, aplicarResultado, resumenPublico, normalizarOrden,
} from "./win95-energia-lib.mjs";
import {
  limpiarOptimista, monitorVerificadoApagado, feedbackOrden, estadoVisible, CLAVE_OPTIMISTA,
} from "./win95-energia-feedback-lib.mjs";
import { monitorApagado } from "./win95-xpaceos-planeta.mjs";

const T0 = Date.parse("2026-12-28T13:28:00Z");

function ordenReal(accion, pcs) {
  const n = normalizarOrden({ accion, pcs, confirmar: true, simulado: false }, { real: true });
  let e = estadoVacio();
  const r = encolar(e, n, "Carlos · AdmiraNeXT03", T0);
  const cola = colaEjecutor(r.estado, T0 + 1000);
  return { estado: cola.estado, id: r.orden.id };
}

test("encolar apagar_monitor no marca el monitor como apagado", () => {
  const { estado } = ordenReal("apagar_monitor", ["01", "02", "03", "04", "05"]);
  const pub = resumenPublico(estado, T0 + 2000, { real: true });
  for (const pc of pub.pcs) {
    assert.equal(pc.monitorApagado, false);
    assert.equal(pc.monitorVerificado, false);
  }
  assert.equal(pub.ordenes[0].estado, "recogida");
  const fb = feedbackOrden(pub.ordenes[0], pub, T0 + 3000);
  assert.match(fb.texto, /Apagando monitor|En curso en Planeta/);
  assert.doesNotMatch(fb.texto, /^Monitor apagado/);
  assert.equal(fb.final, false);
});

test("fallida del ejecutor antiguo no deja monitor apagado y muestra el rechazo", () => {
  const { estado, id } = ordenReal("apagar_monitor", ["01", "02", "03", "04", "05"]);
  const r = aplicarResultado(estado, { id, ok: false, simulado: true, detalle: "orden rechazada por el ejecutor (fuera de la lista)" }, T0 + 5000);
  assert.equal(r.orden.estado, "fallida");
  const pub = resumenPublico(r.estado, T0 + 6000, { real: true });
  for (const pc of pub.pcs) assert.equal(pc.monitorApagado, false);
  const fb = feedbackOrden(pub.ordenes[0], pub, T0 + 6000);
  assert.equal(fb.tono, "error");
  assert.match(fb.texto, /No se apagó el monitor/);
  assert.match(fb.texto, /orden rechazada por el ejecutor/);
});

test("hecha sin verificación no marca monitor apagado", () => {
  const { estado, id } = ordenReal("apagar_monitor", ["01"]);
  const r = aplicarResultado(estado, { id, ok: true, simulado: false, pcs: { "01": { ok: true, detalle: "monitores apagados" } } }, T0 + 4000);
  assert.equal(r.orden.estado, "hecha");
  const pub = resumenPublico(r.estado, T0 + 5000, { real: true });
  assert.equal(pub.pcs[0].monitorApagado, false);
  const fb = feedbackOrden(pub.ordenes[0], pub, T0 + 5000);
  assert.equal(fb.tono, "aviso");
  assert.match(fb.texto, /sin verificación de hardware/);
});

test("hecha verificada por equipo marca monitor apagado verificado", () => {
  const { estado, id } = ordenReal("apagar_monitor", ["01", "02"]);
  const r = aplicarResultado(estado, {
    id, ok: true, simulado: false,
    pcs: { "01": { ok: true, detalle: "ok" }, "02": { ok: true, detalle: "ok" } },
    detalle_equipos: {
      "01": { ok: true, verificado: true, detalle: "monitor apagado verificado" },
      "02": { ok: true, verificado: true, detalle: "monitor apagado verificado" },
    },
  }, T0 + 4000);
  const pub = resumenPublico(r.estado, T0 + 5000, { real: true });
  assert.equal(pub.pcs.find((p) => p.id === "admiranext01").monitorApagado, true);
  assert.equal(pub.pcs.find((p) => p.id === "admiranext02").monitorVerificado, true);
  assert.equal(pub.pcs.find((p) => p.id === "admiranext03").monitorApagado, false);
  const fb = feedbackOrden(pub.ordenes[0], pub, T0 + 5000);
  assert.equal(fb.tono, "ok");
  assert.match(fb.texto, /✓ Monitor apagado verificado/);
  assert.match(fb.texto, /AdmiraNeXT01 ✓/);
});

test("un modo posterior quita el monitor apagado verificado", () => {
  const a = ordenReal("apagar_monitor", ["01"]);
  const off = aplicarResultado(a.estado, { id: a.id, ok: true, simulado: false, detalle_equipos: { "01": { ok: true, verificado: true } } }, T0 + 2000);
  const n = normalizarOrden({ accion: "kiosko", pcs: ["01"], simulado: false }, { real: true });
  const en = encolar(off.estado, n, "Carlos", T0 + 3000);
  const on = aplicarResultado(en.estado, { id: en.orden.id, ok: true, simulado: false, pcs: { "01": { ok: true } } }, T0 + 4000);
  const pub = resumenPublico(on.estado, T0 + 5000, { real: true });
  assert.equal(pub.pcs[0].monitorApagado, false);
});

test("apagar verificado sin respuesta en red marca equipo apagado verificado", () => {
  const { estado, id } = ordenReal("apagar", ["03"]);
  const r = aplicarResultado(estado, { id, ok: true, simulado: false, detalle_equipos: { "03": { ok: true, verificado: true, detalle: "apagado verificado (sin respuesta en red)" } } }, T0 + 8000);
  const pub = resumenPublico(r.estado, T0 + 9000, { real: true });
  const pc = pub.pcs.find((p) => p.id === "admiranext03");
  assert.equal(pc.apagadoVerificado, true);
  const fb = feedbackOrden(pub.ordenes[0], pub, T0 + 9000);
  assert.match(fb.texto, /Equipo apagado verificado/);
  assert.match(fb.texto, /sin respuesta en red/);
});

test("localStorage optimista antiguo se borra y no pinta Monitor apagado", () => {
  const mem = new Map([[CLAVE_OPTIMISTA, JSON.stringify(["admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05"])]]);
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  globalThis.ADMIRA_ENERGIA_ESTADO = { pcs: ["01", "02", "03", "04", "05"].map((n) => ({ id: "admiranext" + n, monitorApagado: false, monitorVerificado: false })) };
  limpiarOptimista(storage);
  assert.equal(storage.getItem(CLAVE_OPTIMISTA), null);
  mem.set(CLAVE_OPTIMISTA, JSON.stringify(["admiranext01"]));
  assert.equal(monitorApagado("admiranext01", storage), false);
  assert.equal(storage.getItem(CLAVE_OPTIMISTA), null);
  globalThis.ADMIRA_ENERGIA_ESTADO = { pcs: [{ id: "admiranext01", monitorApagado: true, monitorVerificado: true }] };
  assert.equal(monitorApagado("admiranext01", storage), true);
  assert.equal(monitorVerificadoApagado({ monitorApagado: true, monitorVerificado: false }), false);
});

test("la UI ya no escribe el apagado optimista ni usa alert de orden encolada", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /localStorage\.setItem\(claveMon/);
  assert.doesNotMatch(html, /msgBox\('Energía','Orden encolada'/);
  assert.match(html, /id="energiaFeedback"/);
  assert.match(html, /energiaFeedbackSeguir/);
  const pl = readFileSync(new URL("./win95-xpaceos-planeta.mjs", import.meta.url), "utf8");
  assert.match(pl, /xoEnergiaFeedback/);
  assert.match(pl, /monitorVerificadoApagado/);
});

test("estado visible separa equipo y monitor mientras está pendiente", () => {
  const datos = {
    pcs: [{ id: "admiranext01", energia: "encendido", monitorApagado: false, monitorVerificado: false }],
    ordenes: [{ id: "x", accion: "apagar_monitor", pcs: ["AdmiraNeXT01"], pcsIds: ["admiranext01"], estado: "pendiente", creado: T0, hora: "14:28" }],
    ejecutor: { vivo: true, ultimo: "14:28" },
  };
  const vis = estadoVisible("admiranext01", datos, datos.ordenes[0], T0 + 1000);
  assert.match(vis.monitor, /apagando monitor/i);
  assert.equal(vis.monitorApagado, false);
  assert.equal(vis.equipo, "encendido");
});
