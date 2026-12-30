/**
 * consejeros-estilo-cron — Cron diario en Cloudflare Workers (06:00 UTC = 07:00 CET / 08:00 CEST).
 *
 * Dispara el entrenamiento automático de las guías de estilo vivas de los 14 consejeros
 * en www.admira.live/api/consejeros/entrenar-estilo usando el secreto ESTILO_CRON_SECRET
 * (compartido con el proyecto Pages admira-live; nunca en el repositorio).
 */
export async function ejecutarEntrenoDiario(env, fetchImpl = fetch) {
  const llave = String((env && env.ESTILO_CRON_SECRET) || "");
  if (llave.length < 24) return { ok: false, error: "sin llave" };
  const url = String((env && env.TRAIN_URL) || "https://www.admira.live/api/consejeros/entrenar-estilo");
  if (!/^https:\/\/(www\.admira\.live|[a-z0-9-]+\.admira-live\.pages\.dev)\/api\/consejeros\/entrenar-estilo$/.test(url)) {
    return { ok: false, error: "url no permitida" };
  }
  try {
    const r = await fetchImpl(url, {
      method: "POST",
      headers: {
        authorization: "Bearer " + llave,
        "content-type": "application/json",
        "user-agent": "consejeros-estilo-cron",
        accept: "application/json",
      },
      body: JSON.stringify({ todos: true, dias: 2, forzar: false, fuente: "cron_diario" }),
      signal: AbortSignal.timeout(55000),
    });
    const d = await r.json().catch(() => null);
    return {
      ok: r.ok && !!(d && d.ok),
      status: r.status,
      procesados: d ? d.procesados : 0,
      actualizados: d ? d.actualizados : 0,
    };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e).slice(0, 120) };
  }
}

export default {
  async scheduled(event, env, ctx) {
    const r = await ejecutarEntrenoDiario(env);
    console.log(JSON.stringify({ cron: new Date(event.scheduledTime || Date.now()).toISOString(), ...r }));
  },
  async fetch() {
    return new Response("Not found\n", { status: 404 });
  },
};
