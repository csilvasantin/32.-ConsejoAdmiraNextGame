/**
 * Encargo #8107/#8135 (Carlos, 3-dic-2026): un DeepAgent que trabaja un encargo OFICIAL (consejero →
 * DeepAgent por agente_encargar, con número del bot-inbox) lo cierra en ese mismo número con
 * `anotar-peticion-directa.mjs --encargo-id N`, en vez de abrir una petición directa nueva que salía
 * duplicada como «Arquitecto · app de escritorio» en Misiones a DeepAgents.
 *
 * Mismo contrato que bot-inbox-ack.sh y encargo_responder: POST /api/bot-inbox/:id/status con
 * persona, machine, status y verification. Este módulo solo arma la petición (se prueba sin red).
 */
export const BOT_INBOX_DEF = "https://bot.yokup.com";

const ESTADOS = [
  [/^(hecho|hecha|done|terminad[oa]|cerrad[oa])$/, "done"],
  [/^(en[ _-]?curso|in[ _-]?progress|trabajando)$/, "in_progress"],
  [/^(bloquead[oa]|blocked)$/, "blocked"],
  [/^(acuse|ack|recibid[oa]|visto)$/, "ack"],
];

/** «hecho», «en curso», «bloqueado», «ack»… → estado del bot-inbox (o "" si no se reconoce). */
export function estadoBotInbox(estado) {
  const s = String(estado || "").trim().toLowerCase();
  for (const [re, v] of ESTADOS) if (re.test(s)) return v;
  return "";
}

/** Número del encargo oficial a partir de «8135», «#8135» o «#8135.12.04». */
export function numeroEncargo(v) {
  const m = String(v || "").trim().match(/^#?(\d{1,7})(?:\.\d{2}\.\d{2})?$/);
  return m ? Number(m[1]) : 0;
}

/** { url, body } del cierre en el mismo encargo; lanza Error con un mensaje claro si falta algo. */
export function peticionCierreEncargo({ encargoId, agente, maquina, estado, resultado, base = BOT_INBOX_DEF } = {}) {
  const n = numeroEncargo(encargoId);
  if (!n) throw new Error("--encargo-id necesita el número del encargo (8135 o #8135)");
  if (!agente || !maquina) throw new Error("--encargo-id necesita --agente y --maquina (el destinatario y su equipo)");
  const st = estado ? estadoBotInbox(estado) : (resultado ? "done" : "in_progress");
  if (!st) throw new Error(`estado «${estado}» no reconocido: usa hecho, en curso, bloqueado o ack`);
  const nota = String(resultado || "").trim();
  if (st === "done" && !nota) throw new Error("para cerrar (hecho) hace falta --resultado con lo que se hizo");
  const body = { persona: String(agente).trim(), machine: String(maquina).trim(), status: st };
  if (nota) body.verification = nota.slice(0, 4000);
  const url = String(base || BOT_INBOX_DEF).replace(/\/$/, "") + "/api/bot-inbox/" + n + (st === "ack" ? "/ack" : "/status");
  if (st === "ack") delete body.status;
  return { url, body, numero: n, estado: st };
}
