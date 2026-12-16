/**
 * /api/win95/calendario/bitacora — la bitácora del Calendario de Win95 (Carlos pt69u, 13-dic-2026).
 * El Calendario como REPOSITORIO de trabajo: todo lo que se hace queda anotado por fecha para que los DeepAgents, los
 * consejeros (Leyendas y Coetáneos) y los Grok Bots se pongan al día cuando otro deja de funcionar. Ver docs/calendario-repositorio.md.
 *
 * GET  ?dias=N (por defecto 7, máx. 60) | ?dia=AAAA-MM-DD | ?mes=AAAA-MM  [&abiertos=1] [&autor=…] [&tipo=…]
 *      → { ok, desde, hasta, entradas:[…más reciente primero], abiertos:[…], total }
 *      Con la sesión de admira.live o con el token del Consejo (X-Council-Token / Authorization: Bearer).
 * POST (solo con el token del Consejo)
 *      cuerpo = una entrada | { entradas:[…] } (hasta 60) | { accion:"paso-hecho", id, fecha, por, nota } | { accion:"reabrir-paso", id, fecha }
 *      Misma id = se sustituye (idempotente). Devuelve { ok, guardadas:[{ id, fecha, nueva }] }.
 * Sin cifras de consumo, correos, direcciones de red ni claves: se quitan al guardar.
 */
import { json, sesion } from "../../../_lanzadera.js";
import { autorizado } from "../../consumos/lecturas.js";
import { verificaTokenFlota } from "../../../../win95-misiones-directas-auth.mjs";
import { kvCal, leerJson } from "../calendario.js";
import { fechaValida, mesValido, hoyMadrid, sumarDias } from "../../../../win95-calendario-lib.mjs";
import {
  KEY_BIT_INDICE, keyBitacora, normalizarEntrada, fusionarDia, cerrarPaso, indiceBitacoraCon, pasosAbiertos, ultimosDias, MAX_LOTE,
} from "../../../../win95-calendario-bitacora-lib.mjs";

export const leerBitacoraIndice = async (store) => { const a = await leerJson(store, KEY_BIT_INDICE, []); return Array.isArray(a) ? a.filter((d) => fechaValida(d)).sort() : []; };
export const leerBitacoraDia = async (store, fecha) => { const a = await leerJson(store, keyBitacora(fecha), []); return Array.isArray(a) ? a : []; };

/** Entradas de las fechas pedidas (solo se leen las que están en el índice), más reciente primero. */
export async function leerBitacoraDias(store, fechas) {
  const idx = new Set(await leerBitacoraIndice(store));
  const con = fechas.filter((f) => idx.has(f));
  const listas = await Promise.all(con.map((f) => leerBitacoraDia(store, f)));
  return listas.flat().sort((a, b) => b.ts - a.ts);
}

