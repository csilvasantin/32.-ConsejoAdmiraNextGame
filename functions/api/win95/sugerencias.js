/**
 * /api/win95/sugerencias?para=<destino> — 3 misiones sugeridas para el DeepAgent elegido en «Para» del
 * «Nuevo mensaje - Misión para un DeepAgent» de la Bandeja de admira.live/windows95 (Carlos t1213u, 29-11-2026).
 * Detrás del login (cookie de la puerta o sesión de Google). No crea encargos ni toca equipos.
 * Contador de 1 hora (Carlos t1220u): devuelve la TANDA vigente del DeepAgent (sugerencias ordenadas por valor,
 * congeladas mientras dura la hora) con su cuenta atrás. Si nadie elige, el cron lanza sola la 1
 * (ver functions/_win95-contador.js). Proyecto = sección del día (t1219u), configurable en /api/win95/contador.
 */
import { json, sesion } from "../../_lanzadera.js";
import { destinoArq, contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { kvTandas, tandaActual, generarSugerencias, leerConfig, resumenTanda } from "../../_win95-contador.js";

export async function onRequestGet({ request, env, fetchImpl, ahora }) {
  const f = fetchImpl || fetch;
  const t0 = ahora || Date.now();
  const s = await sesion(request, env, f);
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  const para = new URL(request.url).searchParams.get("para") || "";
  const destino = destinoArq(para);
  if (!destino) return json({ ok: false, error: "destinatario no válido" }, 400);
  let cuerpo;
  let actual = null;
  if (kvTandas(env)) actual = await tandaActual({ env, f, destino, ahora: t0 }).catch(() => null);
  if (actual) {
    const { tanda, doc, config } = actual;
    if (tanda && (tanda.estado === "abierta" || tanda.estado === "lanzando")) {
      cuerpo = {
        ok: true, para: tanda.para, agente: tanda.agente, equipo: tanda.equipo, proyecto: tanda.proyecto, proyectoId: tanda.proyectoId,
        fuente: tanda.fuente, fuenteEs: tanda.fuenteEs, mision: tanda.mision || "", orden: "valor", sugerencias: tanda.sugerencias,
        tanda: resumenTanda(tanda, doc, t0, { pausa: config.pausa }), aviso: doc.aviso || "", generado: t0,
      };
    } else {
      // En pausa (o sin tanda): sugerencias en vivo, sin cuenta atrás.
      const r = await generarSugerencias({ env, f, destino, config, ahora: t0 });
      cuerpo = { ...r, tanda: config.pausa ? { pausa: true } : null, generado: t0 };
    }
  } else {
    const r = await generarSugerencias({ env, f, destino, config: await leerConfig(env), ahora: t0 });
    cuerpo = { ...r, tanda: null, aviso: [r.aviso, "Contador no disponible: no hay cuenta atrás."].filter(Boolean).join(" "), generado: t0 };
  }
  if (contieneSecretoArq(JSON.stringify(cuerpo))) return json({ ok: false, error: "respuesta retenida por precaución (posible secreto)" }, 200);
  return json(cuerpo);
}
