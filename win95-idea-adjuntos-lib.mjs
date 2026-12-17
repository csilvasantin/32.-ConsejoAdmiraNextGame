/**
 * Adjuntos de una idea (Carlos pt1585u, 12-dic-2026 23:55): «anidar videos a los videos con el #idea: cuando un consejero
 * estudie una nueva idea genera 3 videos o 3 imagenes con lo que entiende que se tiene que hacer y que aparezca con un
 * icono que al pulsarlo salgan los 3 ficheros adjuntos para desarrollar la idea (los que ha mirado y creado el consejero)
 * para luego encargar el proyecto a los deepagents».
 *
 * Solo lógica PURA (sin red ni DOM). COSTE CERO: nada de modelos de pago, ni API de imagen o vídeo de Grok.
 *
 * Diseño: TRES TARJETAS = TRES FICHEROS. Cada tarjeta junta lo que el consejero HA CREADO (una lámina SVG: Sueño, Plan,
 * Hacer) con lo que HA MIRADO (una pieza parecida que ya está en el Stock, elegida por reglas fijas). Si no hay tres piezas
 * parecidas, la tarjeta lo dice en vez de inventarse una. Las láminas no se guardan: se dibujan al pedirlas a partir del plan
 * (mismas entradas → mismo dibujo); en el plan solo se guarda qué piezas miró y cómo se llaman los tres ficheros.
 *
 * Gancho de pago DESACTIVADO: IA_ACTIVA = false. Generar vídeo o imagen con IA de pago (por ejemplo, la API de Grok)
 * costaría dinero y NECESITA EL SÍ EXPRESO DE CARLOS antes de escribir una sola línea que lo llame. Hoy generarConIA() solo
 * devuelve «desactivado» y no hace ninguna llamada.
 */
import { norm, JOBS, CONSEJEROS, tituloIdea } from "./win95-idea-tag-lib.mjs";

export const VERSION_ADJUNTOS = 1;
export const MAX_REFERENCIAS = 3;
export const NUM_LAMINAS = 3;
/** Interruptor del gancho de pago. NO activar sin el sí de Carlos (coste). */
export const IA_ACTIVA = false;
export const NOTA_IA = "Generar con IA de pago (imagen o vídeo) está desactivado: necesita el sí de Carlos. Las láminas son tarjetas dibujadas con reglas fijas, sin coste.";
/** Gancho futuro: hoy no hace nada ni llama a ningún servicio. */
export function generarConIA() { return { ok: false, motivo: "desactivado", nota: NOTA_IA }; }

export const LAMINAS = Object.freeze([
  { n: 1, clave: "sueno", etiqueta: "Sueño", pregunta: "Qué queremos" },
  { n: 2, clave: "plan", etiqueta: "Plan", pregunta: "Quién y cómo" },
  { n: 3, clave: "hacer", etiqueta: "Hacer", pregunta: "Qué se hace primero" },
]);

const hostOk = (h) => h === "stock.admira.store" || h === "api.admira.store" || h === "admira.store" || /\.admira\.(store|tv|studio)$/.test(h) || h === "admira.studio";
function urlStock(u) {
  try { const x = new URL(String(u || "")); return x.protocol === "https:" && hostOk(x.hostname) ? x.toString().slice(0, 400) : ""; } catch { return ""; }
}
const limpia = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/* ---------- lo que ha MIRADO: piezas parecidas del Stock ---------- */
const GENERICAS = new Set(["good", "idea", "ideas", "prioridad0", "prioridad1", "prioridad2", "prioridad3", "vertical", "portrait", "horizontal", "landscape", "cuadrado",
  "sin-subtitulos", "formato-original", "entrenar-consejero", "capsula", "winamp", "adaptar-vertical", "adaptar-horizontal", "adaptar-ambos", "subtitulos-es", "subtitles-en", "long", "short", "shorts", "ia", "ai"]);
