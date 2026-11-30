/**
 * Un encargo de conversación (sin project_id, o un chat) se cierra como hecho
 * sin PR ni sello. Solo el trabajo de un proyecto o repo exige publicación.
 * Copia ligera de la regla de publicar-guardia-lib.mjs, para el bundle del MCP.
 */

export function esConversacion(fila = {}, via = '') {
  const pid = String((fila && (fila.project_id || fila.proyecto_id)) || '').trim();
  const mis = fila && fila.materialize_mission;
  const mision = mis === true || mis === 'true' || mis === 1;
  if (pid || mision) return false;
  const t = String((fila && (fila.text || fila.texto)) || '');
  const v = String(via || (fila && (fila.via || fila.fuente)) || '').toLowerCase();
  if (/\[chat-coetaneos\]/i.test(t)) return true;
  if (/(?:^|[_\s-])(?:telegram_responder|consejero_responder|encargo_responder)(?:$|[_\s-])/.test(v) || v === 'chat' || v.startsWith('chat/') || v.startsWith('chat-')) return true;
  if (mis === false || mis === 'false' || mis === 0) return true;
  return !pid;
}

/** true si, al cerrar como done y sin evidencia de código, hay que mandar publica=false. */
export function cierraSinPublicar(fila, { publica, commit, url, pr_url, sello, via } = {}) {
  if (publica === false || publica === 'false' || publica === 0) return true;
  if (publica === true || publica === 'true' || publica === 1) return false;
  if (String(commit || '').trim() || String(pr_url || '').trim() || String(sello || '').trim() || /github\.com\/[^/]+\/[^/]+\/pull\/\d+/i.test(String(url || ''))) return false;
  return esConversacion(fila, via);
}
