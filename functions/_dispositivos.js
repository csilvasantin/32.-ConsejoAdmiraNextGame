/*
 * Credencial de DISPOSITIVO de cada AdmiraNeXT (Carlos t1306u, 4-dic-2026): el hackeo arranca solo, sin que nadie
 * entre con su cuenta en cada máquina, y SIN abrir nada al público.
 *
 *   · Cada PC (01–05) genera EN LOCAL una llave larga y aleatoria (C:\ProgramData\AdmiraNeXT\dispositivo.key, solo
 *     SYSTEM, Administradores y el usuario de la sesión). La llave NUNCA viaja a la nube: aquí solo vive su SHA-256,
 *     en KV (win95:dispositivos → { "03": { h, gen, alta } }).
 *   · El arranque (admiranext-modo.ps1) la manda UNA vez por POST (cuerpo, no URL) a /puerta/dispositivo; el servidor
 *     la compara y firma una cookie HttpOnly de tipo «dispositivo» (sujeto «pc-NN.gen»).
 *   · Esa cookie NO vale como una sesión: verificar() la rechaza salvo que el llamador la pida a propósito, y la puerta
 *     solo la deja leer lo que necesita Win95 para el hackeo (ver dispositivoPuede en _puerta.js) y el endpoint
 *     /api/win95/hackeo (leer estado y dar latido de SU equipo; nada más).
 *   · Revocable por equipo: quitar su entrada de KV, o subir su «gen», la invalida en ≤ 20 s.
 * Sin llaves, IPs ni MACs en el código ni en las respuestas.
 */
export const KEY_DISPOSITIVOS = 'win95:dispositivos';
export const PCS_DISPOSITIVO = Object.freeze(['01', '02', '03', '04', '05']);
const CACHE_MS = 20000;
let cache = { t: 0, v: null };

const kv = (env) => (env && (env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV)) || null;

export function normalizarRegistro(raw) {
  const out = {};
  let o = raw;
  if (typeof o === 'string') { try { o = JSON.parse(o); } catch (_) { o = null; } }
  if (!o || typeof o !== 'object') return out;
  for (const pc of PCS_DISPOSITIVO) {
    const r = o[pc];
    if (r && typeof r === 'object' && /^[0-9a-f]{64}$/.test(String(r.h || '')) && Number.isInteger(r.gen) && r.gen >= 1 && r.gen < 1000000) out[pc] = { h: String(r.h), gen: r.gen, alta: Number(r.alta) > 0 ? Number(r.alta) : 0 };
  }
  return out;
}

export async function leerDispositivos(env, ahoraMs = Date.now()) {
  if (cache.v && ahoraMs - cache.t < CACHE_MS) return cache.v;
  const store = kv(env);
  let v = {};
  if (store) { try { v = normalizarRegistro(await store.get(KEY_DISPOSITIVOS)); } catch (_) { v = cache.v || {}; } }
  cache = { t: ahoraMs, v };
  return v;
}
export function _olvidarDispositivos() { cache = { t: 0, v: null }; }

export const sujetoDe = (pc, gen) => `pc-${pc}.${gen}`;
export function parseSujeto(s) {
  const m = /^pc-(0[1-5])\.(\d{1,6})$/.exec(String(s || ''));
  return m ? { pc: m[1], gen: Number(m[2]) } : null;
}

/** ¿Sigue vigente esa cookie de dispositivo? (existe su equipo y su «gen» es el actual) */
export async function vigente(env, d, ahoraMs = Date.now()) {
  if (!d || d.t !== 'dispositivo') return false;
  const p = parseSujeto(d.s);
  if (!p) return false;
  const reg = (await leerDispositivos(env, ahoraMs))[p.pc];
  return !!reg && reg.gen === p.gen;
}
