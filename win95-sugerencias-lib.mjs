/**
 * win95-sugerencias-lib.mjs — sugerencias del «Nuevo mensaje - Misión para un DeepAgent» de la Bandeja de
 * admira.live/windows95 (Carlos t1213u, 29-11-2026 10:17 Madrid): «la sugerencia tiene que ser relativa al
 * proyecto del cual es responsable el deepagent … si se dedica a Win95 miras que 3 mejoras tenemos pendientes o
 * sino las proponemos y el deepagent junto conmigo escoge una». Funciones PURAS (el endpoint
 * /api/win95/sugerencias las alimenta con datos reales).
 *
 * Fuentes, por orden:
 *  1) PROYECTO del DeepAgent: su foco declarado (/api/consejo/foco, KV consejo:foco:v1) → si no, el proyecto que
 *     más aparece en sus encargos reales (bandeja pública de bot.yokup.com) → si no, PROYECTO_DEFECTO.
 *  2) PENDIENTES: sus encargos abiertos (pendiente/acusado/en curso/bloqueado), sin las misiones del propio
 *     Arquitecto ni los canales de chat; máx. 2 y sin repetir titular.
 *  3) ROADMAP: las mejoras a/b/c vigentes del proyecto en /api/consejo/objetivos-abc (las que escriben cada noche
 *     Walt, Lucas, Woz y Jobs), primero las que hablan de su proyecto.
 *  4) PROPUESTA: si aún no hay 3, propuestas sensatas del catálogo del proyecto, marcadas «propuesta».
 * Nunca se inventa un número de encargo: lo que no sale de un dato real va marcado «propuesta». Texto saneado.
 */
import { sanear, titularCorto, normalizarEncargo, ABIERTOS } from "./win95-misiones-lib.mjs";
import { DESTINOS_ARQ, destinoArq, MARCA_ARQ } from "./win95-arquitecto-lib.mjs";

export const SUGERENCIAS_URL = "/api/win95/sugerencias";
export const N_SUGERENCIAS = 3;
export const MAX_PENDIENTES = 2;
export const VENTANA_PENDIENTES_DIAS = 21;
export const TIPOS = { pendiente: "pendiente", roadmap: "roadmap", propuesta: "propuesta" };

const llave = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const corta = (s, n) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "").replace(/[.,;:]+$/, "") + "…" : t; };

