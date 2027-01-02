/**
 * Ideas desde etiquetas (Carlos t1584u, 12-dic-2026 21:00): «cuando se añade el tag #idea a un contenido
 * del Stock (AdmiraStudio Importer), el Consejo elabora un plan para hacer realidad esa idea dentro de
 * AdmiraNeXT; cada consejero dice cómo lo abordaría según su especialidad; si no está claro quién, Steve Jobs».
 *
 * Aquí solo lógica PURA (sin red ni DOM): qué etiqueta dispara, a qué consejeros toca (tabla de palabras
 * clave, transparente), y el plan con el ritual del Consejo Dream · Plan · Do · Review.
 * El plan se arma con reglas fijas, SIN modelo de pago: coste cero por idea. Para la opinión «de viva voz»
 * del consejero, la idea se copia a «Nuevas Ideas» y desde allí se usa el botón «Al consejero» que ya existe.
 *
 * Etiquetas que disparan: «idea» y «idea+consejero» (#ideaSteve, #ideaWoz, #ideaDisney…). La segunda fija
 * al consejero responsable. «ideas» (plural) no dispara: era una etiqueta de archivo anterior.
 *
 * Solo a mano (Carlos, 12-dic-2026 23:35: «Sí, solo con las etiquetas que ponga yo a mano»): el Stock pone la
 * etiqueta «idea» DE SERIE a lo que se importa (218 de 2.287 piezas), y el Stock guarda todas las etiquetas sin «#»,
 * así que en la lista de etiquetas la «idea» de serie y una «idea» escrita a mano son idénticas. Lo que Carlos escribe
 * a mano con «#» (#idea, #ideaSteve…) se conserva tal cual en el comentario o el título de la pieza. Por eso:
 *   · «idea» a secas solo dispara si la pieza lleva «#idea» escrito en su comentario o título;
 *   · «idea+consejero» (ideasteve, ideawoz…) dispara siempre: el Stock nunca la pone de serie;
 *   · una etiqueta guardada con «#» delante («#idea») cuenta como escrita a mano.
 */
export const KV_KEY = "win95:ideas-tag:v1";
export const TAG = "idea";
/** Desde cuándo una pieza YA etiquetada cuenta como nueva (las anteriores quedan como «base» y no disparan solas). */
export const DESDE = "2026-12-12T19:00:00.000Z";
export const MAX_PLANES = 300;
export const MAX_POR_PASADA = 8;
export const ESTADOS = Object.freeze({ pendiente: "pendiente", elaborando: "en elaboración", listo: "listo", error: "con error" });
export const CARPETA_IDEAS = "Ideas del Stock (#idea)";

