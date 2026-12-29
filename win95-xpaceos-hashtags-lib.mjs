/**
 * Hashtags de la playlist de los players de Planeta (Carlos, 29-12-2026 13:34).
 * El player acepta tag-<hashtag> (playlist alternativa completa) y tag- (quitarlo).
 * Quién ve qué lo decide el servidor: superusuario, todos; el resto, solo los de su proyecto.
 */
export const ALIAS_TAG = Object.freeze({music:"musica",muscia:"musica",technology:"tecnologia",tech:"tecnologia",business:"negocio",creativity:"creatividad",ai:"ia",gaming:"videojuego",videojuegos:"videojuego",robotics:"robotica",historias:"historia",bebida:"bebidas",canciones:"cancion",robot:"robots",comics:"comic",curiosidad:"curiosidades",oferta:"ofertas",artistas:"artista",pelicula:"peliculas",personaje:"personajes",herramienta:"herramientas","admira-media-player":"admiramediaplayer","admira media player":"admiramediaplayer",admirador:"admiramediaplayer",callaofnac:"fnaccallao",callaopalacioprensa:"palacioprensacallao",callaotaquillaoeste:"palacioprensacallao",callaotaquillaeste:"palacioprensacallao"});
const MEDIOS = ["video", "animation", "image", "digital-twin", "audio", "music", "locucion", "interactive"];
// Marcas internas del Stock que no son playlists.
const TECNICO = /^(?:(?:par|sync-history|telegram)-.*|good|best|better|formato-alterno|formato-original|adaptar-ambos|pendiente|pedido)$/;

/** Misma normalización que canonicalPlayTag() de canal.html. */
export function tagPlayer(v) {
  const t = String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/^#/, "").replace(/\s+/g, "-");
  return Object.hasOwn(ALIAS_TAG, t) ? ALIAS_TAG[t] : t;
}
/** Solo lo que canal.html enruta a su despachador confirmado, y un único hashtag. */
export const tagValido = (t) => typeof t === "string" && /^[a-z0-9][a-z0-9_-]{0,59}$/.test(t);

/** Hashtag activo que informa el player. */
export function tagActivo(pl) {
  if (!pl) return "";
  const n = String(pl.name || "");
  const t = tagPlayer(pl.requestedTag || pl.tagEmpty || (n.startsWith("#") ? n : ""));
  return /^[a-z0-9_,+-]{1,120}$/.test(t) ? t : "";
}

/** [{ tag, n }] de las piezas que el player puede emitir. */
export function catalogoHashtags(items) {
  const c = new Map();
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || !it.url || it.oculto || !MEDIOS.includes(it.type) || !Array.isArray(it.tags) || it.tags.includes("formato-alterno")) continue;
    for (const t of new Set(it.tags.map(tagPlayer))) if (tagValido(t) && !TECNICO.test(t)) c.set(t, (c.get(t) || 0) + 1);
  }
  return [...c].map(([tag, n]) => ({ tag, n })).sort((a, b) => b.n - a.n || (a.tag < b.tag ? -1 : 1));
}

// Proyectos por dominio de correo, los mismos clientes que el protector de Win95. «x-*» incluye los subhashtags.
const PA = { proyecto: "PortAventura", tags: ["portaventura", "portaventuranext", "ferrari", "ferrariland"] };
const ALSEA = { proyecto: "Alsea", tags: ["alsea", "alsea-*", "starbucks", "starbucks-*", "vips", "fosters", "dominos"] };
const SBX = { proyecto: "Starbucks", tags: ["starbucks", "starbucks-*", "starbuckscoffee"] };
export const PROYECTOS_DOMINIO = Object.freeze({
  "admira.com": { proyecto: "AdmiraNeXT", tags: ["admira", "admiranext", "win95", "xpaceos", "demo-ventiladores", "ainimation"] },
  "portaventura.es": PA, "portaventuraworld.com": PA, "alsea.net": ALSEA, "alsea.com.mx": ALSEA, "starbucks.com": SBX, "starbucks.es": SBX,
  "planeta.es": { proyecto: "Planeta", tags: ["planeta", "planetadelibros"] },
});

/**
 * Perfil de acceso. clave = correo verificado o "pc-0N". asignaciones = mapa del servidor { clave: { proyecto, tags } }.
 * Sin proyecto resuelto no hay hashtags.
 */
export function perfilHashtags({ superusuario = false, clave = "", asignaciones = null }) {
  if (superusuario) return { superusuario: true, proyecto: "", reglas: null };
  const k = String(clave || "").toLowerCase();
  const dom = k.includes("@") ? k.split("@")[1] : "";
  const a = (k && asignaciones && Object.hasOwn(asignaciones, k) && asignaciones[k]) || (dom && Object.hasOwn(PROYECTOS_DOMINIO, dom) && PROYECTOS_DOMINIO[dom]) || null;
  const reglas = a && Array.isArray(a.tags) ? a.tags.map((t) => (String(t).endsWith("-*") ? tagPlayer(String(t).slice(0, -1)) + "*" : tagPlayer(t))).filter((t) => tagValido(t) || /^[a-z0-9][a-z0-9_-]*-\*$/.test(t)) : [];
  return { superusuario: false, proyecto: reglas.length ? String(a.proyecto || "").slice(0, 60) : "", reglas };
}
export function hashtagsPermitidos(catalogo, perfil) {
  if (perfil.superusuario) return catalogo;
  const r = perfil.reglas || [];
  return catalogo.filter(({ tag }) => r.some((x) => (x.endsWith("*") ? tag.startsWith(x.slice(0, -1)) : tag === x)));
}
