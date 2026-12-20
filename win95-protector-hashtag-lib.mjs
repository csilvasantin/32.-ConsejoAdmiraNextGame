/**
 * Protector de pantalla Win95 · Selector por #hashtag y playlist automática según usuario
 * (Carlos, 19-dic-2026).
 *
 * - Lee el catálogo real del Stock de admira.studio (stock.admira.store/stock/index.json)
 *   y el índice oficial de Xperiencias interactivas de ainimation.studio (www.ainimation.studio/xperiencias/index.json).
 * - Hashtag oficial #admiraDirector: playlist automática de los interactivos de ainimation.studio
 *   (y piezas interactivas / #admiraDirector del Stock autorizadas para el usuario). Es el protector por defecto de Win95.
 * - Filtra hashtags y piezas según el perfil del usuario:
 *     · SuperUsuario: acceso completo a todos los hashtags y contenidos reproducibles.
 *     · Usuario estándar: solo los hashtags y contenidos correspondientes a su organización/usuario y demos públicas (incluyendo #admiraDirector).
 *     · Invitado (pase de demostración): solo los contenidos de su demostración/skin y demos públicas.
 */
export const STOCK_INDEX = "https://stock.admira.store/stock/index.json";
export const AINIMATION_INDEX = "https://www.ainimation.studio/xperiencias/index.json";
export const HASHTAG_DIRECTOR = "admiraDirector";
export const HASHTAG_TODOS = "__todos__";
export const MAX_PLAYLIST = 2500;
export const MAX_HASHTAGS = 400;
export const DURACION_IMAGEN_S = 7;
export const DURACION_INTERACTIVO_S = 25;

const TAGS_PUBLICOS_BASE = Object.freeze([
  "admiradirector",
  "ainimation",
  "win95",
  "admira",
  "admiranext",
  "genero95",
  "windowsmediaplayer",
  "admiramediaplayer",
]);

const TAGS_POR_SKIN = Object.freeze({
  next: ["admira", "admiranext", "win95", "xpaceos", "admiradirector", "ainimation"],
  "pa-netflix": ["portaventura", "portaventuranext", "netflix", "ferrari", "ferrariland"],
  "pa-sony": ["portaventura", "portaventuranext", "sony", "ferrari", "ferrariland"],
  "pa-universal": ["portaventura", "portaventuranext", "universal", "ferrari", "ferrariland"],
  "pa-skydance": ["portaventura", "portaventuranext", "skydance", "ferrari", "ferrariland"],
});

const TAGS_POR_DOMINIO = Object.freeze({
  "admira.com": ["admira", "admiranext", "win95", "xpaceos", "demo-ventiladores", "admiradirector", "ainimation"],
  "portaventura.es": ["portaventura", "portaventuranext", "ferrari", "ferrariland"],
  "portaventuraworld.com": ["portaventura", "portaventuranext", "ferrari", "ferrariland"],
  "alsea.net": ["alsea", "starbucks", "vips", "fosters", "dominos"],
  "alsea.com.mx": ["alsea", "starbucks", "vips", "fosters", "dominos"],
  "starbucks.com": ["starbucks", "starbuckscoffee"],
  "starbucks.es": ["starbucks", "starbuckscoffee"],
  "planeta.es": ["planeta", "planetadelibros"],
});

export function hostOk(hostname) {
  const h = String(hostname || "").toLowerCase();
  return (
    h === "api.admira.store" ||
    h === "admira.store" ||
    h === "stock.admira.store" ||
    h === "admira.tv" ||
    h === "www.admira.tv" ||
    h === "admira.studio" ||
    h === "www.admira.studio" ||
    h === "ainimation.studio" ||
    h === "www.ainimation.studio" ||
    h === "ainimation.pages.dev" ||
    /\.admira\.(store|tv|studio)$/.test(h) ||
    /\.ainimation\.studio$/.test(h)
  );
}

export function urlPublica(u) {
  if (typeof u !== "string" || !u) return "";
  try {
    const x = new URL(u);
    if (x.protocol !== "https:") return "";
    if (!hostOk(x.hostname)) return "";
    return x.toString();
  } catch {
    return "";
  }
}

