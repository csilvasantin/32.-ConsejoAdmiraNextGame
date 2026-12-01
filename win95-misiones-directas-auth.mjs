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

export function esMaquinaOFlota(request, env, esMaquina) {
  if (typeof esMaquina === "function" && esMaquina(request, env)) return true;
  return aceptaTokenFlota(request, env);
}
