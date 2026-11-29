/**
 * admira-win95-contador — cron de cada minuto (Carlos t1220u, 29-11-2026): si una tanda de sugerencias de un
 * DeepAgent lleva 1 hora sin elección, admira.live lanza sola la sugerencia 1 (la de más valor). Este Worker solo
 * da el «tic»: toda la lógica, el almacén y la llave del buzón de encargos viven en el proyecto Pages admira-live.
 * Llave: secreto WIN95_TICK_SECRET (nunca en el repo). Sin llave no llama.
 */
export async function darTic(env, fetchImpl = fetch) {
  const llave = String((env && env.WIN95_TICK_SECRET) || "");
  if (llave.length < 32) return { ok: false, error: "sin llave" };
  const url = String((env && env.TICK_URL) || "https://www.admira.live/api/win95/contador/tick");
  if (!/^https:\/\/(www\.admira\.live|[a-z0-9-]+\.admira-live\.pages\.dev)\/api\/win95\/contador\/tick$/.test(url)) return { ok: false, error: "url no permitida" };
  try {
    const r = await fetchImpl(url, { method: "POST", headers: { authorization: "Bearer " + llave, "user-agent": "admira-win95-contador", accept: "application/json" }, signal: AbortSignal.timeout(25000) });
    const d = await r.json().catch(() => null);
    return { ok: r.ok && !!(d && d.ok), status: r.status, resumen: d && Array.isArray(d.agentes) ? d.agentes.map((a) => `${a.agente}:${a.accion || a.estado || "?"}`).join(" ") : "" };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e).slice(0, 120) };
  }
}

export default {
  async scheduled(event, env, ctx) {
    const r = await darTic(env);
    console.log(JSON.stringify({ tic: new Date(event.scheduledTime || Date.now()).toISOString(), ...r }));
  },
  async fetch() {
    return new Response("Not found\n", { status: 404 });
  },
};
