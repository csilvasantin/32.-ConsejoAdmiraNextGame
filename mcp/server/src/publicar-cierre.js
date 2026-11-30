/**
 * Un encargo de conversación (chat-coetaneos, o conversación declarada sin código)
 * se cierra como hecho sin PR ni sello. Un encargo de código —aunque nazca sin
 * project_id, p. ej. [win95-arquitecto]— sigue exigiendo publicación.
 * Copia ligera de la regla de publicar-guardia-lib.mjs, para el bundle del MCP.
 */

const CODIGO_RE = /\b(pr\s*#?\d+|pull request|github\.com\/|deploy(?:\.sh)?|publicar|despleg|commit\b|mergead|win95|admira\.live|version\.json|releases\.json|sello\b)\b/i;

export function esConversacion(fila = {}, via = '') {
  const pid = String((fila && (fila.project_id || fila.proyecto_id)) || '').trim();
  const mis = fila && fila.materialize_mission;
  const mision = mis === true || mis === 'true' || mis === 1;
  if (pid || mision) return false;
  const t = String((fila && (fila.text || fila.texto)) || '');
  const nota = String((fila && (fila.note || fila.nota || fila.respuesta)) || '');
  const v = String(via || (fila && (fila.via || fila.fuente)) || '').toLowerCase();
  if (/\[chat-coetaneos\]/i.test(t)) return true;
  if (/\[win95-arquitecto\]/i.test(t) || CODIGO_RE.test(`${t} ${nota}`)) return false;
  if (/(?:^|[_\s-])(?:telegram_responder|consejero_responder)(?:$|[_\s-])/.test(v) || v === 'chat' || v.startsWith('chat/') || v.startsWith('chat-')) return true;
  if (mis === false || mis === 'false' || mis === 0) return true;
  return false;
}

/** true si, al cerrar como done y sin evidencia de código, hay que mandar publica=false. */
export function cierraSinPublicar(fila, { publica, commit, url, pr_url, sello, via } = {}) {
  if (publica === false || publica === 'false' || publica === 0) return true;
  if (publica === true || publica === 'true' || publica === 1) return false;
  if (String(commit || '').trim() || String(pr_url || '').trim() || String(sello || '').trim() || /github\.com\/[^/]+\/[^/]+\/pull\/\d+/i.test(String(url || ''))) return false;
  return esConversacion(fila, via);
}
