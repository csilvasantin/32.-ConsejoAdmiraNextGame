/**
 * Auth de /api/win95/misiones/directa: sesión, token de Consejo, o token de flota
 * (FLEET_TOKEN en Pages; en los AdmiraNeXT, %LOCALAPPDATA%\AdmiraNeXT\fleet.token,
 * el mismo que usa encendido.ps1 contra fleet.yokup.com). Nada es público.
 */
export function iguales(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export function tokenPresentado(request) {
  const headers = request && request.headers;
  const get = headers && (typeof headers.get === "function" ? headers.get.bind(headers) : null);
  const auth = String((get && get("Authorization")) || "");
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return String((get && get("X-Council-Token")) || "").trim();
}

/** Token de flota (FLEET_TOKEN), por cabecera Bearer o X-Council-Token. */
export function aceptaTokenFlota(request, env) {
  const fleet = String((env && env.FLEET_TOKEN) || "").trim();
  const cand = tokenPresentado(request);
  return !!(fleet && cand && iguales(cand, fleet));
}

const FLEET_BEAT = "https://fleet.yokup.com/machines/beat";

/**
 * Si Pages no tiene el mismo FLEET_TOKEN que el fichero de la máquina,
 * comprobamos el token contra fleet.yokup.com (el mismo POST /machines/beat
 * del aviso de encendido). 401 = token inválido; 200 o 404 (máquina
 * de comprobación inexistente) = token de flota válido. Nunca se registra el token.
 */
export async function verificaTokenFlota(request, env, fetchImpl) {
  if (aceptaTokenFlota(request, env)) return true;
  const cand = tokenPresentado(request);
  if (!cand || cand.length < 16 || cand.length > 256) return false;
  const f = fetchImpl || fetch;
  try {
    const r = await f(FLEET_BEAT, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + cand,
        "content-type": "application/json",
        accept: "application/json",
        "user-agent": "admira.live-misiones-directa",
      },
      body: JSON.stringify({ id: "__authcheck" }),
      signal: AbortSignal.timeout(8000),
    });
    return r.status === 200 || r.status === 404;
  } catch (e) {
    return false;
  }
}

export async function esMaquinaOFlota(request, env, esMaquina, fetchImpl) {
  if (typeof esMaquina === "function" && esMaquina(request, env)) return true;
  return verificaTokenFlota(request, env, fetchImpl);
}
