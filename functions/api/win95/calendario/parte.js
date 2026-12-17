/**
 * /api/win95/calendario/parte — la rutina nocturna guarda aquí el parte del día (Carlos pt1586u).
 *
 * POST  cabecera X-Council-Token (o Authorization: Bearer) con el token del Consejo
 *       (CONSUMOS_LECTURAS_TOKEN / COUNCIL_MACHINE_TOKEN; en la caja, ~/.config/admira/consumos-lecturas.token).
 *       Cuerpo: el parte en JSON (ver docs/calendario-partes.md). Si ya había parte ese día se sustituye,
 *       pero se conserva la mejora que Carlos hubiera elegido.
 * GET   ?dia=AAAA-MM-DD con el mismo token: devuelve lo guardado (para comprobar).
 * Sin cifras de consumo ni de uso: se quitan al guardar.
 */
import { autorizado } from "../../consumos/lecturas.js";
import { json } from "../../../_lanzadera.js";
import { kvCal, leerJson, leerIndice } from "../calendario.js";
import { KEY_INDICE, keyParte, fechaValida, normalizarParte, fusionarGuardado, indiceCon } from "../../../../win95-calendario-lib.mjs";

function permiso(request, env) {
  const a = autorizado(request, env);
  if (a === null) return json({ ok: false, error: "escrituras cerradas: falta el token del Consejo en el servidor" }, 503);
  if (!a) return json({ ok: false, error: "no autorizado" }, 401);
  return null;
}

export async function onRequestGet({ request, env }) {
  const no = permiso(request, env); if (no) return no;
  const store = kvCal(env); if (!store) return json({ ok: false, error: "sin almacén" }, 503);
  const fecha = fechaValida(new URL(request.url).searchParams.get("dia"));
  if (!fecha) return json({ ok: true, dias: await leerIndice(store) });
  return json({ ok: true, fecha, parte: await leerJson(store, keyParte(fecha), null) });
}

export async function onRequestPost({ request, env, ahora }) {
  const no = permiso(request, env); if (no) return no;
  const store = kvCal(env); if (!store) return json({ ok: false, error: "sin almacén" }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: false, error: "JSON inválido" }, 400); }
  const fechaUrl = new URL(request.url).searchParams.get("dia");
  const n = normalizarParte(body, fechaUrl);
  if (!n.ok) return json({ ok: false, error: n.error }, 400);
  const t = ahora || Date.now();
  const previo = await leerJson(store, keyParte(n.parte.fecha), null);
  const guardado = fusionarGuardado(previo, n.parte, t);
  await store.put(keyParte(n.parte.fecha), JSON.stringify(guardado));
  const indice = indiceCon(await leerJson(store, KEY_INDICE, []), n.parte.fecha);
  await store.put(KEY_INDICE, JSON.stringify(indice));
  return json({
    ok: true, fecha: n.parte.fecha, nuevo: !previo, eleccionConservada: !!(previo && previo.eleccion),
    resumen: { kpis: guardado.kpis.length, agentes: guardado.agentes.length, webs: guardado.webs.length, maquinas: guardado.maquinas.length, mejoras: ["a", "b", "c"].filter((l) => guardado.mejoras[l]).length },
    dias: indice.length,
  });
}