/** Espejo oficial de Cloudflare Pages para ainimation.studio (respaldo si el dominio custom sufre bloqueo temporal de IP). */
export function urlEspejoAinimation(u) {
  if (typeof u !== "string" || !u) return "";
  try {
    const x = new URL(u);
    if (x.protocol !== "https:") return "";
    const h = x.hostname.toLowerCase();
    if (h !== "ainimation.studio" && h !== "www.ainimation.studio") return "";
    x.hostname = "ainimation.pages.dev";
    return x.toString();
  } catch {
    return "";
  }
}

/**
 * Escenas reales de Admira Director para las Xperiencias multi-escena de ainimation.studio.
 * Fuente: xperiencias/<slug>/plan.json (markers) y secciones reales de cada Xperiencia.
 */
export const ESCENAS_ADMIRA_DIRECTOR = Object.freeze({
  "kiosko-pedido": Object.freeze([
    Object.freeze({ id: "attract", marcador: "ATRACCION", titulo: "Atracción / Bienvenida", paso: 1, duracion: 4 }),
    Object.freeze({ id: "menu", marcador: "CATEGORIAS", titulo: "Carta / Compra", paso: 2, duracion: 5 }),
    Object.freeze({ id: "item", marcador: "PRODUCTO", titulo: "Personalización de bebida", paso: 3, duracion: 7 }),
    Object.freeze({ id: "cart", marcador: "CARRITO", titulo: "Carrito", paso: 4, duracion: 5 }),
    Object.freeze({ id: "name", marcador: "NOMBRE", titulo: "Nombre del cliente", paso: 5, duracion: 5 }),
    Object.freeze({ id: "pay", marcador: "PAGO", titulo: "Pago simulado", paso: 6, duracion: 5 }),
    Object.freeze({ id: "done", marcador: "NUMERO", titulo: "Agradecimiento / Pedido listo", paso: 7, duracion: 7 }),
  ]),
  "toca-y-elige": Object.freeze([
    Object.freeze({ id: "INICIO", marcador: "INICIO", titulo: "Atracción · Toca una opción", paso: 1, duracion: 7 }),
    Object.freeze({ id: "OFERTAS", marcador: "OFERTAS", titulo: "Ofertas", paso: 2, duracion: 6 }),
    Object.freeze({ id: "NOVEDADES", marcador: "NOVEDADES", titulo: "Novedades", paso: 3, duracion: 6 }),
    Object.freeze({ id: "LLEGAR", marcador: "LLEGAR", titulo: "Cómo llegar", paso: 4, duracion: 6 }),
  ]),
  "admira-en-3-pasos": Object.freeze([
    Object.freeze({ id: "INICIO", marcador: "INICIO", titulo: "Portada · Admira en 3 pasos", paso: 1, duracion: 4 }),
    Object.freeze({ id: "PASO1", marcador: "PASO1", titulo: "Paso 1 · Escenario", paso: 2, duracion: 6 }),
    Object.freeze({ id: "PASO2", marcador: "PASO2", titulo: "Paso 2 · Partitura", paso: 3, duracion: 6 }),
    Object.freeze({ id: "PASO3", marcador: "PASO3", titulo: "Paso 3 · Reglas", paso: 4, duracion: 6 }),
  ]),
  "walkman": Object.freeze([
    Object.freeze({ id: "PARADO", marcador: "PARADO", titulo: "Reposo (Parado)", paso: 1, duracion: 5 }),
    Object.freeze({ id: "PLAY", marcador: "PLAY", titulo: "Reproducción (Play)", paso: 2, duracion: 20 }),
  ]),
});

export function slugXperiencia(item) {
  if (!item || typeof item !== "object") return "";
  const id = String(item.id || "").trim().toLowerCase();
  if (id.startsWith("ainimation-")) return id.slice("ainimation-".length);
  const u = String(item.url || "").trim().toLowerCase();
  const m = u.match(/\/xperiencias\/([a-z0-9-]+)(?:\/|$|\?)/i);
  return m ? m[1] : "";
}

