/**
 * /api/win95/calendario/curso — «parte en curso» de cada consejero para el Diario por horas (Carlos t517u, 14-dic-2026).
 *
 * GET  → { ok, curso:{ filas:[{ consejero, nombre, estado:"en curso"|"sin señal", tema, maquina, interfaz, inicio, inicioHora, fuente }] } }
 *        Con la sesión de admira.live o con el token del Consejo.
 * POST (solo con el token del Consejo; nunca se imprime)
 *      { accion:"empezar", consejero, tema, maquina, interfaz, inicio (ISO, epoch o HH:MM de hoy), proyecto?, encargo?, minutos? }
 *      { accion:"renovar", consejero, minutos? }   · { accion:"terminar", consejero, resultado? }
 *      Al empezar se anota en la bitácora con estado «en curso»; al terminar, la misma entrada pasa a «hecho».
 * El consejero se guarda con nombre canónico (Huang → Jensen, Trinity → Mira, Ive → Jony).
 */
import { json, sesion } from "../../../_lanzadera.js";
import { autorizado } from "../../consumos/lecturas.js";
import { kvCal, leerJson } from "../calendario.js";
import { hoyMadrid } from "../../../../win95-calendario-lib.mjs";
import { fechaDeTs } from "../../../../win95-calendario-diario-lib.mjs";
import {
  KEY_BIT_INDICE, keyBitacora, normalizarEntrada, fusionarDia, indiceBitacoraCon,
} from "../../../../win95-calendario-bitacora-lib.mjs";
import { leerBitacoraDia, leerBitacoraIndice } from "./bitacora.js";
import { KEY_CURSO, normalizarCurso, aplicarCurso, bitacoraDeCurso, cursoDeConsejeros, idBitacoraCurso } from "../../../../win95-calendario-curso-lib.mjs";

export async function leerCurso(store) { const a = await leerJson(store, KEY_CURSO, {}); return a && typeof a === "object" && !Array.isArray(a) ? a : {}; }

export async function leerLatido(f) {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
    const r = await f("https://mcp.admira.live/consejeros/latido", { signal: ctl.signal, headers: { accept: "application/json" } });
    clearTimeout(t);
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
}

async function permiso(request, env, f, escritura) {
  const a = autorizado(request, env);
  if (a === true) return { ok: true };
  if (escritura) {
    if (a === null) return { ok: false, res: json({ ok: false, error: "escrituras cerradas: falta el token del Consejo en el servidor" }, 503) };
    return { ok: false, res: json({ ok: false, error: "no autorizado: manda el token del Consejo en X-Council-Token" }, 401) };
  }
  const s = await sesion(request, env, f, { escritura: false });
  if (s.ok) return { ok: true };
  return { ok: false, res: json({ ok: false, error: s.error === "sesion" ? "inicia sesión en admira.live o usa el token del Consejo" : s.error }, s.status || 401) };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const p = await permiso(request, env, context.fetchImpl || fetch, false); if (!p.ok) return p.res;
  const store = kvCal(env); if (!store) return json({ ok: false, error: "sin almacén" }, 503);
  const ahora = context.ahora || Date.now();
  const [partes, latido, bit] = await Promise.all([leerCurso(store), leerLatido(context.fetchImpl || fetch), leerBitacoraDia(store, hoyMadrid(ahora))]);
  return json({ ok: true, generado: ahora, latidoOk: !!latido, curso: cursoDeConsejeros({ partes, latido, bitacora: bit, fecha: hoyMadrid(ahora), ahora }) });
}

async function guardarBitacora(store, entrada, ahora) {
  const n = normalizarEntrada(entrada, ahora);
  if (!n.ok) return { ok: false, error: n.error };
  const fecha = n.entrada.fecha;
  const lista = await leerBitacoraDia(store, fecha);
  const r = fusionarDia(lista, n, ahora);
  await store.put(keyBitacora(fecha), JSON.stringify(r.lista));
  const indice = await leerBitacoraIndice(store);
  await store.put(KEY_BIT_INDICE, JSON.stringify(indiceBitacoraCon(indice, fecha)));
  return { ok: true, id: n.entrada.id, fecha };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const p = await permiso(request, env, context.fetchImpl || fetch, true); if (!p.ok) return p.res;
  const store = kvCal(env); if (!store) return json({ ok: false, error: "sin almacén" }, 503);
  let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: "JSON inválido" }, 400); }
  const ahora = context.ahora || Date.now();
  const n = normalizarCurso(body, ahora);
  if (!n.ok) return json({ ok: false, error: n.error }, 400);
  const partes = await leerCurso(store);
  const r = aplicarCurso(partes, n.parte, ahora);
  if (r.error) return json({ ok: false, error: r.error }, 409);
  let bitacora = null;
  const reg = r.registro;
  if (n.parte.accion === "terminar") {
    // La entrada «en curso» está en el día en que empezó la misión.
    const fechaIni = fechaDeTs(reg.inicio);
    const lista = await leerBitacoraDia(store, fechaIni);
    const prev = lista.find((x) => x && x.id === idBitacoraCurso(reg));
    bitacora = await guardarBitacora(store, { ...bitacoraDeCurso(reg, "hecho"), enlaces: prev && Array.isArray(prev.enlaces) ? prev.enlaces : [], ts: reg.inicio }, ahora);
  } else if (n.parte.accion === "empezar") {
    if (r.anterior && r.anterior.estado === "en curso" && r.nuevo) {
      // Empezó otra misión sin cerrar la anterior: la anterior queda como estaba en la bitácora, marcada «pendiente» de cierre.
      const fechaAnt = fechaDeTs(r.anterior.inicio);
      const lista = await leerBitacoraDia(store, fechaAnt);
      const prev = lista.find((x) => x && x.id === idBitacoraCurso(r.anterior));
      if (prev && prev.estado === "en curso") await guardarBitacora(store, { ...prev, estado: "pendiente", resumen: "Sustituida por otra misión sin declarar el final" }, ahora);
    }
    bitacora = await guardarBitacora(store, bitacoraDeCurso(reg, "en curso"), ahora);
  }
  await store.put(KEY_CURSO, JSON.stringify(r.almacen));
  return json({ ok: true, accion: n.parte.accion, registro: reg, bitacora });
}