/** Proyectos que se reconocen en el texto de los encargos (orden = prioridad en empate). */
export const PROYECTOS = [
  { id: "win95", nombre: "Win95 Xperience", re: /\bwin(?:dows)?\s?95\b|vuelta al 95|icqgram|winamp|admiramp|bandeja de (?:entrada|win95)|admira95/i, abc: "admiranext",
    abcRe: /win ?95|documentos|demo matrix|deus|icq/i,
    propuestas: [
      ["Bandeja: filtro por DeepAgent", "En la Bandeja de Win95 (admira.live/windows95), añade a «Misiones a DeepAgents» un filtro por DeepAgent con el número de misiones abiertas y hechas de cada uno. Devuelve captura real."],
      ["ICQGram: aviso al volver una misión", "En ICQGram de Win95, que suene el «uh-oh» y parpadee el contacto cuando un DeepAgent devuelva una misión hecha a la Bandeja. Devuelve captura real del aviso."],
      ["Win95: atajos de teclado en la Bandeja", "En la Bandeja de Win95, atajos de teclado estilo Outlook Express (Ctrl+N nuevo, Ctrl+R responder, F5 enviar y recibir) sin pisar los atajos del escritorio. Devuelve captura real."],
    ] },
  { id: "ojos", nombre: "Ojos Remotos", re: /ojos ?remotos|ojosia|\/ojosremotos/i, abc: "portaventura-next", abcRe: /ojos|c[aá]mara|visita/i,
    propuestas: [
      ["Ojos Remotos: semáforo con hora", "En admira.live/ojosremotos, junto al semáforo de cada fuente, la hora (Madrid) del último fotograma recibido. Devuelve captura real."],
      ["Ojos Remotos: aviso de fuente caída", "Si una fuente de /ojosremotos pasa de verde a rojo más de 5 min, que lo diga en la cabecera con el nombre del equipo (sin IP). Devuelve captura real."],
      ["Ojos Remotos: mosaico guardado", "Que el mosaico de /ojosremotos recuerde por sesión qué fuentes estaban abiertas al volver a entrar. Devuelve captura real."],
    ] },
  { id: "streamdeck", nombre: "StreamDeck · Xperiencia Terminator", re: /stream ?deck|terminator/i, abc: "portaventura-next", abcRe: /control|visita|ensayar/i,
    propuestas: [
      ["StreamDeck: confirmación visible", "En el gemelo de StreamDeck, que cada botón muestre un estado de confirmación (enviado/hecho/fallo) durante 3 s. Sin tocar players. Devuelve captura real."],
      ["StreamDeck: página de ensayo", "Una página «Ensayo» en el gemelo de StreamDeck que simule la secuencia de la Xperiencia Terminator sin mandar órdenes a los equipos. Devuelve captura real."],
      ["StreamDeck: registro de pulsaciones", "Un registro de las últimas 10 pulsaciones del gemelo (hora Madrid, botón, resultado) visible en la propia página. Devuelve captura real."],
    ] },
  { id: "portaventura", nombre: "PortAventuraNeXT", re: /portaventura|stranger things|netflixventura|mediterr[aà]nia/i, abc: "portaventura-next", abcRe: /./,
    propuestas: [
      ["PortAventuraNeXT: ensayo de visita", "Deja en PortAventuraNeXT un recorrido de ensayo de un mundo del plano, paso a paso y sin aforos reales. Devuelve captura real."],
      ["PortAventuraNeXT: enlaces revisados", "Revisa que todos los enlaces del gemelo del parque abren detrás de la verja (login) y lista los que fallen. Devuelve captura real."],
      ["PortAventuraNeXT: tiempos de carga", "Mide el tiempo de carga de la portada de PortAventuraNeXT y propone 2 mejoras concretas. Devuelve captura real."],
    ] },
  { id: "flota", nombre: "Flota y vigilantes", re: /vigilante|poller|flota|webhook|#7536|mcp\b/i, abc: "dia-a-dia", abcRe: /trinity|neo|morfeo|or[aá]culo|smith|encargo/i,
    propuestas: [
      ["Vigilante: latido visible", "Que el vigilante de tu equipo publique un latido cada minuto y que admira.live muestre «hace N s» junto a tu nombre. Devuelve captura real."],
      ["Encargos: cerrar duplicados", "Revisa tus encargos abiertos, cierra como anulados los duplicados (con nota de cuál sigue vivo) y deja uno solo por tema. Devuelve la lista final."],
      ["Vigilante: ventanas en su sitio", "Comprueba que las ventanas de tus apps siguen colocadas como aprobó Carlos y que nada tapa los players. Devuelve captura real."],
    ] },
  { id: "admiranext", nombre: "AdmiraNeXT", re: /admiranext(?![0-9])|admira\.live|\/demo\b|demos?\.json/i, abc: "admiranext", abcRe: /./,
    propuestas: [
      ["AdmiraNeXT: main en verde", "Ejecuta los tests de ConsejoAdmiraNextGame, arregla el primero que falle en un PR pequeño con punto de vuelta. Devuelve el enlace al PR."],
      ["AdmiraNeXT: catálogo de demos", "Revisa que cada demo de admiranext.com/demo abre detrás del login y anota las que fallen. Devuelve captura real."],
      ["AdmiraNeXT: sello de versión", "Comprueba que el sello de versión de admira.live coincide con el último deploy y que las novedades son legibles. Devuelve captura real."],
    ] },
];
const OTROS_AGENTES = ["Neo", "Morfeo", "Trinity", "Oraculo", "Merovingio", "Cypher", "Smith", "Switch", "Niobe", "Link", "Persefone", "Seraph"];
export const PROYECTO_GENERICO = { id: "general", nombre: "Mejora continua", re: null, abc: "dia-a-dia", abcRe: /./,
  propuestas: [
    ["Ordena tus encargos", "Revisa tus encargos abiertos, cierra los duplicados con nota y deja el siguiente paso de cada uno. Devuelve la lista final."],
    ["Una mejora pequeña de admira.live", "Propón y haz una mejora pequeña y visible en admira.live (un PR con punto de vuelta). Devuelve el enlace y una captura real."],
    ["Parte del día", "Escribe en 5 líneas lo que hiciste hoy, lo que te bloquea y lo siguiente. Sin secretos."],
  ] };