export function escenasDeInteractivo(item) {
  if (!item || typeof item !== "object") return [];
  if (Array.isArray(item.escenas) && item.escenas.length) {
    return item.escenas.map((e, idx) => ({
      id: String(e.id || e.marcador || idx + 1),
      marcador: String(e.marcador || e.id || "").toUpperCase(),
      titulo: String(e.titulo || e.label || e.id || "Escena " + (idx + 1)),
      paso: Number(e.paso) || idx + 1,
      duracion: Math.max(2, Number(e.duracion) || 5),
    }));
  }
  const slug = slugXperiencia(item);
  const base = slug && ESCENAS_ADMIRA_DIRECTOR[slug];
  return base ? base.map((e) => ({ ...e })) : [];
}

export function urlInteractivoProtector(rawUrl, { screensaver = true, demo = "auto", escena = "" } = {}) {
  if (typeof rawUrl !== "string" || !rawUrl) return "";
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:") return rawUrl;
    const h = u.hostname.toLowerCase();
    const esAinim = h === "ainimation.studio" || h === "www.ainimation.studio" || h === "ainimation.pages.dev";
    if (!esAinim) return u.toString();
    if (screensaver) u.searchParams.set("screensaver", "1");
    if (demo) u.searchParams.set("demo", String(demo));
    if (escena) u.searchParams.set("escena", String(escena));
    return u.toString();
  } catch {
    return rawUrl;
  }
}


