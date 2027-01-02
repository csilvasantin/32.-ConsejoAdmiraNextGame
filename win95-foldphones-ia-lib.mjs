/** Interpretación con IA (xAI Grok) de instrucciones de texto libre para FoldPhones en Win95. */
import { fpUrl } from "./win95-foldphones-lib.mjs";
import { DEMOS } from "./win95-demos-lib.mjs";

export const FP_IA_MODELOS = ["grok-4.6", "grok-4.20-0309-non-reasoning", "grok-4-1-fast-non-reasoning"];

export const FP_APPS_WIN95 = Object.freeze({
  amp: "Winamp",
  xpaceos: "XpaceOS",
  foldphones: "XpaceOS · FoldPhones",
  planeta: "XpaceOS · Planeta",
  browser: "Netscape Navigator",
  chat: "ICQGram",
  media: "Admira Media Player",
  readme: "Bloc de notas",
  mypc: "Mi PC",
  trash: "Papelera de reciclaje",
  p2p: "Napster",
  inbox: "Bandeja de entrada",
  director: "Admira Director",
  energia: "Dispositivos AdmiraNeXT",
  verag: "Ordenadores y agentes",
  callaocitylights: "CallaoCityLights",
});

const DEMO_MAP = new Map(DEMOS.map((d) => [d.id, d.label]));
const ACCIONES_SIMPLES = new Set(["captura", "mute", "unmute", "pause", "play", "next", "prev"]);

export function validarPlanIA(raw, textoOriginal = "") {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const accion = String(raw.accion || "").trim().toLowerCase();
  const valor = String(raw.valor ?? "").trim();
  const resumen = String(raw.resumen || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 140);

  if (accion === "abrir_app" && Object.hasOwn(FP_APPS_WIN95, valor)) {
    return { accion, valor, resumen: resumen || "Abrir " + FP_APPS_WIN95[valor] };
  }
  if (accion === "abrir_demo" && DEMO_MAP.has(valor)) {
    return { accion, valor, resumen: resumen || "Abrir demo " + DEMO_MAP.get(valor) };
  }
  if (accion === "url") {
    const u = fpUrl(valor);
    if (u) return { accion, valor: u, resumen: resumen || "Abrir " + new URL(u).hostname };
  }
  if (accion === "girar" && ["0", "90", "180", "270"].includes(valor)) {
    return { accion, valor, resumen: resumen || "Girar vista a " + valor + "°" };
  }
  if (ACCIONES_SIMPLES.has(accion)) {
    const nombres = {
      captura: "Hacer captura de Win95", mute: "Silenciar", unmute: "Activar sonido",
      pause: "Pausar reproducción", play: "Reanudar reproducción", next: "Siguiente contenido", prev: "Contenido anterior",
    };
    return { accion, valor: "", resumen: resumen || nombres[accion] };
  }
  if (accion === "etiqueta") {
    const tag = valor.replace(/^#/, "").toLowerCase();
    if (/^[a-z0-9_,+-]{1,70}$/.test(tag)) return { accion, valor: tag, resumen: resumen || "Reproducir etiqueta #" + tag };
  }
  if (accion === "contenido" && /^\d{1,3}$/.test(valor)) {
    return { accion, valor, resumen: resumen || "Reproducir contenido #" + valor };
  }
  if (accion === "mensaje") {
    const msg = (valor || textoOriginal).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 1000);
    if (msg) return { accion: "mensaje", valor: msg, resumen: resumen || "Mostrar aviso en Win95" };
  }
  return null;
}

function extraerJson(texto) {
  const s = String(texto || "").trim();
  if (!s) return null;
  try { return JSON.parse(s); } catch {}
  const m = /\{[\s\S]*\}/.exec(s);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

export async function interpretarConIA(texto, { env, fetchImpl = fetch } = {}) {
  const key = env?.XAI_API_KEY;
  if (!key || typeof key !== "string") return null;
  const apps = Object.entries(FP_APPS_WIN95).map(([k, v]) => k + " (" + v + ")").join(", ");
  const demos = DEMOS.slice(0, 35).map((d) => d.id + " (" + d.label + ")").join(", ");
  const sistema = [
    "Eres el intérprete de instrucciones de FoldPhones para Win95 en un móvil.",
    "Convierte la instrucción del usuario en UNA sola acción JSON estricta.",
    'Formato: {"accion":"...","valor":"...","resumen":"frase breve en español (<=80 chars)"}',
    "Acciones permitidas:",
    "- abrir_app: valor en [" + apps + "]",
    "- abrir_demo: valor en [" + demos + "]",
    "- url: valor = URL https pública válida (solo si el usuario pide abrir una web concreta)",
    "- girar: valor en 0, 90, 180, 270",
    "- captura, mute, unmute, pause, play, next, prev: valor vacío",
    "- etiqueta: valor = hashtag sin # (solo si pide reproducir por etiqueta)",
    "- contenido: valor = número 0..999 (solo si pide reproducir un número de contenido)",
    "- mensaje: valor = texto a mostrar como aviso en la ventana verde de Win95 (úsalo si es un recado, saludo, pregunta o no corresponde a ninguna acción ejecutable).",
    "No inventes IDs fuera de las listas. Responde únicamente con el objeto JSON.",
  ].join("\n");

  for (const modelo of FP_IA_MODELOS) {
    try {
      const r = await fetchImpl("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: { authorization: "Bearer " + key, "content-type": "application/json" },
        body: JSON.stringify({
          model: modelo,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: sistema },
            { role: "user", content: String(texto || "").slice(0, 1000) },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!r.ok) {
        if (r.status === 401 || r.status === 403) return null;
        continue;
      }
      const d = await r.json().catch(() => null);
      const contenido = d?.choices?.[0]?.message?.content;
      const plan = validarPlanIA(extraerJson(contenido), texto);
      if (plan) return { ...plan, modelo };
    } catch {
      continue;
    }
  }
  return null;
}
