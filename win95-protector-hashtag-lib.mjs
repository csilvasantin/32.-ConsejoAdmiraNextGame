/**
 * Protector de pantalla Win95 · Selector por #hashtag y playlist automática según usuario
 * (Carlos, 19-dic-2026).
 *
 * - Lee el catálogo real del Stock de admira.studio (stock.admira.store/stock/index.json).
 * - Filtra hashtags y piezas según el perfil del usuario:
 *     · SuperUsuario: acceso completo a todos los hashtags y contenidos reproducibles.
 *     · Usuario estándar: solo los hashtags y contenidos correspondientes a su organización/usuario y demos públicas.
 *     · Invitado (pase de demostración): solo los contenidos de su demostración/skin y demos públicas.
 * - Al elegir un hashtag construye automáticamente la playlist del protector (vídeos e imágenes válidos en bucle).
 */
export const STOCK_INDEX = "https://stock.admira.store/stock/index.json";
export const HASHTAG_TODOS = "__todos__";
export const MAX_PLAYLIST = 60;
export const MAX_HASHTAGS = 400;
export const DURACION_IMAGEN_S = 7;

const TAGS_PUBLICOS_BASE = Object.freeze([
  "win95",
  "admira",
  "admiranext",
  "genero95",
  "windowsmediaplayer",
  "admiramediaplayer",
]);

const TAGS_POR_SKIN = Object.freeze({
  next: ["admira", "admiranext", "win95", "xpaceos"],
  "pa-netflix": ["portaventura", "portaventuranext", "netflix", "ferrari", "ferrariland"],
  "pa-sony": ["portaventura", "portaventuranext", "sony", "ferrari", "ferrariland"],
  "pa-universal": ["portaventura", "portaventuranext", "universal", "ferrari", "ferrariland"],
  "pa-skydance": ["portaventura", "portaventuranext", "skydance", "ferrari", "ferrariland"],
});

const TAGS_POR_DOMINIO = Object.freeze({
  "admira.com": ["admira", "admiranext", "win95", "xpaceos", "demo-ventiladores"],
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
    /\.admira\.(store|tv|studio)$/.test(h)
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

/** Hashtag limpio para mostrar y guardar (sin # inicial, conservando tildes/guiones legibles). */
export function normalizarHashtag(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return "";
  if (s === HASHTAG_TODOS || s.toLowerCase() === "todos" || s === "*") return HASHTAG_TODOS;
  const limpio = s.replace(/^#+/, "").trim().replace(/[\r\n\t]+/g, " ").slice(0, 64);
  if (!limpio) return "";
  return limpio.toLowerCase();
}

/** Tipo visual reproducible: "video" | "image" | "". */
export function tipoVisual(item) {
  if (!item || typeof item !== "object") return "";
  const url = urlPublica(item.url);
  if (!url) return "";
  const t = String(item.type || item.tipo || "").toLowerCase();
  const mime = String(item.mime || "").toLowerCase();
  const ext = String(item.ext || "").toLowerCase();
  if (t === "video" || mime.startsWith("video/") || /^(mp4|webm|mov|m4v)$/.test(ext)) return "video";
  if (t === "image" || mime.startsWith("image/") || /^(png|jpe?g|webp|gif)$/.test(ext)) return "image";
  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) return "video";
  if (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(url)) return "image";
  return "";
}

export function esPiezaReproducible(item) {
  if (!tipoVisual(item)) return false;
  if (item && item.validacion && item.validacion.ok === false) return false;
  return true;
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

  // Usuario estándar autenticado (no SuperUsuario)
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
  return tipo === "image" ? DURACION_IMAGEN_S : 0;
}

function posterDe(item, tipo, url) {
  const p = urlPublica(item && (item.thumbnail || item.poster));
  if (p) return p;
  return tipo === "image" ? url : "";
}

/**
 * Lista los hashtags disponibles para el usuario ordenados por número de piezas reproducibles.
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
    for (const tag of hashtagsDeItem(it)) {
      const clave = claveHashtag(tag);
      if (!clave) continue;
      if (permitidosSet && !permitidosSet.has(clave)) continue;
      let acc = mapa.get(clave);
      if (!acc) {
        acc = { tag, clave, label: "#" + tag, total: 0, videos: 0, imagenes: 0, thumb: thumb || "" };
        mapa.set(clave, acc);
      }
      acc.total += 1;
      if (tipo === "video") acc.videos += 1;
      else if (tipo === "image") acc.imagenes += 1;
      if (!acc.thumb && thumb) acc.thumb = thumb;
    }
  }

  return [...mapa.values()]
    .sort((a, b) => b.total - a.total || a.tag.localeCompare(b.tag, "es"))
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
    // Si un usuario no-SuperUsuario pide un hashtag fuera de su alcance, devuelve playlist vacía.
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
          duracionTotal: 0,
          autorizado: false,
          items: [],
        };
      }
    }
    filtrados = visibles.filter((it) => hashtagsDeItem(it).some((t) => claveHashtag(t) === clave));
  }

  filtrados.sort(ordenPieza);

  const tope = Math.max(1, Math.min(200, Number(limite) || MAX_PLAYLIST));
  const vistos = new Set();
  const out = [];
  let videos = 0;
  let imagenes = 0;
  let duracionTotal = 0;

  for (const it of filtrados) {
    const url = urlPublica(it.url);
    const id = String(it.id || url);
    if (!url || vistos.has(id) || vistos.has(url)) continue;
    vistos.add(id);
    vistos.add(url);
    const tipo = tipoVisual(it);
    const duracion = duracionPieza(it, tipo);
    if (tipo === "video") videos += 1;
    else if (tipo === "image") imagenes += 1;
    duracionTotal += duracion;
    out.push({
      id,
      num: Number(it.num) || 0,
      titulo: String(it.title || it.comment || "Pieza de admira.studio").trim().slice(0, 140),
      tipo,
      url,
      poster: posterDe(it, tipo, url),
      duracion,
      hashtags: hashtagsDeItem(it).slice(0, 12),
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
    duracionTotal,
    autorizado: true,
    items: out,
  };
}
