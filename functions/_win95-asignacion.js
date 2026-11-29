/**
 * Lectura y escritura en KV de la asignación de ordenador y agente (Carlos t1228u / t1229u).
 * Funciones con efecto: el lib (win95-asignacion-lib.mjs) es puro.
 */
import { KEY_ASIGNACION, configVacia, normalizarConfig } from "../win95-asignacion-lib.mjs";

export const kvAsignacion = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;

export async function leerAsignacion(env) {
  const store = kvAsignacion(env);
  if (!store) return configVacia();
  let raw;
  try { raw = await store.get(KEY_ASIGNACION); } catch (e) { return configVacia(); }
  if (!raw) return configVacia();
  try { return normalizarConfig(typeof raw === "string" ? JSON.parse(raw) : raw); } catch (e) { return configVacia(); }
}

export async function guardarAsignacion(env, cfg) {
  const store = kvAsignacion(env);
  const norm = normalizarConfig(cfg);
  if (store) await store.put(KEY_ASIGNACION, JSON.stringify(norm));
  return norm;
}