/** Clave comparable sin tildes ni # inicial (minúsculas). */
export function claveHashtag(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return "";
  if (s === HASHTAG_TODOS || s.toLowerCase() === "todos" || s === "*") return HASHTAG_TODOS;
  return s
    .replace(/^#+/, "")
    .trim()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

/** Hashtag limpio para mostrar y guardar (sin # inicial; conserva #admiraDirector con su capitalización oficial). */
export function normalizarHashtag(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return "";
  if (s === HASHTAG_TODOS || s.toLowerCase() === "todos" || s === "*") return HASHTAG_TODOS;
  const limpio = s.replace(/^#+/, "").trim().replace(/[\r\n\t]+/g, " ").slice(0, 64);
  if (!limpio) return "";
  if (limpio.toLowerCase() === "admiradirector") return HASHTAG_DIRECTOR;
  return limpio.toLowerCase();
}

/** Tipo visual reproducible: "video" | "image" | "interactive" | "". */
export function tipoVisual(item) {
  if (!item || typeof item !== "object") return "";
  const url = urlPublica(item.url);
  if (!url) return "";
  const t = String(item.type || item.tipo || "").toLowerCase();
  const mime = String(item.mime || "").toLowerCase();
  const ext = String(item.ext || "").toLowerCase();
  if (t === "video" || mime.startsWith("video/") || /^(mp4|webm|mov|m4v)$/.test(ext)) return "video";
  if (t === "image" || mime.startsWith("image/") || /^(png|jpe?g|webp|gif)$/.test(ext)) return "image";
  if (t === "interactive" || t === "interactivo" || mime === "text/html" || ext === "html" || ext === "htm") return "interactive";
  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) return "video";
  if (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(url)) return "image";
  if (/ainimation\.studio\/xperiencias\//i.test(url) || /\.(html|htm)(\?|$)/i.test(url)) return "interactive";
  return "";
}

export function esPiezaReproducible(item) {
  if (!tipoVisual(item)) return false;
  if (item && item.validacion && item.validacion.ok === false) return false;
  return true;
}

/** ¿Esta pieza pertenece a la playlist oficial #admiraDirector (interactivos de ainimation.studio / Admira Director)? */
export function esPiezaAdmiraDirector(item) {
  if (!esPiezaReproducible(item)) return false;
  const tipo = tipoVisual(item);
  const src = String((item && item.source) || "").toLowerCase();
  const motor = String((item && item.motor) || "").toLowerCase();
  const url = String((item && item.url) || "").toLowerCase();
  if (tipo === "interactive") return true;
  if (src === "ainimation" || url.includes("ainimation.studio/xperiencias/") || motor.includes("ainimation")) return true;
  return false;
}

/** Convierte el índice JSON de www.ainimation.studio/xperiencias/index.json en piezas reproducibles. */
export function normalizarXperienciasAinimation(data) {
  const arr = Array.isArray(data)
    ? data
    : Array.isArray(data && data.xperiencias)
    ? data.xperiencias
    : [];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const x = arr[i];
    if (!x || typeof x !== "object") continue;
    const slug = String(x.slug || "").trim();
    const rawUrl = x.url || (slug ? `https://www.ainimation.studio/xperiencias/${slug}/` : "");
    const url = urlPublica(rawUrl);
    if (!url) continue;
    const title = String(x.title || x.titulo || x.nombre || slug || "Xperiencia ainimation.studio").trim();
    const blurb = String(x.blurb || x.descripcion || "").trim();
    const dur = Number(x.duracion || x.duration);
    out.push({
      id: "ainimation-" + (slug || String(i + 1)),
      num: 900000 - i,
      type: "interactive",
      source: "ainimation",
      motor: "AInimation Studio",
      title,
      comment: blurb,
      url,
      mime: "text/html",
      ext: "html",
      duracion: Number.isFinite(dur) && dur >= 10 ? Math.round(dur) : (slug === "kiosko-pedido" ? 45 : DURACION_INTERACTIVO_S),
      escenas: escenasDeInteractivo({ id: "ainimation-" + slug, url }),
      tags: [HASHTAG_DIRECTOR, "ainimation", "interactivo", "xperiencia"],
    });
  }
  return out;
}

function canonUrl(u) {
  return String(u || "").trim().replace(/\?.*$/, "").replace(/\/+$/, "").toLowerCase();
}

/**
 * Combina las Xperiencias oficiales de ainimation.studio con el catálogo de Stock,
 * deduplicando por URL para no repetir piezas publicadas en ambos sitios.
 */
export function combinarCatalogos(stockItems, ainimationItems) {
  const out = [];
  const vistos = new Set();
  const push = (it) => {
    if (!it || typeof it !== "object") return;
    const u = urlPublica(it.url);
    if (!u) return;
    const k = canonUrl(u);
    if (vistos.has(k)) return;
    vistos.add(k);
    out.push(it);
  };
  if (Array.isArray(ainimationItems)) {
    for (const it of ainimationItems) push(it);
  }
  if (Array.isArray(stockItems)) {
    for (const it of stockItems) push(it);
  }
  return out;
}

/** Lista de hashtags únicos de una pieza (de item.tags y #etiquetas en título/comentario). */
export function hashtagsDeItem(item) {
  if (!item || typeof item !== "object") return [];
  const out = [];
  const vistos = new Set();
  const add = (raw) => {
    const tag = normalizarHashtag(raw);
    const clave = claveHashtag(tag);
    if (!clave || clave === HASHTAG_TODOS || vistos.has(clave)) return;
    vistos.add(clave);
    out.push(tag);
  };
  if (Array.isArray(item.tags)) {
    for (const t of item.tags) add(t);
  }
  const texto = `${item.title || ""} ${item.comment || ""}`;
  for (const m of texto.matchAll(/#([A-Za-z0-9_áéíóúüñÁÉÍÓÚÜÑ:-]+)/g)) {
    add(m[1]);
  }
  return out;
}

/** Hashtags efectivos de una pieza ya autorizada (añade #admiraDirector a los interactivos). */
function hashtagsEfectivos(item) {
  const base = hashtagsDeItem(item);
  if (esPiezaAdmiraDirector(item) && !base.some((t) => claveHashtag(t) === "admiradirector")) {
    return [HASHTAG_DIRECTOR, ...base];
  }
  return base;
}

/**
 * Resuelve el perfil de acceso del usuario para el protector de pantalla.
 * Nunca incluye el email en el objeto devuelto.
 */
export function resolverAccesoUsuario({
  email = "",
  superusers = [],
  tipoSesion = "persona",
  skin = "",
} = {}) {
  const e = String(email || "").trim().toLowerCase();
  const supers = new Set(
    (Array.isArray(superusers) ? superusers : []).map((x) => String(x || "").trim().toLowerCase()).filter(Boolean)
  );
  const tipo = String(tipoSesion || "persona").trim().toLowerCase();

  if (tipo === "dispositivo" || tipo === "kiosco" || (e && supers.has(e))) {
    return {
      rol: "superuser",
      esSuperUsuario: true,
      alcance: "todos",
      etiqueta: "SuperUsuario · acceso a todos los contenidos",
      tagsPermitidos: null,
      usuarioClave: "",
    };
  }

  if (tipo === "invitado") {
    const sk = String(skin || "").trim().toLowerCase();
    const permitidos = new Set([...TAGS_PUBLICOS_BASE, ...(TAGS_POR_SKIN[sk] || [])]);
    return {
      rol: "invitado",
      esSuperUsuario: false,
      alcance: sk ? `demo:${sk}` : "demo",
      etiqueta: "Invitado · contenidos de esta demostración",
      tagsPermitidos: [...permitidos],
      usuarioClave: "",
    };
  }

  const permitidos = new Set(TAGS_PUBLICOS_BASE);
  let usuarioClave = "";
  if (e.includes("@")) {
    const [local, dominio] = e.split("@");
    const domTags = TAGS_POR_DOMINIO[dominio];
    if (domTags) {
      for (const t of domTags) permitidos.add(t);
    } else if (dominio) {
      const raiz = dominio.split(".")[0];
      if (raiz && !/^(gmail|hotmail|outlook|yahoo|icloud|proton|live|me)$/.test(raiz)) {
        permitidos.add(raiz);
      }
    }
    const handle = String(local || "").replace(/[^a-z0-9-]/g, "");
    if (handle.length >= 3) {
      usuarioClave = handle;
      permitidos.add(handle);
    }
  }
  return {
    rol: "usuario",
    esSuperUsuario: false,
    alcance: "usuario",
    etiqueta: "Usuario · contenidos autorizados",
    tagsPermitidos: [...permitidos],
    usuarioClave,
  };
}

export function itemPermitidoParaUsuario(item, perfil) {
  if (!esPiezaReproducible(item)) return false;
  if (!perfil || perfil.esSuperUsuario) return true;
  const permitidos = new Set((perfil.tagsPermitidos || []).map(claveHashtag).filter(Boolean));
  if (!permitidos.size) return false;
  // Usa los hashtags explícitos del ítem (no añade #admiraDirector antes de comprobar permisos de cliente).
  const tagsItem = hashtagsDeItem(item).map(claveHashtag);
  for (const t of tagsItem) {
    if (permitidos.has(t)) return true;
  }
  if (perfil.usuarioClave && item.pedidoPor) {
    const pedido = claveHashtag(item.pedidoPor);
    if (pedido && pedido.includes(perfil.usuarioClave)) return true;
  }
  return false;
}

export function filtrarCatalogoPorUsuario(items, perfil) {
  if (!Array.isArray(items)) return [];
  return items.filter((it) => itemPermitidoParaUsuario(it, perfil));
}

function ordenPieza(a, b) {
  const na = Number(a && a.num) || 0;
  const nb = Number(b && b.num) || 0;
  if (nb !== na) return nb - na;
  const ta = Date.parse((a && a.createdAt) || "") || 0;
  const tb = Date.parse((b && b.createdAt) || "") || 0;
  return tb - ta;
}

function duracionPieza(item, tipo) {
  const d = Number(item && (item.duracion || (item.validacion && item.validacion.duracion)));
  if (Number.isFinite(d) && d > 0) return Math.round(d);
  if (tipo === "interactive") return slugXperiencia(item) === "kiosko-pedido" ? 45 : DURACION_INTERACTIVO_S;
  return tipo === "image" ? DURACION_IMAGEN_S : 0;
}

function posterDe(item, tipo, url) {
  const p = urlPublica(item && (item.thumbnail || item.poster));
  if (p) return p;
  return tipo === "image" ? url : "";
}

/**
 * Lista los hashtags disponibles para el usuario.
 * #admiraDirector aparece siempre destacado en primer lugar cuando el usuario tiene interactivos visibles.
 */
export function listarHashtags(items, perfil, { limite = MAX_HASHTAGS } = {}) {
  const visibles = filtrarCatalogoPorUsuario(items, perfil);
  const permitidosSet =
    perfil && !perfil.esSuperUsuario && Array.isArray(perfil.tagsPermitidos)
      ? new Set(perfil.tagsPermitidos.map(claveHashtag).filter(Boolean))
      : null;

  const mapa = new Map();
  for (const it of visibles) {
    const tipo = tipoVisual(it);
    const url = urlPublica(it.url);
    const thumb = posterDe(it, tipo, url);
    for (const tag of hashtagsEfectivos(it)) {
      const clave = claveHashtag(tag);
      if (!clave) continue;
      if (permitidosSet && !permitidosSet.has(clave)) continue;
      let acc = mapa.get(clave);
      if (!acc) {
        acc = {
          tag,
          clave,
          label: "#" + tag,
          total: 0,
          videos: 0,
          imagenes: 0,
          interactivos: 0,
          thumb: thumb || "",
          destacado: clave === "admiradirector",
        };
        mapa.set(clave, acc);
      }
      acc.total += 1;
      if (tipo === "video") acc.videos += 1;
      else if (tipo === "image") acc.imagenes += 1;
      else if (tipo === "interactive") acc.interactivos += 1;
      if (!acc.thumb && thumb) acc.thumb = thumb;
    }
  }

  return [...mapa.values()]
    .sort((a, b) => {
      if (a.destacado !== b.destacado) return a.destacado ? -1 : 1;
      return b.total - a.total || a.tag.localeCompare(b.tag, "es");
    })
    .slice(0, Math.max(1, Number(limite) || MAX_HASHTAGS))
    .map(({ clave, ...rest }) => rest);
}

/**
 * Genera automáticamente la playlist del protector para el hashtag elegido,
 * respetando siempre los permisos del usuario.
 */
export function construirPlaylist(items, hashtagRaw, perfil, { limite = MAX_PLAYLIST } = {}) {
  const visibles = filtrarCatalogoPorUsuario(items, perfil);
  const hashtag = normalizarHashtag(hashtagRaw);
  const clave = claveHashtag(hashtag);
  const esTodos = !clave || clave === HASHTAG_TODOS;

  let filtrados;
  if (esTodos) {
    filtrados = visibles.slice();
  } else {
    if (perfil && !perfil.esSuperUsuario && Array.isArray(perfil.tagsPermitidos)) {
      const permitidosSet = new Set(perfil.tagsPermitidos.map(claveHashtag).filter(Boolean));
      if (!permitidosSet.has(clave)) {
        return {
          hashtag,
          label: "#" + hashtag,
          total: 0,
          totalDisponible: 0,
          videos: 0,
          imagenes: 0,
          interactivos: 0,
          duracionTotal: 0,
          autorizado: false,
          items: [],
        };
      }
    }
    filtrados = visibles.filter((it) => hashtagsEfectivos(it).some((t) => claveHashtag(t) === clave));
  }

  filtrados.sort(ordenPieza);

  const tope = Math.max(1, Math.min(3000, Number(limite) || MAX_PLAYLIST));
  const vistos = new Set();
  const out = [];
  let videos = 0;
  let imagenes = 0;
  let interactivos = 0;
  let duracionTotal = 0;

  for (const it of filtrados) {
    const url = urlPublica(it.url);
    const id = String(it.id || url);
    const cUrl = canonUrl(url);
    if (!url || vistos.has(id) || vistos.has(cUrl)) continue;
    vistos.add(id);
    vistos.add(cUrl);
    const tipo = tipoVisual(it);
    const duracion = duracionPieza(it, tipo);
    if (tipo === "video") videos += 1;
    else if (tipo === "image") imagenes += 1;
    else if (tipo === "interactive") interactivos += 1;
    duracionTotal += duracion;
    out.push({
      id,
      num: Number(it.num) || 0,
      titulo: String(it.title || it.comment || "Pieza de admira.studio").trim().slice(0, 140),
      tipo,
      url,
      poster: posterDe(it, tipo, url),
      duracion,
      hashtags: hashtagsEfectivos(it).slice(0, 12),
      escenas: tipo === "interactive" ? escenasDeInteractivo(it) : [],
    });
    if (out.length >= tope) break;
  }

  return {
    hashtag: esTodos ? HASHTAG_TODOS : hashtag,
    label: esTodos ? "Todos los contenidos" : "#" + hashtag,
    total: out.length,
    totalDisponible: filtrados.length,
    videos,
    imagenes,
    interactivos,
    duracionTotal,
    autorizado: true,
    items: out,
  };
}