/** Llave del cron del contador de Win95 (Carlos t1220u). Comparación en tiempo constante de los sha-256. */
import { igualConstante } from "../win95-contador-lib.mjs";
export const RUTA_TICK = "/api/win95/contador/tick";
const enc = new TextEncoder();
async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", enc.encode(String(s)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export async function llaveTickValida(request, env) {
  const esperado = String((env && env.WIN95_TICK_SECRET) || "");
  if (esperado.length < 32) return false; // sin llave configurada, cerrado
  const h = String(request.headers.get("Authorization") || "");
  const m = h.match(/^Bearer\s+(\S{32,256})$/);
  if (!m) return false;
  return igualConstante(await sha(m[1]), await sha(esperado));
}
