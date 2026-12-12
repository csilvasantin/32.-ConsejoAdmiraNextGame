/**
 * win95-arquitecto-lib.mjs — «Nuevo mensaje» de la Bandeja de admira.live/windows95: Carlos Silva
 * reparte trabajo a los DeepAgents como si fueran correos (Carlos t1463u, 28-11-2026 19:47 Madrid):
 * «enviarles "emails" a los deepagents con lo que tienen que hacer y ellos los devuelven una vez realizados
 *  … destinatario Trinity o Neo en el MacStudio o Morfeo u Oráculo en el MacMini … al finalizar en bandeja
 *  de entrada estar en resumen con la hora de inicio, hora fin y el resultado, con pantallazos».
 *
 * Ida: POST /api/win95/arquitecto crea un encargo REAL en el bot-inbox (bot.yokup.com/api/bot-inbox), el
 * mismo contrato que agente_encargar del MCP: target_persona + target_machine. El vigilante del agente en
 * esa máquina lo inyecta en su sesión. La llave del panel vive solo en el servidor (env), nunca en el cliente.
 * Vuelta: GET /api/win95/arquitecto lee la bandeja pública de cada DeepAgent, se queda con los encargos que
 * llevan la marca MARCA_ARQ y, para los cerrados, pide el detalle (nota + evidencias) con la llave del panel.
 * Nunca se inventa una hora, un resultado ni una captura: lo que no consta sale como «sin dato».
 * Texto saneado (sin tokens, IPs, MACs, correos ni claves): sanear() de win95-misiones-lib.mjs.
 */
import { sanear } from "./win95-misiones-lib.mjs";
import { fechaMadrid, horaMadrid } from "./win95-comunicaciones-lib.mjs";
import { destinosDefecto, destinoPorId, destinosPosibles, agentePorId, ordenadorPorId, entregaDe } from "./win95-asignacion-lib.mjs";
import { resolverConsejeroMision } from "./win95-misiones-consejeros-lib.mjs";
import { EQUIPOS_ELEGIBLES, equipoElegible, MODOS_ENVIO, nombreModoEnvio, etiquetaTrabajo, entregaDeTexto, nombreInterfaz } from "./win95-envio-lib.mjs";
import { agenteIdDeNombre, mezclarDirectas } from "./win95-misiones-directas-lib.mjs";
import { REMITENTE_CARLOS } from "./win95-deepagents-cli-lib.mjs";
export { mezclarDirectas };

export const ARQ_URL = "/api/win95/arquitecto";
export const MARCA_ARQ = "[win95-arquitecto]";
export const MAX_ACCION = 1500;
export const MIN_ACCION = 5;
export const MAX_ITEMS = 60;
export const SEP_ARQ = "———";
/** Marca de las misiones que lanza solas el contador de 1 hora (Carlos t1220u). */
export const PREFIJO_AUTO = "(auto · 1 h sin elegir)";
export const ACCION_EJEMPLO = "Crea una bandera ASCII de un país al azar";

/** Destinatarios por defecto (t1227u): Trinity y Neo en MacStudio, Morfeo y Oráculo en MacMini.
 *  destinoArq también reconoce los destinos de los portátiles (MacBookPro14 / MacBookPro16)
 *  cuando están asignados en Herramientas (t1228u). */
export const DESTINOS_ARQ = destinosDefecto();
export const destinoArq = (id) => destinoPorId(id);
export const etiquetaDestino = (d) => (d ? etiquetaTrabajo({ nombre: d.nombre, equipo: d.equipo, entrega: d.entrega }) : "");

/**
 * «Nuevo mensaje» con DeepAgent + equipo + modo (Carlos t1480u, 01-12-2026 20:15 Madrid): «escoger en qué equipo
 * queremos que se ejecute y si en CLI o en Desktop App (abriéndola si está cerrada)».
 * Los 13 equipos son los mismos de win95-equipos-lib.mjs (mismos id), para poder cruzarlos con su estado vivo.
 * maquina = target_machine del bot-inbox. so = sistema del equipo (decide si el relay de la flota puede abrir la
 * app de escritorio: la acción «deepagentapp» solo existe para macOS). Las MacBook Air no están en ORDENADORES
 * (Herramientas) a propósito: solo se pueden elegir aquí, a mano.
 */
