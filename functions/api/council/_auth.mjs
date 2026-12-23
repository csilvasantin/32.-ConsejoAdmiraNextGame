import { tokenMaquinaOk } from '../../../consejo-ask-lib.mjs';
import { verificar, leerCookie, secretoValido } from '../../_puerta.js';
import { CABECERAS_SUPERPROTEGIDA, esAutorizadoSuperprotegido } from '../../_zona-superprotegida.js';

const ALLOW = new Set([
  'https://www.admira.live',
  'https://admira.live',
  'https://admira-live.pages.dev',
]);

export function corsHeaders(origin, methods = 'GET, POST, OPTIONS') {
  const h = {
    'content-type': 'application/json; charset=utf-8',
    ...CABECERAS_SUPERPROTEGIDA,
    'access-control-allow-methods': methods,
    'access-control-allow-headers': 'Content-Type, X-Mensajes-Token, X-Council-Token',
    vary: 'Origin',
  };
  let host = '';
  try { host = origin ? new URL(origin).host : ''; } catch { host = ''; }
  if (origin && (ALLOW.has(origin) || /\.admira-live\.pages\.dev$/.test(host))) {
    h['access-control-allow-origin'] = origin;
    h['access-control-allow-credentials'] = 'true';
  }
  return h;
}

export const json = (obj, status, origin, methods) =>
  new Response(JSON.stringify(obj), { status, headers: corsHeaders(origin, methods) });

export function options(request, methods) {
  return new Response(null, { status: 204, headers: corsHeaders(request.headers.get('Origin') || '', methods) });
}

/**
 * Autenticación estándar de endpoints de /api/council/*:
 * Exige SIEMPRE token de máquina válido O cookie firmada __Host-admira_puerta.
 * Nunca autoriza por cabecera Origin, Referer, query string ni modo demo.
 */
export async function autorizado(request, env) {
  if (tokenMaquinaOk(request, env)) return { ok: true, via: 'maquina' };
  const secreto = env && env.PUERTA_FIRMA;
  if (secretoValido(secreto)) {
    const d = await verificar(secreto, leerCookie(request));
    if (d) return { ok: true, via: d.t, sujeto: d.s };
  }
  return { ok: false, status: 401, error: 'privado: entra en admira.live o usa el token de máquina' };
}

/**
 * Autenticación estricta de Zona Superprotegida (fichas de consejeros y contexto personal de Carlos Silva):
 * Solo permite token de máquina válido, sesión humana autorizada (persona) o agente validado (agente).
 * Rechaza explícitamente sesiones de kiosco, dispositivo o invitado con 403 Forbidden, y sin sesión con 401.
 */
export async function autorizadoSuperprotegido(request, env) {
  if (tokenMaquinaOk(request, env)) return { ok: true, via: 'maquina' };
  const secreto = env && env.PUERTA_FIRMA;
  if (secretoValido(secreto)) {
    const d = await verificar(secreto, leerCookie(request), undefined, { dispositivo: true, invitado: true });
    if (d) {
      if (esAutorizadoSuperprotegido(d)) return { ok: true, via: d.t, sujeto: d.s };
      return {
        ok: false,
        status: 403,
        error: 'zona superprotegida: acceso denegado para este tipo de sesión',
      };
    }
  }
  return {
    ok: false,
    status: 401,
    error: 'zona superprotegida: acceso restringido solo a personal autorizado',
  };
}
