/**
 * deepagents-evidencia-lib.mjs — qué hace cada DeepAgent y cuál es su última prueba (proof of play),
 * para la casilla de admira.live/deepagents. Lógica pura, sin red: la usan
 * /api/deepagents/evidencia y sus tests.
 *
 * Carlos, 5-dic-2026 12:11: toda misión que asignan el Arquitecto o los consejeros a un DeepAgent
 * queda registrada en admira.live y con proof of play (captura del resultado) en la casilla del DeepAgent.
 */
export const PERSONAS = ["Trinity", "Neo", "Oraculo", "Morfeo"];
export const MAX_PALABRAS = 8;
export const VENTANA_S = 24 * 3600;
export const EN_CURSO = new Set(["in_progress", "ack"]);
const IMAGEN_OK = /^https:\/\/api\.yokup\.com\/media\//;

/** 3-8 palabras de qué es el encargo: sin la línea [entrega], sin paréntesis, tras «:» si el arranque es solo contexto. */
export function tituloCorto(texto, max = MAX_PALABRAS) {
  const lineas = String(texto || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^\[entrega\]/i.test(l));
  let t = (lineas[0] || "").replace(/\([^)]*\)?/g, " ").replace(/\s+/g, " ").trim();
  const i = t.indexOf(":");
  if (i > 0 && i < 60) {
    const resto = t.slice(i + 1).trim();
    if (resto.split(" ").filter(Boolean).length >= 3) t = resto;
  }
  t = t.split(/[.;]\s/)[0].replace(/\s+([,;:.])/g, "$1").replace(/[\s,;:.]+$/, "");
  if (/192\.168\.|\b10\.\d+\.\d+\.\d+|100\.\d+\.\d+\.\d+|ssh-ed25519|ghp_|Bearer\s/i.test(t)) return "";
  const pal = t.split(" ").filter(Boolean);
  if (!pal.length) return "";
  return pal.length > max ? pal.slice(0, max).join(" ").replace(/[\s,;:.]+$/, "") + "…" : pal.join(" ");
}

/** Encargos del agente (bandeja pública) del más reciente al más antiguo. */
export function delAgente(items, persona) {
  const p = String(persona || "").toLowerCase();
  return (Array.isArray(items) ? items : [])
    .filter((it) => it && Number(it.id) > 0 && String(it.target_persona || "").toLowerCase() === p)
    .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
}

/** El encargo que se enseña como tarea: el en curso más reciente; si no, el más reciente de las últimas 24 h. */
export function elegirTarea(lista, ahoraS) {
  const ahora = Number(ahoraS) || Math.floor(Date.now() / 1000);
  const curso = lista.find((it) => EN_CURSO.has(String(it.status || "")));
  if (curso) return curso;
  const r = lista[0];
  return r && ahora - Number(r.ts || 0) <= VENTANA_S ? r : null;
}

const RANGO = { cierre: 2, proceso: 1 };
const ES_HIGHSCORE = /highscore/i;

/**
 * Última evidencia con imagen de una lista de encargos con detalle (item.evidencias). Las capturas de highscore
 * (inicio/cierre de cada encargo) no son la prueba del resultado y no cuentan; la prueba de cierre gana a la de
 * proceso y a igualdad manda la más reciente.
 */
export function ultimaEvidencia(detalles) {
  let mejor = null;
  for (const it of detalles || []) {
    for (const ev of (it && Array.isArray(it.evidencias) ? it.evidencias : [])) {
      if (!ev || !IMAGEN_OK.test(String(ev.image || ""))) continue;
      if (ES_HIGHSCORE.test(String(ev.titulo || "")) || ES_HIGHSCORE.test(String(ev.transcript || "").slice(0, 80))) continue;
      const ts = Number(ev.captured_at || 0), rango = RANGO[String(ev.momento || "")] || 0;
      if (!mejor || rango > mejor.rango || (rango === mejor.rango && ts > mejor.ts)) {
        mejor = {
          encargo: Number(it.id || ev.inbox_id) || null, etiqueta: it.etiqueta || "",
          image: String(ev.image), titulo: String(ev.titulo || "").slice(0, 160), momento: String(ev.momento || ""),
          ts, rango,
        };
      }
    }
  }
  if (mejor) delete mejor.rango;
  return mejor;
}

/** Ficha de un agente: { tarea: {...} | null, evidencia: {...} | null }. */
export function fichaDe(lista, detallePorId, ahoraS) {
  const t = elegirTarea(lista, ahoraS);
  const det = (it) => (it && detallePorId[Number(it.id)]) || it;
  const tarea = t ? {
    encargo: Number(t.id), etiqueta: t.etiqueta || "", estado: String(t.status || ""),
    titulo: tituloCorto((det(t) || {}).text || t.text), maquina: String(t.target_machine || ""), ts: Number(t.ts || 0),
  } : null;
  const recientes = lista.slice(0, 4).map(det);
  return { tarea, evidencia: ultimaEvidencia(recientes) };
}