async function permiso(request, env, f, escritura) {
  const a = autorizado(request, env);
  if (a === true) return { ok: true, tipo: "maquina" };
  // Token de flota (Carlos, 16-dic-2026: «para que puedas escribir siempre en el calendario»): los AdmiraNeXT solo tienen
  // %LOCALAPPDATA%\AdmiraNeXT\fleet.token, el mismo que ya acepta /api/win95/misiones/directa; sin él, deploy.sh no podía
  // anotar la publicación (401). Misma comprobación que allí: FLEET_TOKEN de Pages o fleet.yokup.com.
  if (await verificaTokenFlota(request, env, f)) return { ok: true, tipo: "maquina" };
  if (escritura) {
    if (a === null) return { ok: false, res: json({ ok: false, error: "escrituras cerradas: falta el token del Consejo en el servidor" }, 503) };
    return { ok: false, res: json({ ok: false, error: "no autorizado: manda el token del Consejo en X-Council-Token" }, 401) };
  }
  const s = await sesion(request, env, f, { escritura: false });
  if (s.ok) return { ok: true, tipo: "sesion" };
  return { ok: false, res: json({ ok: false, error: s.error === "sesion" ? "inicia sesión en admira.live o usa el token del Consejo" : s.error }, s.status || 401) };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const f = context.fetchImpl || fetch;
  const p = await permiso(request, env, f, false); if (!p.ok) return p.res;
  const store = kvCal(env); if (!store) return json({ ok: false, error: "sin almacén" }, 503);
  const u = new URL(request.url);
  const ahora = context.ahora || Date.now();
  let fechas, desde, hasta;
  if (u.searchParams.get("dia")) {
    const d = fechaValida(u.searchParams.get("dia")); if (!d) return json({ ok: false, error: "fecha no válida" }, 400);
    fechas = [d]; desde = hasta = d;
  } else if (u.searchParams.get("mes")) {
    const m = mesValido(u.searchParams.get("mes")); if (!m) return json({ ok: false, error: "mes no válido" }, 400);
    const idx = await leerBitacoraIndice(store);
    fechas = idx.filter((d) => d.startsWith(m + "-")); desde = m + "-01"; hasta = m + "-31";
  } else {
    const n = Math.max(1, Math.min(60, parseInt(u.searchParams.get("dias") || "7", 10) || 7));
    fechas = ultimosDias(ahora, n); hasta = fechas[0]; desde = fechas[fechas.length - 1];
  }
  let entradas = await leerBitacoraDias(store, fechas);
  const autor = (u.searchParams.get("autor") || "").trim().toLowerCase(), tipo = (u.searchParams.get("tipo") || "").trim().toLowerCase();
  if (autor) entradas = entradas.filter((e) => String(e.autor).toLowerCase().includes(autor));
  if (tipo) entradas = entradas.filter((e) => e.tipo === tipo);
  // Pasos abiertos: de los últimos 30 días (o de lo pedido, si es más amplio), no solo de la ventana.
  const ventanaAbiertos = u.searchParams.get("dia") || u.searchParams.get("mes") ? entradas : await leerBitacoraDias(store, ultimosDias(ahora, 30));
  const abiertos = pasosAbiertos(ventanaAbiertos);
  if (u.searchParams.get("abiertos")) entradas = abiertos;
  return json({ ok: true, desde, hasta, total: entradas.length, entradas, abiertos });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const p = await permiso(request, env, context.fetchImpl || fetch, true); if (!p.ok) return p.res;
  const store = kvCal(env); if (!store) return json({ ok: false, error: "sin almacén" }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, error: "JSON inválido" }, 400); }
  const ahora = context.ahora || Date.now();
  const accion = body && typeof body === "object" ? String(body.accion || "") : "";
  if (accion === "paso-hecho" || accion === "reabrir-paso") {
    const id = String(body.id || "").trim();
    let fecha = fechaValida(body.fecha);
    if (!id) return json({ ok: false, error: "falta el id" }, 400);
    const fechas = fecha ? [fecha] : ultimosDias(ahora, 60);
    for (const d of fechas) {
      const lista = await leerBitacoraDia(store, d);
      const c = cerrarPaso(lista, id, { por: body.por, hecho: accion === "paso-hecho", ahora, nota: body.nota });
      if (c) { await store.put(keyBitacora(d), JSON.stringify(c.lista)); return json({ ok: true, fecha: d, entrada: c.entrada }); }
    }
    return json({ ok: false, error: "no existe esa entrada" }, 404);
  }
  const lote = Array.isArray(body && body.entradas) ? body.entradas : [body];
  if (!lote.length || lote.length > MAX_LOTE) return json({ ok: false, error: "entre 1 y " + MAX_LOTE + " entradas por llamada" }, 400);
  const normas = [];
  for (let i = 0; i < lote.length; i++) {
    const n = normalizarEntrada(lote[i], ahora);
    if (!n.ok) return json({ ok: false, error: "entrada " + (i + 1) + ": " + n.error }, 400);
    normas.push(n);
  }
  const porDia = new Map();
  for (const n of normas) { if (!porDia.has(n.entrada.fecha)) porDia.set(n.entrada.fecha, []); porDia.get(n.entrada.fecha).push(n); }
  const guardadas = [];
  let indice = await leerBitacoraIndice(store);
  for (const [fecha, ns] of porDia) {
    let lista = await leerBitacoraDia(store, fecha);
    for (const n of ns) { const r = fusionarDia(lista, n, ahora); lista = r.lista; guardadas.push({ id: n.entrada.id, fecha, nueva: r.nueva }); }
    await store.put(keyBitacora(fecha), JSON.stringify(lista));
    indice = indiceBitacoraCon(indice, fecha);
  }
  await store.put(KEY_BIT_INDICE, JSON.stringify(indice));
  return json({ ok: true, guardadas, dias: indice.length });
}
