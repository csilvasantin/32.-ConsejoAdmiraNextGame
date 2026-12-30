import { secretoIgual, salir, sincronizarTelegram } from "../../../telegram-icqgram-lib.mjs";

export async function onRequest({ request, env, fetchImpl }) {
  if (request.method !== "POST") return salir({ ok: false, error: "method" }, 405);
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!(await secretoIgual(token, String((env && env.ICQGRAM_TELEGRAM_CRON_SECRET) || "")))) return salir({ ok: false, error: "no autorizado" }, 401);
  try {
    return salir(await sincronizarTelegram(env, fetchImpl));
  } catch {
    return salir({ ok: false, error: "error temporal" }, 500);
  }
}