const RUIDO = new Set("creator creators every screen things peopleities".split(" "));
const PALABRAS_VACIAS = new Set(("para como esta este estos estas desde sobre entre pero porque cuando donde todo todos todas cada otro otra tambien mucho muy mas menos solo with this that from into have your what when their about them will would there been were they than then which while also more most some such only over just like make made many much very the and for are was not you can all any but out how its has had does did our who why per los las del una uno unos unas con por que comments comment linkedin innovation network post posted video videos follow ver").split(" "));
const ETIQUETA_AUTOR = /^\s*\d+\s+comments?\s*$/i;
/** Vocabulario «de oficio»: las palabras clave de los consejeros (producto, tecnología, diseño…). Valen doble que una palabra suelta. */
const VOCABULARIO = new Set(CONSEJEROS.flatMap((c) => c.claves).flatMap((k) => norm(k).split(/[^a-z0-9]+/)).filter((w) => w.length >= 4 && !PALABRAS_VACIAS.has(w)));

/** Palabras con sentido de una pieza: título (sin «| autor | N comments»), comentario sin hashtags de idea y etiquetas. */
export function palabrasDe(item, extra = "") {
  const trozos = [];
  for (const campo of [item && item.title, item && item.comment]) {
    const t = String(campo || "").split("\n")[0].split(" | ")[0];
    trozos.push(t.replace(/#[\p{L}\p{N}_-]+/gu, " "));
  }
  const tags = (item && Array.isArray(item.tags) ? item.tags : []).map((t) => norm(t).replace(/^#/, "")).filter((t) => t && !GENERICAS.has(t) && !/^idea[a-z-]*$/.test(t));
  const hashtags = [...String((item && item.comment) || "").matchAll(/#([\p{L}\p{N}_-]{3,40})/gu)].map((m) => norm(m[1])).filter((t) => !GENERICAS.has(t) && !/^idea[a-z-]*$/.test(t));
  const set = new Set();
  for (const w of norm(trozos.join(" ") + " " + extra).split(/[^a-z0-9]+/)) if (((w.length >= 6 && !RUIDO.has(w)) || (w.length >= 4 && VOCABULARIO.has(w))) && !PALABRAS_VACIAS.has(w) && !ETIQUETA_AUTOR.test(w)) set.add(w);
  return { tags: [...new Set([...tags, ...hashtags])], palabras: [...set] };
}
const esVisual = (it) => { const t = String((it && it.type) || "").toLowerCase(); const m = String((it && it.mime) || "").toLowerCase(); return t === "video" || t === "image" || m.startsWith("video/") || m.startsWith("image/"); };

const cacheIndice = new WeakMap();
/** Palabras y etiquetas de cada pieza del índice y cuántas piezas usan cada una (se calcula una vez por índice). */
function analizarIndice(indice) {
  if (cacheIndice.has(indice)) return cacheIndice.get(indice);
  const df = new Map(), piezas = [];
  for (const it of indice) {
    if (!it || !it.id || !esVisual(it)) continue;
    const url = urlStock(it.url) || urlStock(it.poster) || urlStock(it.thumbnail);
    if (!url) continue;
    const w = palabrasDe(it), claves = new Set([...w.tags, ...w.palabras]);
    for (const k of claves) df.set(k, (df.get(k) || 0) + 1);
    piezas.push({ it, w, claves });
  }
  const r = { df, piezas, n: Math.max(1, piezas.length) };
  cacheIndice.set(indice, r);
  return r;
}
export const UMBRAL_REFERENCIA = 6;
/**
 * Hasta 3 piezas del Stock (vídeo o imagen) parecidas a la idea, sin la propia pieza. Reglas fijas y transparentes:
 * cada etiqueta o palabra en común puntúa más cuanto más rara es en el Stock (log(total / piezas que la usan); las que usa
 * más del 3 % del Stock no cuentan), las etiquetas valen ×1,5 y las palabras «de oficio» (las de los consejeros) ×1,5.
 * Hace falta al menos 6 puntos y una etiqueta o palabra de oficio en común. Empate: la más reciente.
 * → [{id,titulo,tipo,url,thumb,puntos,motivo}] (si no hay tres parecidas, salen menos: no se rellena con piezas sin relación)
 */
export function buscarReferencias(item, indice, { max = MAX_REFERENCIAS, resumen = "" } = {}) {
  const lista = Array.isArray(indice) ? indice : [];
  const mio = palabrasDe(item, resumen);
  if (!mio.tags.length && !mio.palabras.length) return [];
  const { df, piezas, n } = analizarIndice(lista);
  const tope = Math.max(8, Math.floor(n * 0.03));
  const peso = (k) => { const c = df.get(k) || 0; return c > tope ? 0 : Math.log(n / Math.max(1, c)); };
  const out = [];
  for (const { it, w: suyo, claves } of piezas) {
    if (String(it.id) === String((item && item.id) || "")) continue;
    const tags = mio.tags.filter((t) => claves.has(t) && peso(t) > 0);
    const palabras = mio.palabras.filter((x) => claves.has(x) && peso(x) > 0);
    const oficio = palabras.filter((x) => VOCABULARIO.has(x));
    if (!(tags.length || oficio.length)) continue;
    let puntos = 0;
    for (const t of tags) puntos += peso(t) * 1.5;
    for (const x of palabras) puntos += peso(x) * (VOCABULARIO.has(x) ? 1.5 : 1);
    if (puntos < UMBRAL_REFERENCIA) continue;
    const t = limpia(tituloIdea(it), 110) || "Pieza " + String(it.id).slice(0, 13);
    const comunes = [...new Set([...tags, ...palabras])].slice(0, 4);
    out.push({ id: String(it.id).slice(0, 64), titulo: t, tipo: String(it.type || "").toLowerCase().slice(0, 20), url: urlStock(it.url), thumb: urlStock(it.thumbnail) || urlStock(it.poster),
      puntos: Math.round(puntos * 10) / 10, motivo: "en común: " + comunes.join(", "), creada: String(it.createdAt || "") });
  }
  out.sort((x, y) => y.puntos - x.puntos || y.creada.localeCompare(x.creada) || x.id.localeCompare(y.id));
  return out.slice(0, max).map(({ creada, ...r }) => r);
}

/* ---------- lo que ha CREADO: tres láminas (texto) ---------- */
const dueno = (p) => (p && p.dueno) || { id: JOBS.id, persona: JOBS.persona, cargo: JOBS.cargo };
/** Contenido de cada lámina en palabras llanas: [{h:"Título", t:["frase", …]}] */
export function contenidoLamina(plan, n) {
  const p = plan || {};
  const d = dueno(p);
  const aporte = ((p.aportes || []).find((a) => a.id === d.id) || (p.aportes || [])[0]) || null;
  const bloques = [];
  if (n === 1) {
    bloques.push({ h: "Qué queremos", t: [p.dream || ""] });
    if (p.resumen) bloques.push({ h: "La pieza cuenta", t: [limpia(p.resumen, 330)] });
    bloques.push({ h: "Dónde encaja", t: ["En " + (p.proyecto || "admira.studio") + ", sin abrir un proyecto nuevo y sin gasto."] });
  } else if (n === 2) {
    bloques.push({ h: "Responsable", t: [d.persona + " (" + d.cargo + ")" + (d.motivo ? ", porque " + d.motivo : "") + "."] });
    if (aporte) bloques.push({ h: "Cómo lo abordo", t: [aporte.enfoque] });
    const otros = (p.aportes || []).filter((a) => a.id !== d.id).map((a) => a.persona);
    if (otros.length) bloques.push({ h: "También opinan", t: [otros.join(", ") + ". " + (p.integra || "Steve Jobs") + " integra y cierra el plan."] });
  } else {
    const h = p.hacer || { primerPaso: "", pasos: [] };
    bloques.push({ h: "Primer paso", t: [h.primerPaso || ""] });
    const sig = (h.pasos || []).slice(1, 2);
    if (sig.length) bloques.push({ h: "Después", t: sig });
    if ((p.review || [])[0]) bloques.push({ h: "Funciona si", t: [p.review[0]] });
    const r = (p.riesgos || []).slice(0, 1);
    if (r.length) bloques.push({ h: "Ojo con", t: r });
  }
  return bloques;
}

/* ---------- dibujo de la lámina (SVG, estilo Win95 / AdmiraNeXT) ---------- */
const X = (s) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COLORES = ["#000080", "#800000", "#006400", "#7b3f00", "#4b0082", "#005f73", "#8a2be2", "#b8860b"];
const colorDe = (id) => { let n = 0; for (const c of String(id || "")) n = (n * 31 + c.charCodeAt(0)) >>> 0; return COLORES[n % COLORES.length]; };
const iniciales = (nombre) => String(nombre || "?").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/** Parte un texto en líneas de como mucho «ancho» caracteres. */
export function envolver(texto, ancho) {
  const out = []; let linea = "";
  for (const w of String(texto || "").split(/\s+/).filter(Boolean)) {
    if (!linea) linea = w;
    else if ((linea + " " + w).length <= ancho) linea += " " + w;
    else { out.push(linea); linea = w; }
    while (linea.length > ancho) { out.push(linea.slice(0, ancho - 1) + "-"); linea = linea.slice(ancho - 1); }
  }
  if (linea) out.push(linea);
  return out;
}
const ANCHO_CAR = 86, MAX_LINEAS = 13;
/** Líneas ya envueltas de una lámina: [{t, b?}] (b = encabezado en negrita). */
export function lineasLamina(plan, n) {
  const L = [];
  for (const b of contenidoLamina(plan, n)) {
    L.push({ t: b.h, b: true });
    for (const frase of b.t) {
      const ls = envolver(frase, ANCHO_CAR - 2);
      ls.forEach((x, i) => L.push({ t: (i === 0 && b.t.length > 1 ? "• " : "  ") + x }));
    }
  }
  if (L.length > MAX_LINEAS) { const c = L.slice(0, MAX_LINEAS); c[MAX_LINEAS - 1] = { t: c[MAX_LINEAS - 1].t.replace(/\s*\S*$/, "") + " …" }; return c; }
  return L;
}

/** Nombre del fichero de cada lámina (para abrirla o guardarla). */
export function nombreLamina(plan, n) {
  const l = LAMINAS[n - 1] || LAMINAS[0];
  return "idea-" + String((plan && plan.stockId) || "pieza").slice(0, 40) + "-" + l.n + "-" + l.clave + ".svg";
}

/** Dibuja una lámina (1 Sueño, 2 Plan, 3 Hacer). Determinista: mismo plan → mismo SVG. */
export function laminaSvg(plan, n) {
  const l = LAMINAS[n - 1]; if (!l) return "";
  const d = dueno(plan), color = colorDe(d.id);
  const titulo = limpia((plan && plan.titulo) || "Idea del Stock", 110);
  const tituloLs = envolver(titulo, 46).slice(0, 2);
  const miro = plan && plan.adjuntos && plan.adjuntos.miro && plan.adjuntos.miro[n - 1];
  const lineas = lineasLamina(plan, n);
  const f = "font-family=\"'Courier New',Courier,'Liberation Mono',monospace\"";
  const cuerpo = lineas.map((x, i) => '<text x="64" y="' + (176 + i * 22) + '" font-size="15.5" ' + (x.b ? 'font-weight="bold" fill="#000080"' : 'fill="#101010"') + ' xml:space="preserve">' + X(x.t) + "</text>").join("");
  const pasos = LAMINAS.map((p, i) => '<circle cx="' + (770 + i * 26) + '" cy="48" r="7" fill="' + (p.n === n ? "#ffff00" : "#808080") + '" stroke="#000" stroke-width="1"/><text x="' + (770 + i * 26) + '" y="52" font-size="10" text-anchor="middle" fill="#000" font-weight="bold">' + p.n + "</text>").join("");
  const miroTxt = miro ? "Miró en el Stock: " + limpia(miro.titulo, 70) : "Miró en el Stock: sin pieza parecida";
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540" role="img" aria-label="' + X("Lámina " + n + " de 3 · " + l.etiqueta + " · " + titulo) + '">' +
    "<title>" + X("Lámina " + n + " de 3 · " + l.etiqueta + " · " + titulo) + "</title>" +
    "<desc>" + X("Hecha por " + d.persona + " con reglas fijas, sin coste. AdmiraNeXT.") + "</desc>" +
    '<defs><linearGradient id="tb" x1="0" x2="1"><stop offset="0" stop-color="#000080"/><stop offset="1" stop-color="#1084d0"/></linearGradient></defs>' +
    '<rect width="960" height="540" fill="#008080"/>' +
    '<g stroke="#006868" stroke-width="1" opacity=".5">' + Array.from({ length: 17 }, (_, i) => '<line x1="' + i * 60 + '" y1="0" x2="' + i * 60 + '" y2="540"/>').join("") + "</g>" +
    '<rect x="24" y="14" width="912" height="474" fill="#c0c0c0"/><path d="M24 488V14h912" fill="none" stroke="#fff" stroke-width="2"/><path d="M936 14v474H24" fill="none" stroke="#404040" stroke-width="2"/>' +
    '<rect x="30" y="20" width="900" height="56" fill="url(#tb)"/>' +
    '<text x="42" y="42" ' + f + ' font-size="15" font-weight="bold" fill="#fff">' + X("Idea del Consejo · Lámina " + n + " de 3 · " + l.etiqueta.toUpperCase()) + "</text>" +
    '<text x="42" y="66" ' + f + ' font-size="12" fill="#cfe8ff">' + X(l.pregunta) + "</text>" + pasos +
    '<rect x="880" y="26" width="18" height="16" fill="#c0c0c0" stroke="#000"/><text x="889" y="39" font-size="12" text-anchor="middle" fill="#000">_</text><rect x="902" y="26" width="18" height="16" fill="#c0c0c0" stroke="#000"/><text x="911" y="39" font-size="12" text-anchor="middle" fill="#000">x</text>' +
    '<text x="48" y="108" ' + f + ' font-size="21" font-weight="bold" fill="#000">' + X(tituloLs[0] || "") + "</text>" + (tituloLs[1] ? '<text x="48" y="132" ' + f + ' font-size="21" font-weight="bold" fill="#000">' + X(tituloLs[1]) + "</text>" : "") +
    '<rect x="48" y="146" width="864" height="298" fill="#fff"/><path d="M48 444V146h864" fill="none" stroke="#808080" stroke-width="2"/><path d="M912 146v298H48" fill="none" stroke="#dfdfdf" stroke-width="2"/>' +
    '<g ' + f + ">" + cuerpo + "</g>" +
    '<circle cx="76" cy="466" r="17" fill="' + color + '" stroke="#000"/><text x="76" y="472" font-size="15" font-weight="bold" text-anchor="middle" fill="#fff" ' + f + ">" + X(iniciales(d.persona)) + "</text>" +
    '<text x="102" y="462" ' + f + ' font-size="13" font-weight="bold" fill="#000">' + X("Firmado: " + d.persona + " · " + d.cargo) + "</text>" +
    '<text x="102" y="478" ' + f + ' font-size="11" fill="#202020">' + X(miroTxt) + "</text>" +
    '<text x="920" y="478" ' + f + ' font-size="11" text-anchor="end" fill="#404040">AdmiraNeXT · reglas fijas · coste 0</text>' +
    '<rect x="0" y="504" width="960" height="36" fill="#c0c0c0"/><path d="M0 505h960" stroke="#fff" stroke-width="2"/>' +
    '<rect x="6" y="510" width="74" height="24" fill="#c0c0c0" stroke="#000"/><text x="43" y="527" ' + f + ' font-size="13" font-weight="bold" text-anchor="middle" fill="#000">Inicio</text>' +
    '<rect x="90" y="510" width="230" height="24" fill="#dfdfdf" stroke="#000"/><text x="100" y="527" ' + f + ' font-size="12" fill="#000">' + X("Ideas del Consejo · " + l.etiqueta) + "</text>" +
    "</svg>";
}

/* ---------- los adjuntos de un plan ---------- */
/** Qué se guarda en el plan: qué miró (piezas del Stock) y los tres ficheros que creó. → plan.adjuntos */
export function armarAdjuntos(plan, item, indice, { ahora = 0 } = {}) {
  const d = dueno(plan);
  const miro = buscarReferencias(item, indice, { resumen: (plan && plan.resumen) || "" });
  return {
    v: VERSION_ADJUNTOS, creado: ahora,
    consejero: { id: d.id, persona: d.persona, cargo: d.cargo },
    miro,
    creo: LAMINAS.map((l) => ({ n: l.n, clave: l.clave, titulo: l.etiqueta + " · " + l.pregunta, archivo: nombreLamina(plan, l.n) })),
    ia: { activa: IA_ACTIVA, nota: NOTA_IA },
  };
}
/** Tarjetas para la ventana: 3 tarjetas, cada una con su lámina (lo creado) y su pieza del Stock (lo mirado, si la hay). */
export function tarjetas(plan) {
  const a = plan && plan.adjuntos; if (!a) return [];
  return LAMINAS.map((l, i) => ({ n: l.n, etiqueta: l.etiqueta, pregunta: l.pregunta, archivo: ((a.creo || [])[i] || {}).archivo || nombreLamina(plan, l.n), miro: (a.miro || [])[i] || null }));
}
export const tieneAdjuntos = (plan) => !!(plan && plan.estado === "listo" && plan.adjuntos && Array.isArray(plan.adjuntos.creo) && plan.adjuntos.creo.length === NUM_LAMINAS);

/** Pone adjuntos a los planes listos que aún no los tienen (los de antes de esta versión). → planes cambiados (lista) */
export function completarAdjuntos(estado, items, { ahora = Date.now() } = {}) {
  const porId = new Map((Array.isArray(items) ? items : []).filter((it) => it && it.id).map((it) => [String(it.id), it]));
  const cambiados = [];
  for (const p of Object.values((estado && estado.planes) || {})) {
    if (!p || p.estado !== "listo" || (p.adjuntos && p.adjuntos.v >= VERSION_ADJUNTOS)) continue;
    const it = porId.get(String(p.stockId)); if (!it) continue;
    p.adjuntos = armarAdjuntos(p, it, items, { ahora }); cambiados.push(p);
  }
  return cambiados;
}

/** Texto del encargo a los DeepAgents (máx. 1500 caracteres). Solo se envía cuando Carlos pulsa el botón. */
export function textoEncargoAdjuntos(plan, { max = 1500 } = {}) {
  if (!plan) return "";
  const d = dueno(plan), a = plan.adjuntos || {};
  const L = ["Misión desde Ideas del Consejo: " + plan.titulo + " (proyecto " + (plan.proyecto || "admira.studio") + ")."];
  L.push("Responsable del plan: " + d.persona + " (" + d.cargo + "). Primer paso: " + ((plan.hacer && plan.hacer.primerPaso) || "ver plan") + " Alcance: una prueba pequeña, sin gasto; cualquier gasto lo aprueba Carlos antes.");
  const miro = a.miro || [];
  if (miro.length) L.push("Lo que ha mirado el consejero (piezas del Stock):\n" + miro.map((m) => "- " + m.titulo + (m.url ? " " + m.url : "")).join("\n"));
  if (plan.enlace) L.push("Pieza original: " + plan.enlace);
  L.push("Lo que ha creado: tres láminas (Sueño, Plan, Hacer), con tu sesión de admira.live, en Win95 → Ideas del Consejo → 📎.");
  L.push("Sueño: " + limpia(plan.dream, 260));
  L.push("Riesgos: " + (plan.riesgos || []).slice(0, 2).join(" "));
  const t = L.join("\n\n");
  return t.length > max ? t.slice(0, max - 1) + "…" : t;
}