/** Consejeros (fuente: consejo-sillas-lib.mjs, 10-dic-2026). Carlos Silva no entra: es quien propone la idea. */
export const CONSEJEROS = Object.freeze([
  { id: "jobs", persona: "Steve Jobs", cargo: "CEO de las Leyendas", especialidad: "producto y foco", gen: "leyendas",
    alias: ["steve", "jobs", "stevejobs", "sjobs"],
    claves: ["producto", "app", "lanzamiento", "lanzar", "demo", "presentacion", "keynote", "simple", "simplificar", "foco", "iphone", "apple", "usuario", "experiencia de usuario", "promesa"] },
  { id: "wozniak", persona: "Steve Wozniak", cargo: "CTO de las Leyendas", especialidad: "ingeniería y tecnología", gen: "leyendas",
    alias: ["woz", "wozniak", "swozniak", "stevewoz"],
    claves: ["codigo", "software", "hardware", "script", "api", "agente", "agentes", "agentic", "ia", "ai", "inteligencia artificial", "artificial intelligence", "mediapipe", "tracking", "sensor", "camara", "esp32", "robot", "automatiza", "automatizar", "modelo", "prompt", "prompts", "open source", "herramienta", "tool", "tools", "coding"] },
  { id: "buffett", persona: "Warren Buffett", cargo: "CFO de las Leyendas", especialidad: "economía y valor", gen: "leyendas",
    alias: ["buffett", "warren"],
    claves: ["precio", "coste", "costo", "negocio", "venta", "ventas", "ingresos", "inversion", "rentable", "rentabilidad", "mercado", "suscripcion", "roi", "margen", "cliente que paga", "marketer", "business"] },
  { id: "disney", persona: "Walt Disney", cargo: "CCO de las Leyendas", especialidad: "creatividad y experiencias", gen: "leyendas",
    alias: ["walt", "disney", "wdisney"],
    claves: ["parque", "portaventura", "atraccion", "magia", "inmersiva", "inmersivo", "entretenimiento", "familia", "ninos", "espectaculo", "emocion", "emociones", "asombro", "experiencia"] },
  { id: "rams", persona: "Dieter Rams", cargo: "CDO de las Leyendas", especialidad: "diseño", gen: "leyendas",
    alias: ["rams", "dieter"],
    claves: ["diseno", "design", "interfaz", "pantalla", "grafico", "grafica", "chart", "visual", "tipografia", "minimal", "dashboard", "panel", "polished", "colourful", "colorful"] },
  { id: "lucas", persona: "George Lucas", cargo: "CSO de las Leyendas", especialidad: "contar historias y ampliar el universo", gen: "leyendas",
    alias: ["lucas", "george", "glucas"],
    claves: ["historia", "historias", "storytelling", "guion", "narrativa", "pelicula", "cine", "video", "videos", "episodio", "serie", "contenido", "creator", "creador", "animacion", "animation"] },
  { id: "musk", persona: "Elon Musk", cargo: "CEO de los Coetáneos", especialidad: "iterar rápido y escalar", gen: "coetaneos",
    alias: ["musk", "elon", "emusk"],
    claves: ["tesla", "spacex", "starship", "fabrica", "manufacturing", "escala", "escalar", "iterar", "rapido", "industry", "industria"] },
  { id: "huang", persona: "Jensen Huang", cargo: "CTO de los Coetáneos", especialidad: "inferencia y gemelos digitales", gen: "coetaneos",
    alias: ["huang", "jensen"],
    claves: ["gpu", "nvidia", "inferencia", "gemelo digital", "3d", "gaussian", "gaussians", "spatial", "simulacion", "physical ai", "3dmodelling"] },
  { id: "murati", persona: "Mira Murati", cargo: "COO de los Coetáneos", especialidad: "operar productos de IA con rigor", gen: "coetaneos",
    alias: ["murati", "mira"],
    claves: ["aisafety", "seguridad", "privacidad", "riesgo", "despliegue", "operar", "regulacion", "etica", "datos personales"] },
  { id: "lasseter", persona: "John Lasseter", cargo: "CCO de los Coetáneos", especialidad: "personajes y animación", gen: "coetaneos",
    alias: ["lasseter", "john"],
    claves: ["pixar", "personaje", "personajes", "animacion", "animation", "dibujos", "juego", "avatar", "avatares"] },
  { id: "ive", persona: "Jony Ive", cargo: "CDO de los Coetáneos", especialidad: "diseño de producto físico", gen: "coetaneos",
    alias: ["ive", "jony"],
    claves: ["material", "materiales", "objeto", "dispositivo", "gadget", "producto fisico", "carcasa", "desk display"] },
  { id: "reynolds", persona: "Ryan Reynolds", cargo: "CSO de los Coetáneos", especialidad: "humor, marca y redes", gen: "coetaneos",
    alias: ["reynolds", "ryan"],
    claves: ["humor", "viral", "redes", "marketing", "marca", "brand", "linkedin", "tiktok", "instagram", "anuncio"] },
]);
const POR_ID = new Map(CONSEJEROS.map((c) => [c.id, c]));
const POR_ALIAS = new Map(CONSEJEROS.flatMap((c) => c.alias.map((a) => [a, c.id])));
export const JOBS = POR_ID.get("jobs");

/** Proyectos de AdmiraNeXT donde puede caer la idea (mismos nombres que el desplegable del Menú H). */
export const PROYECTOS = Object.freeze([
  { id: "admira.tv", claves: ["pantalla", "pantallas", "dooh", "player", "emision", "audiencia", "audience", "senalizacion", "screen", "kiosco", "escaparate", "speaker", "audience lit"] },
  { id: "admira.studio", claves: ["contenido", "video", "videos", "capsula", "animacion", "animation", "creator", "creador", "edicion", "videoediting", "captions", "subtitulos", "polished animation"] },
  { id: "admira.store", claves: ["robot", "robots", "unitree", "tienda online", "alquiler"] },
  { id: "admira.app", claves: ["app movil", "movil", "circuito", "circuitos", "aplicacion"] },
  { id: "admira.biz", claves: ["b2b", "empresa", "empresas", "negocio", "business", "marketer", "ventas"] },
  { id: "admira.live", claves: ["consejo", "consejeros", "agente", "agentes", "aiagents", "agentic", "swarm", "swarms", "orquestar"] },
  { id: "PortAventuraNeXT", claves: ["parque", "portaventura", "atraccion", "atracciones", "ferrari"] },
  { id: "ainimation", claves: ["avatar", "avatares", "personaje animado", "pixar"] },
  { id: "digitalavatar", claves: ["avatar digital", "clon", "gemelo", "deepfake", "face", "cara", "rostro"] },
]);

