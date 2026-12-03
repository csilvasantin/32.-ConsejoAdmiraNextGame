/**
 * POST /api/win95/inbox: anota desde el CLI en la bandeja de un consejero.
 * ADMIRA_TELEGRAM_PANEL_KEY vive solo en Pages. AdmiraNeXT04 no la necesita
 * en su entorno: se autentica con su token de máquina, flota u Ojos Remotos.
 */
import { esMaquina, json, mismoOrigen } from "../../_lanzadera.js";
import { BOT_INBOX } from "../../../chat-hilo-lib.mjs";
import { consejeroPorId, MAX_TEXTO } from "../../../win95-escribir-consejero-lib.mjs";
import { esMaquinaOFlota, iguales, tokenPresentado } from "../../../win95-misiones-directas-auth.mjs";
import { contieneSecretoIdea } from "../../../win95-ideas-lib.mjs";

const RATE_MS = 10000;
// Reserva antes del envío para cubrir también solicitudes simultáneas en el isolate.
let siguienteEnvio = 0;

const error = (mensaje, status) => json({ ok: false, error: mensaje }, status);
const campos = { texto: MAX_TEXTO, titulo: 160, persona: 80, from: 120, msg_id: 120, maquina: 80 };

export function onRequestOptions({ request }) {
  if (!mismoOrigen(request)) return error("origen inválido", 403);
  return new Response(null, { status: 204, headers: { Allow: "POST, OPTIONS" } });
}

export async function onRequestPost({ request, env = {}, fetchImpl = fetch }) {
  if (!mismoOrigen(request)) return error("origen inválido", 403);
  const token = tokenPresentado(request);
  const ojos = String(env.OJOS_REMOTOS_TOKEN || "").trim();
  if (!iguales(token, ojos) && !await esMaquinaOFlota(request, env, esMaquina, fetchImpl)) {
    return error("no autorizado", 401);
  }
  const llave = String(env.ADMIRA_TELEGRAM_PANEL_KEY || "").trim();
  if (!llave) return error("entrega cerrada: falta la llave del panel en Pages", 503);

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 16000) return error("cuerpo demasiado grande", 413);
    body = JSON.parse(raw);
  } catch {
    return error("JSON inválido", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return error("cuerpo inválido", 400);
  const valores = {};
  for (const [campo, max] of Object.entries(campos)) {
    const valor = body[campo] === undefined ? "" : body[campo];
    if (typeof valor !== "string" || valor.trim().length > max) return error(campo + " inválido", 400);
    valores[campo] = valor.trim();
  }
  const { texto, titulo, msg_id } = valores;
  const persona = consejeroPorId(valores.persona || "Ive");
  const from = valores.from || "Jony / Arquitecto";
  const maquina = valores.maquina.toLowerCase() || "admiranext04";
  const materialize = body.materialize_mission === undefined ? false : body.materialize_mission;
  if (texto.length < 5) return error("texto demasiado corto (mín. 5)", 400);
  if (!persona) return error("consejero inválido", 400);
  if (typeof materialize !== "boolean") return error("materialize_mission debe ser booleano", 400);
  const valoresTexto = Object.values(valores);
  const credenciales = [token, llave, ojos, env.COUNCIL_MACHINE_TOKEN, env.CONSUMOS_LECTURAS_TOKEN, env.FLEET_TOKEN]
    .map((valor) => String(valor || "").trim()).filter(Boolean);
  if (valoresTexto.some((valor) => contieneSecretoIdea(valor) || credenciales.some((clave) => valor.includes(clave)))) {
    return error("el mensaje parece contener un secreto", 400);
  }
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(maquina)) return error("maquina inválida", 400);
  if (msg_id && !/^[a-zA-Z0-9._:-]{4,120}$/.test(msg_id)) return error("msg_id inválido", 400);

  const ahora = Date.now();
  if (ahora < siguienteEnvio) return error("espera unos segundos antes de volver a enviar", 429);
  siguienteEnvio = ahora + RATE_MS;
  const mensaje = {
    de: from, para: persona.inbox, texto, canal: "win95-inbox", desde: maquina,
    ...(titulo ? { titulo } : {}),
    ...(msg_id ? { msg_id } : {}),
  };
  const cuerpo = {
    text: [titulo, `${from} · ${maquina}`, texto, msg_id && `msg_id: ${msg_id}`].filter(Boolean).join("\n"),
    target_persona: persona.inbox,
    target_machine: "grokbot",
    from,
    materialize_mission: materialize,
    mensaje,
  };

  let id = null;
  let entrega = "sin_confirmar";
  try {
    const r = await fetchImpl(BOT_INBOX, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + llave },
      body: JSON.stringify(cuerpo),
    });
    if (!r.ok) {
      entrega = "error";
    } else {
      const dato = await r.json().catch(() => null);
      const candidato = Number(dato?.id);
      if (dato?.ok === true && ["number", "string"].includes(typeof dato.id) && Number.isSafeInteger(candidato) && candidato > 0) {
        id = candidato;
        entrega = "entregado";
      } else if (dato?.ok === false) {
        entrega = "error";
      }
    }
  } catch {
    // Un fallo de red puede ocurrir después de que Yokup haya guardado el mensaje.
  }
  const ok = entrega === "entregado";
  return json({ ok, id, persona: persona.inbox, entrega }, ok ? 200 : 502);
}