export { EQUIPOS_ELEGIBLES, equipoElegible };
export const MODOS_ARQ = MODOS_ENVIO;
export const nombreModo = nombreModoEnvio;

/**
 * Destino elegido a mano: { agente, equipo, modo }. null si el agente o el equipo no existen.
 * No consulta Herramientas: elegir un equipo concreto en «Nuevo mensaje» es una decisión explícita de Carlos
 * (Herramientas sigue mandando en el temporizador automático).
 */
export function destinoManual({ agente, equipo, modo, abrir } = {}) {
  const a = agentePorId(agente);
  const e = equipoElegible(equipo);
  if (!a || !e) return null;
  const o = ordenadorPorId(e.id);
  return {
    id: `${a.id}-${e.id}`,
    persona: a.persona,
    nombre: a.nombre,
    maquina: e.maquina,
    equipo: e.etiqueta,
    ordenador: e.id,
    agente: a.id,
    defecto: !!(o && o.activoDefecto) && ["macstudio:trinity", "macstudio:neo", "macmini:morfeo", "macmini:oraculo"].includes(`${e.id}:${a.id}`),
    entrega: entregaDe(modo),
    abrirSiCerrada: abrir !== false,
    so: e.so,
    manual: true,
  };
}

export const ESTADOS_ARQ = { pending: "pendiente", ack: "acusado", in_progress: "en curso", done: "hecho", blocked: "bloqueado", cancelled: "anulado" };
export const estadoEs = (s) => ESTADOS_ARQ[s] || String(s || "pendiente");

/** epoch s / ms / ISO / «None» → ms (0 si no consta). */
export function aMs(v) {
  if (v == null || v === "" || v === "None" || v === "null") return 0;
  const n = Number(v);
  if (Number.isFinite(n) && n > 0) return n < 1e11 ? n * 1000 : n;
  const p = Date.parse(String(v));
  return Number.isFinite(p) ? p : 0;
}
export const cuandoMadrid = (ms) => (ms ? `${fechaMadrid(ms)} ${horaMadrid(ms)}` : "");

function limpiarAccion(s) {
  return String(s == null ? "" : s).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();
}