/** Si no hay foco ni encargos que digan el proyecto (se puede cambiar con el foco del agente). */
export const PROYECTO_DEFECTO = { Trinity: "win95", Neo: "win95", Morfeo: "win95", Oraculo: "streamdeck" };
export const proyectoPorId = (id) => PROYECTOS.find((p) => p.id === id) || null;

/** Encargos que no cuentan como «mejora pendiente»: misiones del Arquitecto, canales de chat, pruebas. */
export function esRuido(texto) {
  const t = String(texto || "");
  return t.startsWith(MARCA_ARQ) || /^\[(?:chat-[^\]]*|prueba[^\]]*)\]/i.test(t) || /bandera ascii/i.test(t);
}

/** Proyecto del texto (o null). */
export function proyectoDeTexto(texto) {
  const t = String(texto || "");
  for (const p of PROYECTOS) if (p.re.test(t)) return p;
  return null;
}

/** Proyecto de un DeepAgent → { proyecto, fuente: "foco"|"encargos"|"defecto" }. */
export function proyectoDe(persona, { foco = null, encargos = [], ahora = Date.now() } = {}) {
  if (foco && foco.proyecto) {
    const p = proyectoDeTexto(foco.proyecto) || { ...PROYECTO_GENERICO, id: "foco", nombre: corta(sanear(foco.proyecto), 40) };
    return { proyecto: p, fuente: "foco" };
  }
  const puntos = new Map();
  for (const e of encargos || []) {
    if (!e || esRuido(e.texto) || esEco(e.texto)) continue;
    const p = proyectoDeTexto(e.texto);
    if (!p) continue;
    const dias = e.cuandoMs ? Math.max(0, (ahora - e.cuandoMs) / 864e5) : 30;
    const peso = (e.estado === "blocked" ? 1 : ABIERTOS.has(e.estado) ? 2 : e.estado === "done" ? 1 : 0.5) * (dias <= 3 ? 3 : dias <= 10 ? 2 : 1);
    puntos.set(p.id, (puntos.get(p.id) || 0) + peso);
  }
  const mejor = [...puntos.entries()].sort((a, b) => b[1] - a[1] || PROYECTOS.findIndex((p) => p.id === a[0]) - PROYECTOS.findIndex((p) => p.id === b[0]))[0];
  if (mejor) return { proyecto: proyectoPorId(mejor[0]), fuente: "encargos" };
  return { proyecto: proyectoPorId(PROYECTO_DEFECTO[persona]) || PROYECTO_GENERICO, fuente: "defecto" };
}

