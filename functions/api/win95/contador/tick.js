/**
 * /api/win95/contador/tick — lo llama el cron del Worker admira-win95-contador cada minuto (Carlos t1220u).
 * Lanza la sugerencia 1 de las tandas que llevan 1 hora sin elección y abre las siguientes.
 * Solo con la llave del cron (WIN95_TICK_SECRET, secreto del proyecto; nunca en el repo). Sin llave: 401.
 * Como todo /api/*, la puerta no lo filtra: esta función exige la llave antes de hacer nada.
 */
import { json } from "../../../_lanzadera.js";
import { tick } from "../../../_win95-contador.js";
import { llaveTickValida } from "../../../_puerta-tick.js";

export async function onRequestPost({ request, env, fetchImpl, ahora }) {
  if (!(await llaveTickValida(request, env))) return json({ ok: false, error: "llave" }, 401);
  const r = await tick({ env, f: fetchImpl || fetch, ahora: ahora || Date.now() });
  return json(r, r.ok ? 200 : 503);
}
export function onRequestGet() { return json({ ok: false, error: "method" }, 405); }