/** Valida { para, accion, msg_id } del compositor. */
export function validarEnvio(body) {
  const b = body && typeof body === "object" ? body : {};
  const manual = !!(b.agente && b.equipo);
  let destino;
  if (manual) {
    destino = destinoManual({ agente: b.agente, equipo: b.equipo, modo: b.entrega || b.modo, abrir: b.abrir_si_cerrada });
    if (!destino) return { ok: false, error: "destinatario no válido: elige un DeepAgent y un equipo de la lista" };
  } else {
    destino = destinoArq(b.para);
    if (!destino) return { ok: false, error: "destinatario no válido: elige un DeepAgent y un ordenador asignado en Herramientas" };
  }
  let accion = limpiarAccion(b.accion);
  const nImg = Number(b._nImagenes || 0) || 0;
  if (accion.length < MIN_ACCION) {
    if (nImg > 0) accion = "🖼 Imagen adjunta";
    else return { ok: false, error: "escribe la acción (mínimo 5 caracteres)" };
  }
  if (accion.length > MAX_ACCION) return { ok: false, error: `la acción es demasiado larga (máx. ${MAX_ACCION})` };
  if (sanear(accion) !== accion) return { ok: false, error: "la acción parece llevar un secreto (token, IP, correo o clave): quítalo" };
  const msgId = String(b.msg_id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
  // Asunto opcional del «Nuevo mensaje» (12-dic-2026): una línea, como mucho 120, sin secretos.
  const asuntoLibre = String(b.asunto || "").replace(/\s+/g, " ").trim().slice(0, 120);
  if (asuntoLibre && sanear(asuntoLibre) !== asuntoLibre) return { ok: false, error: "el asunto parece llevar un secreto (token, IP, correo o clave): quítalo" };
  return { ok: true, destino, accion, msgId, manual, ...(asuntoLibre ? { asunto: asuntoLibre } : {}) };
}

/** Línea fija que puede leer un lanzador/vigilante sin interpretar prosa: equipo, modo y si hay que abrir. */
export function lineaEntrega(destino) {
  if (!destino) return "";
  const modo = destino.entrega === "desktop" ? "desktop" : "cli";
  return `[entrega] equipo=${destino.maquina || ""} agente=${String(destino.persona || "").toLowerCase()} modo=${modo} abrir_si_cerrada=${destino.abrirSiCerrada === false ? "no" : "si"}`;
}

/** Texto del encargo que lee el DeepAgent en su sesión. Empieza por la marca y la acción: la bandeja
 *  pública recorta el texto a 140 caracteres y así la acción se sigue viendo aunque falle el detalle. */
export function textoMision({ destino, accion, autor = REMITENTE_CARLOS, ahora = Date.now(), origen = "", imagenes = [], asunto: asuntoLibre = "" }) {
  const hora = cuandoMadrid(ahora);
  const imgs = (imagenes || []).map((u) => String(u || "").trim()).filter(Boolean);
  return [
    `${MARCA_ARQ} ${accion}`,
    "",
    `${SEP_ARQ} Misión de ${autor} para ${etiquetaDestino(destino)}, enviada desde la Bandeja de admira.live/windows95 el ${hora} (Madrid).`,
    lineaEntrega(destino),
    ...(asuntoLibre ? [PREFIJO_ASUNTO + String(asuntoLibre).replace(/\s+/g, " ").slice(0, 120)] : []),
    ...(origen ? [sanear(String(origen)).replace(/[\r\n]+/g, " ").slice(0, 400)] : []),
    ...(imgs.length ? [
      "Imágenes adjuntas (ábrelas con tu sesión de admira.live; no son públicas):",
      ...imgs.map((u) => {
        let path = u;
        try { const x = new URL(u); path = x.pathname + x.search; } catch (e) {}
        return "- " + u + "\n  ruta: " + path;
      }),
    ] : []),
    "CÓMO DEVOLVERLA (la respuesta vuelve como correo a la Bandeja de entrada de Win95):",
    "1) encargo_responder(numero, ack) al cogerla e in_progress al empezar: esa es la hora de inicio.",
    destino && destino.entrega === "desktop"
      ? `2) Ejecútala en ${destino.equipo} en la app de escritorio (no en la CLI)${destino.abrirSiCerrada === false ? "" : "; si la app está cerrada, ábrela (en segundo plano si puedes)"}. No robes el foco a Carlos: nada de activar ventanas ni tocar teclado/ratón.`
      : `2) Ejecútala en ${destino.equipo}${destino.manual ? " por CLI" : ""}${destino.manual && destino.abrirSiCerrada !== false ? "; si tu sesión de CLI no está abierta, ábrela" : ""}. Si tu vigilante lo permite, en una ventana de Terminal visible abierta en segundo plano (sin robar el foco a Carlos: nada de activar ventanas ni tocar teclado/ratón).`,
    "3) Captura real de pantalla del resultado, adjunta al encargo: yokup_evidencia(encargo=numero, imagen_base64=…, momento='cierre'). Sin captura real, dilo en la nota.",
    "4) encargo_responder(numero, done, nota) con el resultado completo en texto (si es arte ASCII, pégalo entero). Si no puedes, blocked con el motivo.",
    "Entrega pedida: " + (destino && destino.entrega === "desktop" ? "app de escritorio" : "CLI") + ". El vigilante de ese equipo aún puede no cambiar solo de CLI a app (o al revés): si no coincide, dilo en la nota.",
    "Sin secretos en la nota ni en la captura (tokens, IPs, MACs, correos, claves). No toques players, kiosco ni estado.json.",
  ].join("\n");
}

/** Cuerpo del POST al bot-inbox (mismo contrato que agente_encargar del MCP). */
export const PREFIJO_ASUNTO = "Asunto: ";
/** Asunto escrito a mano en el «Nuevo mensaje» (línea «Asunto: …» del texto completo), o "". */
export function asuntoDeTexto(texto) {
  const m = String(texto || "").match(/^Asunto: ([^\n]{1,120})$/m);
  return m ? m[1].trim() : "";
}
export function cuerpoBotInbox({ destino, accion, autor = REMITENTE_CARLOS, ahora = Date.now(), origen = "", imagenes = [], asunto: asuntoLibre = "" }) {
  const urls = (imagenes || []).map((u) => String(u || "").trim()).filter(Boolean);
  return {
    text: textoMision({ destino, accion, autor, ahora, origen, imagenes: urls, asunto: asuntoLibre }),
    target_persona: destino.persona,
    target_machine: destino.maquina,
    from: `${autor} · Win95 Bandeja`,
    materialize_mission: false,
    ...(urls.length ? { mensaje: { imagenes: urls, texto: accion } } : {}),
  };
}

export const esDelArquitecto = (item) => !!(item && String(item.text || "").startsWith(MARCA_ARQ));

/** La acción original (lo que escribió Carlos) a partir del texto del encargo (completo o recortado). */
export function accionDe(texto) {
  let t = String(texto || "");
  if (t.startsWith(MARCA_ARQ)) t = t.slice(MARCA_ARQ.length);
  const i = t.indexOf("\n\n" + SEP_ARQ);
  if (i >= 0) t = t.slice(0, i);
  return t.trim();
}

function asunto(accion) {
  const s = String(accion || "").replace(/\s+/g, " ").trim();
  return s.length > 70 ? s.slice(0, 69).replace(/\s+\S*$/, "") + "…" : s;
}

const HOSTS_IMG = /^(?:[a-z0-9-]+\.)*(?:yokup\.com|admira\.live|admiranext\.com|r2\.dev|r2\.cloudflarestorage\.com|githubusercontent\.com|github\.com|admira\.store)$/i;
/** Solo https de hosts conocidos y sin parámetros de firma/token. */
export function urlImagenSegura(u) {
  let x;
  try { x = new URL(String(u || "")); } catch (e) { return null; }
  if (x.protocol !== "https:" || !HOSTS_IMG.test(x.hostname)) return null;
  if (/[?&](?:token|key|sig|signature|secret|auth|code|password|access_token|X-Amz-[A-Za-z-]+)=/i.test(x.search)) return null;
  return x.toString();
}

/** Ruta same-origin por la que Win95 enseña una captura: pasa por la puerta (cookie o Google) en
 *  /api/win95/captura, así el navegador nunca pide la imagen a un host de fuera (Carlos t145u,
 *  30-11-2026: capturas de los consejeros en Win95, «nada público sin login»). */
export const CAPTURA_URL = "/api/win95/captura";
/** Hosts propios que el proxy acepta (revisión de Morfeo #7979: fuera r2.dev y GitHub, donde
 *  cualquiera puede alojar imágenes). */
export const HOSTS_PROXY = /^(?:[a-z0-9-]+\.)*(?:yokup\.com|admira\.live|admiranext\.com|admira\.store)$/i;
export function urlCapturaProxy(u) {
  const s = urlImagenSegura(u);
  if (!s) return null;
  return HOSTS_PROXY.test(new URL(s).hostname) ? s : null;
}
export function srcCaptura(u) {
  const s = urlCapturaProxy(u);
  return s ? CAPTURA_URL + "?u=" + encodeURIComponent(s) : null;
}

/** Capturas del encargo: evidencias registradas + URLs de imagen en la nota. Nunca inventa. */
export function capturasDe(item) {
  const out = [];
  const add = (u, titulo, ms) => { const s = urlImagenSegura(u); if (s && !out.some((c) => c.url === s)) out.push({ url: s, src: srcCaptura(s), titulo: sanear(String(titulo || "Captura")).slice(0, 80), cuando: cuandoMadrid(aMs(ms)) }); };
  for (const e of (item && Array.isArray(item.evidencias) ? item.evidencias : [])) {
    if (!e) continue;
    if (typeof e === "string") { add(e, "Captura"); continue; }
    add(e.imagen || e.url || e.image, e.titulo || e.momento || "Captura", e.ts || e.creado || e.created_at);
    if (e.transcripcion_imagen) add(e.transcripcion_imagen, "Transcripción", e.ts || e.creado || e.created_at);
  }
  const nota = String((item && item.note) || "");
  for (const m of nota.matchAll(/https:\/\/[^\s)<>"']+\.(?:png|jpe?g|webp|gif)(?:\?[^\s)<>"']*)?/gi)) add(m[0], "Captura (en la nota)");
  return out.slice(0, 8);
}

/** Encargo del bot-inbox (público o con detalle) → fila de la Bandeja. */
export function desdeEncargo(item, detalle) {
  if (!esDelArquitecto(item)) return null;
  const x = { ...item, ...(detalle || {}) };
  const n = Number(x.id);
  if (!Number.isInteger(n) || n <= 0) return null;
  const st = String(x.status || "pending");
  const catalogo = destinosPosibles();
  const destino = catalogo.find((d) => d.persona.toLowerCase() === String(x.target_persona || "").toLowerCase() && d.maquina === String(x.target_machine || "").toLowerCase())
    || catalogo.find((d) => d.persona.toLowerCase() === String(x.target_persona || "").toLowerCase()) || null;
  const nombre = destino ? destino.nombre : sanear(String(x.target_persona || "DeepAgent"));
  const elegible = equipoElegible(x.target_machine);
  const equipo = String(x.target_machine || "").toLowerCase() === (destino && destino.maquina) ? destino.equipo : (elegible ? elegible.etiqueta : sanear(String(x.target_machine || "").slice(0, 30)));
  const entrega = entregaDeTexto(x.text) || (destino && destino.entrega) || "cli";
  const trabaja = etiquetaTrabajo({ nombre, equipo, entrega }) || `${nombre} · ${equipo} · ${nombreInterfaz(entrega)}`;
  const enviadoMs = aMs(x.ts);
  const inicioMs = aMs(x.in_progress_at) || aMs(x.ack_at);
  const finMs = st === "done" || st === "blocked" ? (aMs(x.done_at) || aMs(x.updated_at)) : 0;
  const accion0 = sanear(accionDe(x.text));
  const auto = accion0.startsWith(PREFIJO_AUTO);
  const accion = auto ? accion0.slice(PREFIJO_AUTO.length).trim() : accion0;
  const resultado = sanear(String(x.note || "")).trim();
  const capturas = capturasDe(x);
  const asuntoLibre = sanear(asuntoDeTexto(x.text));
  const etiqueta = x.etiqueta ? String(x.etiqueta) : `#${n}`;
  let dur = "";
  if (inicioMs && finMs && finMs >= inicioMs) { const min = Math.round((finMs - inicioMs) / 60000); dur = min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`; }
  const lineas = [
    `Misión ${etiqueta} · ${trabaja}`,
    ...(asuntoLibre ? ["Asunto: " + asuntoLibre] : []),
    `Acción: ${accion}`,
    ...(auto ? ["⏱ Lanzada sola por el contador: nadie eligió en 1 hora y salió la sugerencia 1 (la de más valor según los consejeros)."] : []),
    "",
    `Enviada: ${cuandoMadrid(enviadoMs) || "sin dato"} (Madrid)`,
    `Inicio:  ${cuandoMadrid(inicioMs) || (st === "pending" ? "aún no la ha cogido" : "sin dato")}${inicioMs ? " (Madrid)" : ""}`,
    `Fin:     ${cuandoMadrid(finMs) || (st === "done" || st === "blocked" ? "sin dato" : "—")}${finMs ? " (Madrid)" : ""}`,
    ...(dur ? [`Duración: ${dur}`] : []),
    `Estado:  ${estadoEs(st)}`,
    "",
    "Resultado:",
    resultado || (st === "done" ? "(el agente cerró sin nota)" : st === "blocked" ? "(bloqueada sin motivo)" : "(todavía sin resultado)"),
    "",
    capturas.length ? `Capturas: ${capturas.length}` : (st === "done" ? "Capturas: el agente no adjuntó ninguna captura al encargo." : "Capturas: aún ninguna."),
  ];
  const de = st === "done" || st === "blocked" ? trabaja : (auto ? "Contador 1 h (" + REMITENTE_CARLOS + ")" : REMITENTE_CARLOS);
  const para = st === "done" || st === "blocked" ? REMITENTE_CARLOS : trabaja;
  const cons = resolverConsejeroMision({
    ...x, nombre, de, para, accion, asunto: (auto ? "⏱ " : "") + accion, equipo,
  });
  return {
    id: `arq-${n}`, encargo: n, etiqueta, estado: st, estadoEs: estadoEs(st),
    auto,
    consejero: cons.nombre, consejeroId: cons.id, consejeroCuenta: cons.cuenta,
    de,
    para,
    destino: destino ? destino.id : "", nombre, equipo, entrega, interfaz: nombreInterfaz(entrega), trabaja, agenteId: agenteIdDeNombre(nombre),
    asunto: (auto ? "⏱ " : "") + (st === "done" ? "Misión realizada · " : st === "blocked" ? "Misión bloqueada · " : auto ? "Lanzada sola · " : "") + (asuntoLibre || asunto(accion)),
    accion, resultado,
    enviado: cuandoMadrid(enviadoMs), inicio: cuandoMadrid(inicioMs), fin: cuandoMadrid(finMs), duracion: dur,
    enviadoMs, inicioMs, finMs,
    when: horaMadrid(finMs || inicioMs || enviadoMs || Date.now()),
    fecha: cuandoMadrid(finMs || inicioMs || enviadoMs),
    capturas,
    cuerpo: lineas.join("\n"),
  };
}

/** Bandejas públicas por persona + detalles → lista ordenada (más reciente arriba). */
export function construirArq({ bandejas = {}, detalles = {}, ahora = Date.now(), aviso = "" } = {}) {
  const vistos = new Set();
  const items = [];
  for (const lista of Object.values(bandejas)) {
    for (const it of lista || []) {
      if (!esDelArquitecto(it)) continue;
      const k = String(it.id);
      if (vistos.has(k)) continue;
      vistos.add(k);
      const fila = desdeEncargo(it, detalles[k]);
      if (fila) items.push(fila);
    }
  }
  items.sort((a, b) => b.enviadoMs - a.enviadoMs || b.encargo - a.encargo);
  const lista = items.slice(0, MAX_ITEMS);
  return {
    ok: true, generado: ahora, aviso,
    destinos: DESTINOS_ARQ.map((d) => ({ id: d.id, nombre: d.nombre, equipo: d.equipo, etiqueta: etiquetaDestino(d) })),
    total: lista.length,
    hechas: lista.filter((x) => x.estado === "done").length,
    abiertas: lista.filter((x) => ["pending", "ack", "in_progress"].includes(x.estado)).length,
    solas: lista.filter((x) => x.auto).length,
    items: lista,
    notaTerminal: "La ventana de terminal en el equipo destino la abre (o no) el vigilante de cada DeepAgent; admira.live solo entrega el encargo y recoge el cierre.",
  };
}

/** Detalle (texto completo, nota y capturas) para todo encargo del Arquitecto no anulado. */
export const necesitaDetalle = (it) => esDelArquitecto(it) && String(it.status || "") !== "cancelled";

export function contieneSecretoArq(s) {
  return /192\.168\.|\b10\.\d+\.\d+\.\d+|ssh-ed25519|BEGIN [A-Z ]*PRIVATE|ghp_|Bearer [A-Za-z0-9._-]{8,}/.test(String(s || ""));
}

/** Estados cuyo detalle puede traer captura para la ficha de ICQGram. */
export const ESTADOS_CON_CAPTURA = new Set(["done", "in_progress", "ack", "blocked", "terminado_sin_publicar"]);
const tsEncargo = (it) => aMs(it && (it.done_at || it.ack_at || it.ts)) || 0;

/** Encargos de un consejero cuyo detalle hay que leer para su última captura (los más recientes). */
export function encargosParaCaptura(items, max = 2) {
  return (Array.isArray(items) ? items : [])
    .filter((it) => it && Number(it.id || it.encargo) > 0 && ESTADOS_CON_CAPTURA.has(String(it.status || it.estado || "")))
    .sort((a, b) => tsEncargo(b) - tsEncargo(a))
    .slice(0, max);
}

/** Última captura real de un consejero (ficha de ICQGram, Carlos t145u 30-11-2026). Nunca inventa:
 *  sin evidencia registrada devuelve null. Solo URLs seguras, servidas por /api/win95/captura. */
export function ultimaCapturaConsejero(detalles) {
  const lista = (Array.isArray(detalles) ? detalles : []).filter(Boolean).sort((a, b) => tsEncargo(b) - tsEncargo(a));
  for (const it of lista) {
    const caps = capturasDe(it).filter((c) => c.src);
    if (!caps.length) continue;
    const c = caps[caps.length - 1];
    const id = Number(it.id || it.encargo);
    return { src: c.src, titulo: c.titulo, cuando: c.cuando, encargo: id > 0 ? id : null, etiqueta: sanear(String(it.etiqueta || "")).slice(0, 20) };
  }
  return null;
}