export const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const limpiarLinea = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const ETIQUETAS_DE_SERIE = new Set(["good", "idea", "prioridad1", "prioridad2", "prioridad3", "vertical", "portrait", "horizontal", "landscape", "sin-subtitulos", "formato-original", "entrenar-consejero"]);

/** ¿Esta etiqueta dispara? → { idea:true, consejero:id|null } o null. «idea», «idea-woz», «ideasteve»… */
export function leerEtiqueta(tag) {
  const t = norm(tag).replace(/^#/, "").trim();
  if (t === "ideaia" || t === "ideasai") return { idea: true, consejero: null, tipo: "ideaIA" };
  if (t === TAG) return { idea: true, consejero: null };
  const m = /^idea[-_ ]?([a-z]+)$/.exec(t);
  if (m && POR_ALIAS.has(m[1])) return { idea: true, consejero: POR_ALIAS.get(m[1]) };
  return null;
}
/**
 * Etiquetas de una pieza → { idea, consejero } (el primer #idea+consejero manda).
 * Sin item, la «idea» a secas cuenta (uso interno). Con item, la «idea» a secas solo cuenta si la pieza
 * lleva «#idea» escrito a mano en el comentario o el título (ver disparoPieza).
 */
export function disparo(tags, item = null) {
  let idea = false, consejero = null, tipo = null;
  const manualIdea = item ? ideaEscritaAMano(item) : true;
  for (const t of Array.isArray(tags) ? tags : []) {
    const r = leerEtiqueta(t); if (!r) continue;
    const conAlmohadilla = /^\s*#/.test(String(t));
    if (!r.tipo && !r.consejero && !conAlmohadilla && !manualIdea) continue; // «idea» de serie del Stock: no dispara
    idea = true; if (r.tipo) tipo = r.tipo; if (r.consejero && !consejero) consejero = r.consejero;
  }
  if (item && !idea && manualIdea) idea = true; // «#idea» escrito en el comentario aunque no esté en las etiquetas
  if (item && !consejero) { const c = consejeroEscritoAMano(item); if (c) { idea = true; consejero = c; } }
  if (item && /(?:^|[^\p{L}\p{N}_])#?(?:ideaia|ideasai)(?![\p{L}\p{N}_-])/iu.test([item.comment, item.title].filter(Boolean).join(" "))) { idea = true; tipo = "ideaIA"; }
  return tipo ? { idea, consejero, tipo } : { idea, consejero };
}

const HASHTAG = /(?:^|[\s(\[{«"'“¿¡,;:])#([\p{L}\p{N}_-]{2,40})/gu;
/** Hashtags escritos en el comentario o el título de la pieza (con su «#»). */
export function hashtagsEscritos(item) {
  const txt = [item && item.comment, item && item.title].filter(Boolean).join("\n");
  return [...String(txt).matchAll(HASHTAG)].map((m) => m[1]);
}
/** ¿La pieza lleva «#idea» escrito a mano en su comentario o título? */
export function ideaEscritaAMano(item) {
  return hashtagsEscritos(item).some((h) => { const r = leerEtiqueta(h); return !!r && !r.consejero; });
}
/** Consejero pedido con «#idea+consejero» escrito a mano en el comentario o el título (o null). */
export function consejeroEscritoAMano(item) {
  for (const h of hashtagsEscritos(item)) { const r = leerEtiqueta(h); if (r && r.consejero) return r.consejero; }
  return null;
}
/**
 * ¿Esta pieza dispara un plan, y con qué consejero? Solo con etiquetas puestas a mano por Carlos:
 * «#idea» escrito en el comentario o título, o «#idea+consejero» (#ideaSteve, #ideaWoz…). La «idea» que el
 * Stock pone de serie no dispara.
 */
export function disparoPieza(item) {
  return disparo(item && item.tags, item || {});
}
/** Las etiquetas que puso la persona (sin las que el Stock pone de serie). */
export function etiquetasPropias(tags) {
  return (Array.isArray(tags) ? tags : []).map((t) => String(t)).filter((t) => !ETIQUETAS_DE_SERIE.has(norm(t)));
}

const ACENTOS = { analisis: "análisis", tecnologia: "tecnología", diseno: "diseño", musica: "música", animacion: "animación", informacion: "información", inspiracion: "inspiración", camara: "cámara" };
/** «analisisSentimiento» → «Análisis sentimiento». */
export function humanizarEtiqueta(t) {
  if (/^#?(ideaia|ideasai)$/i.test(String(t || ""))) return "#ideaIA";
  const s = String(t || "").replace(/^#/, "").replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, "$1 $2").replace(/[-_]+/g, " ").toLowerCase().trim();
  const w = s.split(/\s+/).filter(Boolean).map((x) => ACENTOS[x] || x).join(" ");
  return w ? w[0].toUpperCase() + w.slice(1) : "";
}
/** Hashtags escritos a mano en el comentario de la pieza (sin los #idea…). */
export function hashtagsComentario(item) {
  const c = String((item && item.comment) || "");
  return [...c.matchAll(/#([\p{L}\p{N}_-]{2,40})/gu)].map((m) => m[1]).filter((h) => !leerEtiqueta(h));
}
/** Título legible de la pieza: el título del Stock sin «| Autor | N comments», con los hashtags de Carlos delante. */
export function tituloIdea(item, resumen = "") {
  const crudo = limpiarLinea((item && (item.title || item.comment)) || "", 300);
  const trozos = crudo.split(" | ").map((s) => s.trim());
  let t = trozos[0].replace(/#[\p{L}\p{N}_-]+/gu, " ").replace(/\s+/g, " ").replace(/[…\s.]+$/u, "").trim();
  const autor = trozos.length > 1 && !/^\d+\s/.test(trozos[1]) ? trozos[1] : "";
  const propios = hashtagsComentario(item).map(humanizarEtiqueta).filter(Boolean);
  if (t.length < 12) {
    const tagsTitulo = [...crudo.matchAll(/#([\p{L}\p{N}_-]{2,40})/gu)].map((m) => m[1]).slice(0, 3);
    if (propios.length) t = propios.slice(0, 2).join(" · ") + (t ? " — " + t : "") + (autor ? " (" + autor + ")" : "");
    else if (tagsTitulo.length) t = "Idea sobre " + tagsTitulo.join(", ") + (autor || t ? " (de " + (autor || t) + ")" : "");
    else if (resumen) t = limpiarLinea(resumen, 300).split(/(?<=[.!?])\s/)[0];
  } else if (propios.length) t = propios.slice(0, 2).join(" · ") + " — " + t;
  if (t.length < 4) t = "Idea del Stock " + String((item && item.id) || "").slice(0, 13);
  return t.length > 110 ? t.slice(0, 108).replace(/\s+\S*$/, "") + "…" : t;
}

/** Texto en el que se buscan las palabras clave: título, comentario, etiquetas y el resumen leído del enlace. */
export function textoBusqueda(item, resumen = "") {
  const tags = (item && Array.isArray(item.tags) ? item.tags : []).join(" ");
  return " " + norm([item && item.title, item && item.comment, tags, resumen].filter(Boolean).join(" ")).replace(/[^a-z0-9]+/g, " ") + " ";
}
const cuenta = (texto, claves) => claves.filter((k) => texto.includes(" " + norm(k).replace(/[^a-z0-9]+/g, " ").trim() + " ")).length;

/**
 * Reparto: puntos por palabras clave de cada consejero. Responsable = el de #idea+consejero si lo hay; si no, el que más
 * puntos tenga con al menos 2; si no está claro (empate arriba o menos de 2), Steve Jobs. Opinan 1-3 consejeros y
 * Jobs siempre integra y cierra el plan. → { dueno, opinan:[ids], puntos:{id:n}, motivo }
 */
export function repartir(item, resumen = "", forzado = null) {
  const texto = textoBusqueda(item, resumen);
  const puntos = {};
  for (const c of CONSEJEROS) puntos[c.id] = cuenta(texto, c.claves);
  const orden = CONSEJEROS.map((c) => c.id).filter((id) => puntos[id] > 0).sort((a, b) => puntos[b] - puntos[a]);
  let dueno, motivo;
  if (forzado && POR_ID.has(forzado)) { dueno = forzado; motivo = "lo pediste con la etiqueta #idea" + POR_ID.get(forzado).alias[0]; }
  else if (orden.length && puntos[orden[0]] >= 2 && !(orden[1] && puntos[orden[1]] === puntos[orden[0]] && orden[0] !== "jobs")) {
    dueno = orden[0]; motivo = "es el que más encaja por especialidad (" + POR_ID.get(orden[0]).especialidad + ")";
  } else { dueno = "jobs"; motivo = "no está claro quién encaja mejor, así que lo coge Steve Jobs"; }
  const opinan = [dueno];
  for (const id of orden) { if (opinan.length >= 3) break; if (!opinan.includes(id) && puntos[id] >= 1) opinan.push(id); }
  if (!opinan.includes("jobs")) { if (opinan.length >= 3) opinan[2] = "jobs"; else opinan.push("jobs"); }
  return { dueno, opinan, puntos, motivo };
}

export function proyectoDe(item, resumen = "") {
  const texto = textoBusqueda(item, resumen);
  let mejor = null, max = 0;
  for (const p of PROYECTOS) { const n = cuenta(texto, p.claves); if (n > max) { max = n; mejor = p.id; } }
  return mejor || "admira.studio";
}

const ENFOQUE = {
  jobs: (x) => "Para «" + x.gancho + "», lo reduciría a una sola promesa que se entienda en cinco segundos. Fuera todo lo que no sirva a esa promesa, y primero una demo que funcione de verdad en " + x.proyecto + ".",
  wozniak: (x) => "Montaría la prueba más pequeña que funcione con herramientas gratuitas que ya existen" + (x.tec ? " (" + x.tec + ")" : "") + ". Medir antes de prometer, y dejarlo hecho de forma que cualquiera del equipo lo pueda repetir.",
  buffett: (x) => "Antes de gastar un euro, una cuenta clara: qué cliente de " + x.proyecto + " lo pagaría y cuánto cuesta probarlo. Primero una prueba sin coste; solo se invierte si un cliente real lo pide.",
  disney: (x) => "Primero la emoción: qué siente la persona que lo ve. Lo convertiría en una experiencia con asombro, pensada para el público de " + x.proyecto + ", no en una demostración técnica.",
  rams: (x) => "Menos, pero mejor: una sola pantalla, un solo dato importante y nada de adornos. Si hay que explicarlo, todavía no está bien diseñado.",
  lucas: (x) => "Le daría una historia: inicio, giro y final en menos de treinta segundos, para que el público no pierda el hilo. Cada pieza nueva amplía el mismo universo de " + x.proyecto + ".",
  musk: () => "Iterar ya: primera versión esta semana, medir, segunda versión la siguiente. Menos reuniones y más pruebas.",
  huang: () => "Usaría la opción de cálculo más barata y, si encaja, un gemelo digital para probarlo antes en virtual que en la calle.",
  murati: () => "Lo operaría con rigor: límites claros de lo que hace la IA y de lo que no, cuidado con los datos de las personas y entrega por fases.",
  lasseter: () => "Personaje y juego primero: la tecnología tiene que servir al cuento, no al revés.",
  ive: () => "Cuidaría cada detalle que se ve y se toca, con empatía por quien lo usa cada día.",
  reynolds: () => "Que se entienda y haga sonreír al instante, pensado para que la gente lo quiera compartir.",
};
const PRIMER_PASO = {
  jobs: (x) => "Escribir en una frase la promesa de la idea y montar una demo de un minuto en " + x.proyecto + " que la enseñe sin explicaciones.",
  wozniak: (x) => "Hacer una prueba técnica de un día con herramientas gratuitas" + (x.tec ? " (" + x.tec + ")" : "") + " y apuntar qué funciona y qué no.",
  buffett: (x) => "Hacer una cuenta de una página: qué cliente de " + x.proyecto + " lo pagaría, cuánto cuesta probarlo (objetivo: cero) y qué ganaría.",
  disney: (x) => "Dibujar el recorrido de una persona que se encuentra con la idea en " + x.proyecto + ": qué ve, qué siente y qué recuerda al irse.",
  rams: () => "Hacer un boceto de una sola pantalla con el dato importante y quitar todo lo demás.",
  lucas: () => "Escribir el guion de treinta segundos: inicio, giro y final.",
  musk: () => "Sacar una primera versión esta semana, aunque sea fea, y medirla.",
  huang: () => "Probarlo primero en virtual, en un gemelo digital o en una simulación sencilla.",
  murati: () => "Escribir qué mide la IA y qué no, qué datos guarda (idealmente ninguno) y quién lo aprueba.",
  lasseter: () => "Esbozar el personaje y el juego que hacen que la idea se recuerde.",
  ive: () => "Hacer una maqueta del objeto o de la pantalla y revisar cada detalle visible.",
  reynolds: () => "Escribir tres frases cortas que harían que alguien compartiera la idea.",
};
const TEC = ["mediapipe", "esp32", "gaussian", "nvidia", "yt-dlp", "openai", "grok", "claude", "unity", "blender", "python"];

/** Riesgos en palabras llanas según de qué va la idea. */
export function riesgos(texto) {
  const r = [];
  if (/ (face|cara|caras|rostro|rostros|expresion|expresiones|expression|emocion|emociones|sentimiento|sentiment|analisissentimiento|muscle|smile) /.test(texto))
    r.push("Privacidad: medir caras o expresiones de personas en un espacio público necesita su permiso y cumplir la ley de protección de datos. No guardar imágenes de nadie.");
  if (/ (ia|ai|inteligencia artificial|artificial intelligence|agente|agentes|agentic|modelo) /.test(texto))
    r.push("La IA se equivoca: hay que decir claramente qué mide y qué no (por ejemplo, un gesto no es un sentimiento).");
  r.push("Coste: la prueba se hace sin gasto, con herramientas gratuitas o lo que ya pagamos. Cualquier gasto lo aprueba Carlos antes.");
  r.push("Dispersión: si no cabe en un proyecto que ya existe, se queda en idea y no se abre un frente nuevo.");
  return r.slice(0, 4);
}

/**
 * Plan completo de una pieza del Stock. Puro y determinista (mismas entradas → mismo plan).
 * item: pieza del índice del Stock · resumen: texto leído del enlace (opcional) · ahora: ms.
 */
export function elaborarPlan(item, { resumen = "", ahora = 0, forzado = null } = {}) {
  const d = disparoPieza(item);
  const consejero = forzado || d.consejero;
  const resumenLimpio = limpiarLinea(resumen, 1200);
  const titulo = tituloIdea(item, resumenLimpio);
  const texto = textoBusqueda(item, resumenLimpio);
  const rep = repartir(item, resumenLimpio, consejero);
  const proyecto = proyectoDe(item, resumenLimpio);
  const tec = TEC.filter((t) => texto.includes(" " + t.replace(/[^a-z0-9]+/g, " ") + " ")).map((t) => t === "mediapipe" ? "MediaPipe, de Google" : t).join(", ");
  const gancho = titulo.replace(/\s*\([^)]*\)\s*$/, "").slice(0, 140);
  const enCorto = resumenLimpio ? resumenLimpio.split(/(?<=[.!?])\s/)[0].slice(0, 220).replace(/[.\s]+$/, "") : "";
  const x = { titulo, proyecto, tec, gancho };
  const dueno = POR_ID.get(rep.dueno);
  const aportes = rep.opinan.map((id) => { const c = POR_ID.get(id); return { id, persona: c.persona, cargo: c.cargo, especialidad: c.especialidad, enfoque: ENFOQUE[id](x) }; });
  const propias = etiquetasPropias(item && item.tags);
  const plan = {
    stockId: String((item && item.id) || ""),
    titulo,
    resumen: resumenLimpio,
    enlace: /^https:\/\//.test(String(item && item.prompt || "")) ? String(item.prompt).slice(0, 400) : "",
    stockUrl: String((item && item.url) || "").slice(0, 400),
    poster: String((item && (item.poster || item.thumbnail)) || "").slice(0, 400),
    etiquetas: propias.slice(0, 12),
    proyecto,
    dueno: { id: dueno.id, persona: dueno.persona, cargo: dueno.cargo, motivo: rep.motivo },
    integra: "Steve Jobs",
    aportes,
    dream: "Qué queremos: llevar «" + titulo + "» a " + proyecto + " de AdmiraNeXT" + (enCorto ? ". La pieza lo cuenta así: «" + enCorto + "»." : "."),
    plan: [
      "Responsable: " + dueno.persona + " (" + dueno.especialidad + "), porque " + rep.motivo + ".",
      "Opinan: " + aportes.map((a) => a.persona).join(", ") + ". Steve Jobs integra las opiniones y cierra el plan.",
      "Alcance: una prueba pequeña dentro de " + proyecto + ", sin abrir un proyecto nuevo y sin gasto.",
      "Plazo de la primera prueba: una hora de trabajo como máximo para tener algo que enseñar.",
    ],
    hacer: {
      primerPaso: PRIMER_PASO[dueno.id](x),
      pasos: [PRIMER_PASO[dueno.id](x)].concat(aportes.filter((a) => a.id !== dueno.id).map((a) => a.persona + ": " + PRIMER_PASO[a.id](x))).slice(0, 4),
    },
    review: [
      "Cómo sabremos que funciona: alguien que no conoce la idea la entiende en cinco segundos al verla.",
      "Lo revisa " + dueno.persona + " con Carlos antes de seguir; si no convence, se archiva sin coste.",
      "Si funciona, se convierte en misión para un DeepAgent desde «Nuevas Ideas» (botón «Convertir en misión»).",
    ],
    riesgos: riesgos(texto),
    reparto: { puntos: Object.fromEntries(Object.entries(rep.puntos).filter(([, n]) => n > 0)), regla: "palabras clave por especialidad; con #idea+consejero manda la etiqueta; si no está claro, Steve Jobs" },
    estado: "listo",
    motor: "reglas (sin coste)",
    creado: ahora,
    actualizado: ahora,
  };
  if (disparoPieza(item).tipo === "ideaIA") { plan.tipo = "ideaIA"; plan.numero = Number(item.num) || 0; }
  return plan;
}

/** Plan en texto llano (para «Nuevas Ideas» y para enviárselo a un consejero). */
export function planATexto(p, max = 6000) {
  if (!p) return "";
  const L = [];
  L.push("Idea del Stock (" + (p.tipo === "ideaIA" ? "#ideaIA" : "#idea") + "): " + p.titulo);
  if (p.resumen) L.push("De qué va: " + p.resumen);
  L.push("Responsable: " + p.dueno.persona + " (" + p.dueno.cargo + "). Integra: " + p.integra + ".");
  L.push("");
  L.push("DREAM · " + p.dream);
  L.push("PLAN · " + p.plan.join(" "));
  L.push("Cómo lo abordaría cada consejero:");
  for (const a of p.aportes) L.push("- " + a.persona + " (" + a.especialidad + "): " + a.enfoque);
  L.push("DO · Primer paso: " + p.hacer.primerPaso);
  if (p.hacer.pasos.length > 1) L.push("Siguientes: " + p.hacer.pasos.slice(1).join(" · "));
  L.push("REVIEW · " + p.review.join(" "));
  L.push("Riesgos: " + p.riesgos.join(" "));
  if (p.enlace) L.push("Enlace original: " + p.enlace);
  if (p.adjuntos && p.adjuntos.creo && p.adjuntos.creo.length) {
    const m = p.adjuntos.miro || [];
    L.push("Adjuntos (📎 en Ideas del Consejo): tres láminas hechas por " + ((p.adjuntos.consejero && p.adjuntos.consejero.persona) || p.dueno.persona) + " (Sueño, Plan, Hacer)" +
      (m.length ? " y " + (m.length === 1 ? "1 pieza parecida" : m.length + " piezas parecidas") + " del Stock que ha mirado: " + m.map((x) => x.titulo).join(" · ") : "; sin piezas parecidas en el Stock") + ".");
  }
  const t = L.join("\n");
  return t.length > max ? t.slice(0, max - 1) + "…" : t;
}

export function estadoVacio() { return { v: 1, base: [], planes: {}, actualizado: 0 }; }
export function normalizarEstado(raw) {
  let d = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
  const out = estadoVacio();
  if (!d || typeof d !== "object") return out;
  out.base = Array.isArray(d.base) ? d.base.map(String).filter((s) => /^[A-Za-z0-9_-]{4,64}$/.test(s)).slice(0, 5000) : [];
  if (d.baseHecha === true) out.baseHecha = true;
  if (Array.isArray(d.baseManual)) out.baseManual = d.baseManual.map(String).filter((s) => /^[A-Za-z0-9_-]{4,64}$/.test(s)).slice(0, 5000);
  if (d.baseManualHecha === true) out.baseManualHecha = true;
  const planes = d.planes && typeof d.planes === "object" ? d.planes : {};
  for (const [k, p] of Object.entries(planes)) {
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(k) || !p || typeof p !== "object") continue;
    if (!ESTADOS[p.estado]) p.estado = "pendiente";
    out.planes[k] = p;
  }
  out.actualizado = Number(d.actualizado) || 0;
  return out;
}

/**
 * Qué piezas del índice necesitan plan. La primera vez, las ya etiquetadas antes de DESDE pasan a «base» (no disparan
 * solas: el Stock pone «idea» de serie desde noviembre). Después, toda pieza con #idea que no esté en base ni tenga plan
 * dispara una sola vez (también si la etiqueta se añade más tarde a una pieza antigua). → { estado, nuevas:[items] }
 */
export function detectar(estadoIn, items, { desde = DESDE } = {}) {
  const st = normalizarEstado(JSON.parse(JSON.stringify(estadoIn || estadoVacio())));
  const lista = (Array.isArray(items) ? items : []).filter((it) => it && /^[A-Za-z0-9_-]{4,64}$/.test(String(it.id || "")) && disparoPieza(it).idea);
  if (!st.baseHecha) {
    st.base = lista.filter((it) => String(it.createdAt || "") < desde && !disparoPieza(it).consejero && disparoPieza(it).tipo !== "ideaIA").map((it) => String(it.id));
    st.baseHecha = true;
  }
  // Solo a mano: las piezas antiguas (antes de DESDE) que ya llevaban «#idea» escrito a mano, pero no la etiqueta en su
  // lista (p. ej. las de agosto), no estaban en la base de r561. La primera pasada con esta regla las apunta para que no
  // reciban plan hacia atrás. Las que ya tienen plan no se tocan.
  if (!st.baseManualHecha) {
    const bm = new Set(st.baseManual || []);
    for (const it of lista) if (disparoPieza(it).tipo !== "ideaIA" && String(it.createdAt || "") < desde && !st.planes[String(it.id)]) bm.add(String(it.id));
    st.baseManual = [...bm];
    st.baseManualHecha = true;
  }
  const base = new Set([...st.base, ...(st.baseManual || [])]);
  const nuevas = lista.filter((it) => (disparoPieza(it).tipo === "ideaIA" || !base.has(String(it.id))) && (!st.planes[String(it.id)] || st.planes[String(it.id)].estado === "pendiente" || (disparoPieza(it).tipo === "ideaIA" && (st.planes[String(it.id)].tipo !== "ideaIA" || st.planes[String(it.id)].fuenteFirma !== JSON.stringify([it.title, it.comment, it.tags, it.num])))))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  return { estado: st, nuevas };
}

export const MOTIVO_SERIE = "Hecho por la etiqueta «idea» que el Stock pone de serie, no por una etiqueta puesta a mano. Se conserva como referencia.";
/**
 * Planes ya guardados que salieron de la «idea» de serie (p. ej. el de Alvin Ali del 12-dic): no se borran, se marcan
 * con deSerie para que la ventana lo diga. Si la pieza luego recibe una etiqueta a mano, se le quita la marca.
 * Una pieza que ya no está en el índice no se toca. → número de planes cuya marca cambió.
 */
export function marcarDeSerie(estado, items) {
  const porId = new Map((Array.isArray(items) ? items : []).filter((it) => it && it.id).map((it) => [String(it.id), it]));
  let cambios = 0;
  for (const p of Object.values((estado && estado.planes) || {})) {
    const it = porId.get(String(p.stockId));
    if (!it) continue;
    const serie = !disparoPieza(it).idea;
    if (serie && !p.deSerie) { p.deSerie = true; p.motivoSerie = MOTIVO_SERIE; cambios++; }
    else if (!serie && p.deSerie) { delete p.deSerie; delete p.motivoSerie; cambios++; }
  }
  return cambios;
}

/** Lista para la ventana: los planes más recientes primero. */
export function listaPlanes(st) {
  return Object.values((st && st.planes) || {}).sort((a, b) => (Number(b.creado) || 0) - (Number(a.creado) || 0));
}

/** Resumen leíble de un HTML público (og:description o description). */
export function resumenDeHtml(html) {
  const s = String(html || "");
  const m = s.match(/<meta\s+(?:property|name)="og:description"\s+content="([^"]*)"/i) || s.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  if (!m) return "";
  return m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/Follow [^.]{0,80} for [^.]*\.?\s*$/i, "").replace(/\s+/g, " ").trim().slice(0, 1200);
}
/** Solo se lee el enlace de estos sitios (no es un proxy abierto). */
export function enlaceLegible(u) {
  try { const x = new URL(String(u || "")); return x.protocol === "https:" && /(^|\.)(lnkd\.in|linkedin\.com|youtube\.com|youtu\.be)$/i.test(x.hostname); } catch { return false; }
}
