/**
 * /api/win95/calendario — Calendario de Win95 (Carlos pt1586u, 13-dic-2026).
 *
 * GET  ?mes=AAAA-MM      → días de ese mes con parte guardado (y la mejora elegida, si la hay).
 * GET  ?dia=AAAA-MM-DD   → el parte de ese día, con la elección de Carlos.
 *      Detrás del login de admira.live (cookie de la puerta o sesión de Google); también vale el token del Consejo.
 * POST { accion: "elegir", fecha, letra } | { accion: "deshacer", fecha }
 *      Solo con sesión de persona (no kiosco ni llave de solo lectura) y desde el mismo origen.
 *      Marca la mejora en el parte y en el panel «Día a día» (/api/consejo/objetivos-abc, campo elegida del
 *      proyecto dia-a-dia). NO lanza agentes ni crea encargos.
 *
 * La rutina nocturna guarda cada parte con POST /api/win95/calendario/parte (ver docs/calendario-partes.md).
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { estatico, encargosMemo } from "../../_estatico.js";
import { actividadDelMes } from "../../../win95-calendario-diario-lib.mjs";
import { KEY_BIT_INDICE, keyBitacora } from "../../../win95-calendario-bitacora-lib.mjs";
import { autorizado } from "../consumos/lecturas.js";
import { kv as kvAbc, leerDocumento } from "../consejo/objetivos-abc.js";
import { KEY_OBJETIVOS_ABC } from "../../../consejo-objetivos-abc-lib.mjs";
import {
  KEY_INDICE, keyParte, fechaValida, mesValido, hoyMadrid, indiceNormalizado, resumenDia,
  aplicarEleccion, deshacerEleccion, marcarEnPanel,
} from "../../../win95-calendario-lib.mjs";

export const kvCal = (env) => kvAbc(env);

export async function leerJson(store, key, def = null) {
  if (!store) return def;
  try { const raw = await store.get(key); return raw ? JSON.parse(raw) : def; } catch (e) { return def; }
}
export async function leerIndice(store) { return indiceNormalizado(await leerJson(store, KEY_INDICE, [])); }
export async function leerParte(store, fecha) { return leerJson(store, keyParte(fecha), null); }

async function quien(request, env, f, escritura) {
  const s = await sesion(request, env, f, { escritura });
  if (s.ok) return s;
  if (!escritura && autorizado(request, env) === true) return { ok: true, tipo: "maquina" };
  return s;
}

/** ¿El panel «Día a día» muestra las mejoras de este parte? Solo el último parte guardado le corresponde. */
async function esUltimo(store, fecha) {
  const idx = await leerIndice(store);
  return !idx.length || idx[idx.length - 1] === fecha;
}

export async function onRequestGet(context) {
  const { request, env, fetchImpl, ahora } = context;
  const f = fetchImpl || fetch;
  const s = await quien(request, env, f, false);
  if (!s.ok) return json({ ok: false, error: s.error === "sesion" ? "inicia sesión en admira.live" : s.error }, s.status || 401);
  const store = kvCal(env);
  if (!store) return json({ ok: false, error: "sin almacén" }, 503);
  const u = new URL(request.url);
  const indice = await leerIndice(store);
  const dia = u.searchParams.get("dia");
  if (dia) {
    const fecha = fechaValida(dia);
    if (!fecha) return json({ ok: false, error: "fecha no válida" }, 400);
    const parte = await leerParte(store, fecha);
    let panel = null;
    if (parte) {
      const doc = await leerDocumento(kvAbc(env));
      const p = (doc.proyectos || []).find((x) => x.id === "dia-a-dia");
      panel = { ultimo: !indice.length || indice[indice.length - 1] === fecha, elegida: (p && p.elegida) || null };
    }
    return json({ ok: true, fecha, parte: parte || null, panel, ultimo: indice[indice.length - 1] || null });
  }
  const mes = mesValido(u.searchParams.get("mes")) || hoyMadrid(ahora || Date.now()).slice(0, 7);
  const delMes = indice.filter((d) => d.startsWith(mes + "-"));
  const partes = await Promise.all(delMes.map((d) => leerParte(store, d)));
  const dias = partes.map(resumenDia).filter(Boolean);
  // Días con actividad registrada (versiones y cambios con hora): el Calendario los marca aunque no haya parte (pt1592u).
  const [rel, cam, enc] = await Promise.all([estatico(context, "/releases.json"), estatico(context, "/calendario-cambios.json"), encargosMemo(fetchImpl || fetch, ahora || Date.now(), { probar: !!fetchImpl, esperaMs: 3500 })]);
  // La bitácora (lo que anotan agentes y consejeros) también marca días: se leen solo los días del mes que figuran en su índice.
  const idxBit = await leerJson(store, KEY_BIT_INDICE, []);
  const diasBit = (Array.isArray(idxBit) ? idxBit : []).filter((d) => typeof d === "string" && d.startsWith(mes + "-"));
  const bit = (await Promise.all(diasBit.map((d) => leerJson(store, keyBitacora(d), [])))).flatMap((a) => (Array.isArray(a) ? a : []));
  const actividad = actividadDelMes(Array.isArray(rel) ? rel : (rel && Array.isArray(rel.releases) ? rel.releases : []), cam, mes, enc && enc.items, bit);
  return json({ ok: true, mes, dias, actividad, ultimo: indice[indice.length - 1] || null, total: indice.length });
}

export async function onRequestPost({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen no permitido" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error === "sesion" ? "inicia sesión en admira.live" : s.error }, s.status || 401);
  const store = kvCal(env);
  if (!store) return json({ ok: false, error: "sin almacén" }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, error: "JSON inválido" }, 400); }
  const fecha = fechaValida(body && body.fecha);
  if (!fecha) return json({ ok: false, error: "fecha no válida" }, 400);
  const parte = await leerParte(store, fecha);
  if (!parte) return json({ ok: false, error: "no hay parte guardado ese día" }, 404);
  const accion = String((body && body.accion) || "");
  const t = ahora || Date.now();
  let r;
  if (accion === "elegir") r = aplicarEleccion(parte, body.letra, { por: "Carlos", ahora: t });
  else if (accion === "deshacer") r = deshacerEleccion(parte);
  else return json({ ok: false, error: "acción no válida (elegir o deshacer)" }, 400);
  if (!r.ok) return json({ ok: false, error: r.error }, 400);
  await store.put(keyParte(fecha), JSON.stringify(r.parte));
  // Reflejo en el panel «Día a día»: solo si este parte es el último (sus a/b/c son las del panel).
  let reflejado = false;
  const storeAbc = kvAbc(env);
  if (storeAbc && await esUltimo(store, fecha)) {
    const doc = await leerDocumento(storeAbc);
    const m = marcarEnPanel(doc, r.parte.eleccion, fecha);
    if (m.reflejado) { await storeAbc.put(KEY_OBJETIVOS_ABC, JSON.stringify({ ...m.doc, fuente: "kv" })); reflejado = true; }
  }
  return json({ ok: true, fecha, eleccion: r.parte.eleccion || null, anterior: r.anterior, panel: { reflejado }, lanzado: false });
}
