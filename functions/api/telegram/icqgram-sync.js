import { secretoIgual, salir, sincronizarTelegram, configurado } from "../../../telegram-icqgram-lib.mjs";
import { actualizarFotosGrupos } from "../../../telegram-icqgram-fotos-grupos.mjs";
import { kv } from "../../../chat-hilo-http.mjs";

export async function onRequest({ request, env, fetchImpl }) {
  if (request.method !== "POST") return salir({ ok: false, error: "method" }, 405);
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!(await secretoIgual(token, String((env && env.ICQGRAM_TELEGRAM_CRON_SECRET) || "")))) return salir({ ok: false, error: "no autorizado" }, 401);
  try {
    if (configurado(env)) {
      try { await actualizarFotosGrupos(env, fetchImpl || ((...a) => fetch(...a)), kv(env)); }
      catch { /* no impide sincronizar las respuestas */ }
    }
    return salir(await sincronizarTelegram(env, fetchImpl));
  } catch {
    return salir({ ok: false, error: "error temporal" }, 500);
  }
}