/** Encargos abiertos del agente que valen como mejora pendiente (más recientes primero, sin titulares repetidos). */
export const esEco = (texto) => /^(?:Seguimiento|Reenv[ií]o|Retoma|Empuj[oó]n|Continuaci[oó]n)\b/i.test(String(texto || "").replace(/^Titular:\s*/i, ""));
export function pendientesDe(encargos, ahora = Date.now()) {
  const vistos = new Set();
  const peso = { in_progress: 3, ack: 2, pending: 1, blocked: 0 };
  const vivos = (encargos || [])
    .filter((e) => e && ABIERTOS.has(e.estado) && !esRuido(e.texto) && (!e.cuandoMs || ahora - e.cuandoMs <= VENTANA_PENDIENTES_DIAS * 864e5));
  const ids = new Set(vivos.map((e) => e.encargo));
  // Un seguimiento/reenvío/empujón de otro encargo abierto es el mismo hilo: se queda el original.
  const eco = (e) => esEco(e.texto) && [...String(e.texto).slice(0, 240).matchAll(/#(\d{3,6})/g)].some((m) => Number(m[1]) !== e.encargo && ids.has(Number(m[1])));
  return vivos.filter((e) => !eco(e))
    .sort((a, b) => (b.cuandoMs || 0) - (a.cuandoMs || 0) || (peso[b.estado] || 0) - (peso[a.estado] || 0) || b.encargo - a.encargo)
    .filter((e) => { const k = llave(titularCorto(e.texto, e.estado)); if (vistos.has(k)) return false; vistos.add(k); return true; });
}

/** Titular legible del encargo: titularCorto() de Misiones sin el preámbulo de quién lo pide. */
export function titularEncargo(e) {
  let t = titularCorto(e.texto, e.estado);
  if ((esEco(e.texto) && !/Titular:/i.test(e.texto)) || /^(?:qued|reenv)/i.test(t)) {
    const m0 = sanear(e.texto).slice(0, 260).match(/^[^:\n]{0,160}:\s*([^\n]{10,})/);
    if (m0) t = m0[1];
  }
  const m = t.match(/^[^:]{0,70}\b(?:OK de Carlos|Carlos|Encargo|Jobs|Jensen|Steve|Mira)\b[^:]{0,40}:\s*(.{8,})$/i);
  if (m) t = m[1];
  if (t.length < 12 || /^(?:quedó|qued[oó]|reenv)/i.test(t)) {
    const linea = sanear(e.texto).split(/\n/).map((x) => x.trim()).find((x) => x.length > 12 && !/^(?:Titular|Reenv[ií]o|Seguimiento)\b/i.test(x));
    if (linea && t.length < 12) t = linea.replace(/^[^:]{0,70}:\s*/, "");
  }
  return corta(t.charAt(0).toUpperCase() + t.slice(1), 60);
}

const ESTADO_CORTO = { pending: "pendiente", ack: "acusado", in_progress: "en curso", blocked: "bloqueado" };

/** Las 3 sugerencias para un destino. objetivos = respuesta de /api/consejo/objetivos-abc (o null). */
export function sugerenciasPara(destinoId, { encargos = [], foco = null, objetivos = null, ahora = Date.now() } = {}) {
  const destino = destinoArq(destinoId);
  if (!destino) return { ok: false, error: "destinatario no válido" };
  const norm = (encargos || []).map((e) => (e && e.encargo ? e : normalizarEncargo(e))).filter(Boolean);
  const { proyecto, fuente } = proyectoDe(destino.persona, { foco, encargos: norm, ahora });
  const out = [];
  const usados = new Set();
  const add = (s) => { const k = llave(s.titulo); if (!k || usados.has(k) || out.length >= N_SUGERENCIAS) return; usados.add(k); out.push(s); };

  // Solo los encargos abiertos de SU proyecto (con foco libre o proyecto genérico, cualquiera).
  const delProyecto = (e) => !proyecto.re || proyecto.re.test(e.texto);
  for (const e of pendientesDe(norm, ahora).filter(delProyecto).slice(0, MAX_PENDIENTES)) {
    const tit = titularEncargo(e);
    add({
      id: "enc-" + e.encargo, tipo: TIPOS.pendiente, ref: "#" + e.encargo, estado: ESTADO_CORTO[e.estado] || e.estado,
      titulo: tit, asunto: corta(`Retoma #${e.encargo} · ${tit}`, 70),
      accion: `Retoma el encargo #${e.encargo} («${tit}», ${ESTADO_CORTO[e.estado] || e.estado}): da el siguiente paso concreto en ${destino.equipo}, deja captura real y nota con lo hecho y lo que falta.`,
    });
  }

  const proyAbc = objetivos && Array.isArray(objetivos.proyectos) ? objetivos.proyectos.find((p) => p && p.id === proyecto.abc && p.activo !== false) : null;
  if (proyAbc && proyAbc.objetivos) {
    const letras = ["a", "b", "c"].filter((k) => { const v = String(proyAbc.objetivos[k] || "").trim(); return v && !/sin definir/i.test(v); });
    letras.sort((x, y) => Number(!proyecto.abcRe.test(proyAbc.objetivos[x])) - Number(!proyecto.abcRe.test(proyAbc.objetivos[y])));
    const cupo = Math.min(2, N_SUGERENCIAS - out.length);
    let n = 0;
    for (const k of letras) {
      if (n >= cupo) break;
      const v = sanear(String(proyAbc.objetivos[k])).replace(/\s+/g, " ").trim();
      if (!proyecto.abcRe.test(v)) continue;
      // Las mejoras que un consejero se apunta a sí mismo («Lo lleva Jobs», «Con tu sí…») no son misión de un DeepAgent.
      if (/\blo lleva\b|con tu «?s[ií]»?/i.test(v)) continue;
      if (OTROS_AGENTES.some((a) => llave(a) !== llave(destino.persona) && new RegExp("\\b" + a + "\\b", "i").test(v.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))) continue;
      const tit = corta(v, 60);
      n += 1;
      add({
        id: `abc-${proyAbc.id}-${k}`, tipo: TIPOS.roadmap, ref: `${sanear(proyAbc.nombre || proyAbc.id)} ${k})`, estado: "pendiente",
        titulo: tit, asunto: corta(`${sanear(proyAbc.nombre || "")} ${k}) · ${tit}`, 70),
        accion: corta(`Mejora ${k}) de ${sanear(proyAbc.nombre || proyAbc.id)} (roadmap del día): ${v}`, 900).replace(/[.…]?$/, ".") + ` Haz un paso verificable en ${destino.equipo} y devuélvelo con captura real.`,
      });
    }
  }

  proyecto.propuestas.forEach(([tit, accion], i) => add({
    id: `prop-${proyecto.id}-${i + 1}`, tipo: TIPOS.propuesta, ref: "propuesta", estado: "propuesta",
    titulo: tit, asunto: corta(tit, 70), accion,
  }));
  if (out.length < N_SUGERENCIAS) PROYECTO_GENERICO.propuestas.forEach(([tit, accion], i) => add({
    id: `prop-general-${i + 1}`, tipo: TIPOS.propuesta, ref: "propuesta", estado: "propuesta", titulo: tit, asunto: tit, accion,
  }));

  const FUENTE_ES = { foco: "su foco declarado", encargos: "sus encargos", defecto: "reparto por defecto" };
  return {
    ok: true, para: destino.id, agente: destino.nombre, equipo: destino.equipo,
    proyecto: proyecto.nombre, proyectoId: proyecto.id, fuente, fuenteEs: FUENTE_ES[fuente] || fuente,
    sugerencias: out.map((s) => ({ ...s, titulo: sanear(s.titulo), asunto: sanear(s.asunto), accion: sanear(s.accion) })),
  };
}

/** Valida la sugerencia que acompaña al envío (opcional). → { id, tipo, ref, editada } | null. */
export function validarSugerencia(s) {
  if (!s || typeof s !== "object") return null;
  const id = String(s.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48);
  const tipo = TIPOS[String(s.tipo || "")] ? String(s.tipo) : null;
  if (!id || !tipo) return null;
  const ref = sanear(String(s.ref || "")).replace(/[\u0000-\u001f]/g, " ").slice(0, 60).trim();
  return { id, tipo, ref, editada: !!s.editada };
}

/** Valida 1, 2 o 3 sugerencias marcadas (array u objeto suelto, compatible con el envío de una sola). */
export function validarSugerencias(x) {
  const lista = Array.isArray(x) ? x : (x ? [x] : []);
  const out = [];
  for (const s of lista.slice(0, 10)) {
    const v = validarSugerencia(s);
    if (v && !out.some((o) => o.id === v.id)) out.push(v);
    if (out.length >= N_SUGERENCIAS) break;
  }
  return out;
}

/** Línea que queda en el encargo con el origen de la misión (una o varias sugerencias). */
export function lineaSugerencia(s) {
  const lista = (Array.isArray(s) ? s : (s ? [s] : [])).filter(Boolean);
  if (!lista.length) return "";
  const que = (x) => (x.tipo === "pendiente" ? `encargo pendiente ${x.ref}` : x.tipo === "roadmap" ? `roadmap ${x.ref}` : "propuesta del proyecto") + ` [${x.id}]`;
  const retocada = lista.some((x) => x.editada) ? " (texto retocado)" : "";
  if (lista.length === 1) return `Sugerencia elegida por Carlos en la Bandeja: ${que(lista[0])}${retocada}.`;
  return `Sugerencias elegidas por Carlos en la Bandeja (${lista.length}): ${lista.map(que).join("; ")}${retocada}.`;
}

/** Cuerpo de la misión con las sugerencias marcadas, en el orden de la lista. */
export function componerAccion(marcadas) {
  const xs = (marcadas || []).filter((x) => x && x.accion);
  if (!xs.length) return "";
  if (xs.length === 1) return xs[0].accion;
  return `Misiones (${xs.length}), en este orden:\n` + xs.map((x, i) => `${i + 1}) ${x.accion}`).join("\n");
}

export const PERSONAS_SUG = [...new Set(DESTINOS_ARQ.map((d) => d.persona))];
