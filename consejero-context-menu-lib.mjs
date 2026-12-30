/**
 * consejero-context-menu-lib.mjs — Lógica pura del menú contextual (botón derecho)
 * sobre consejeros de AdmiraNeXT (Home, /consejeros/ y Win95).
 *
 * Reglas permanentes:
 * - Solo los consejeros activos con ficha real en /consejero.html?p=<slug> abren menú.
 * - Las sillas vacantes nunca abren fichas inexistentes.
 * - Regla estricta de género en voz: Mira Murati es la única mujer (voz femenina);
 *   todos los demás consejeros son hombres (solo voz masculina; si no hay, solo texto).
 */

export const CONSEJEROS_CATALOGO = [
  { persona: "Steve Jobs",     nombreCorto: "Jobs",      slug: "steve-jobs",     role: "CEO", gen: "leyendas",  side: "racional", genero: "m", web: "", webLabel: "" },
  { persona: "Steve Wozniak",  nombreCorto: "Woz",       slug: "steve-wozniak",  role: "CTO", gen: "leyendas",  side: "racional", genero: "m", web: "", webLabel: "" },
  { persona: "Warren Buffett", nombreCorto: "Buffett",   slug: "warren-buffett", role: "CFO", gen: "leyendas",  side: "racional", genero: "m", web: "", webLabel: "" },
  { persona: "Walt Disney",    nombreCorto: "Walt",      slug: "walt-disney",    role: "CCO", gen: "leyendas",  side: "creativo", genero: "m", web: "", webLabel: "" },
  { persona: "Dieter Rams",    nombreCorto: "Rams",      slug: "dieter-rams",    role: "CDO", gen: "leyendas",  side: "creativo", genero: "m", web: "", webLabel: "" },
  { persona: "George Lucas",   nombreCorto: "Lucas",     slug: "george-lucas",   role: "CSO", gen: "leyendas",  side: "creativo", genero: "m", web: "", webLabel: "" },
  { persona: "Elon Musk",      nombreCorto: "Elon",      slug: "elon-musk",      role: "CEO", gen: "coetaneos", side: "racional", genero: "m", web: "", webLabel: "" },
  { persona: "Jensen Huang",   nombreCorto: "Jensen",    slug: "jensen-huang",   role: "CTO", gen: "coetaneos", side: "racional", genero: "m", web: "", webLabel: "" },
  { persona: "Mira Murati",    nombreCorto: "Mira",      slug: "mira-murati",    role: "COO", gen: "coetaneos", side: "racional", genero: "f", web: "", webLabel: "" },
  { persona: "John Lasseter",  nombreCorto: "Lasseter",  slug: "john-lasseter",  role: "CCO", gen: "coetaneos", side: "creativo", genero: "m", web: "", webLabel: "" },
  { persona: "Jony Ive",       nombreCorto: "Jony Ive",  slug: "jony-ive",       role: "CDO", gen: "coetaneos", side: "creativo", genero: "m", web: "", webLabel: "" },
  { persona: "Carlos Silva",   nombreCorto: "Carlos",    slug: "carlos-silva",   role: "CXO", gen: "coetaneos", side: "creativo", genero: "m", web: "https://www.carlossilva.info/", webLabel: "carlossilva.info" },
  { persona: "Ryan Reynolds",  nombreCorto: "Ryan",      slug: "ryan-reynolds",  role: "CSO", gen: "coetaneos", side: "creativo", genero: "m", web: "", webLabel: "" },
];

const ALIAS_A_SLUG = {
  "steve-jobs": "steve-jobs", "jobs": "steve-jobs", "stevejobs": "steve-jobs",
  "steve-wozniak": "steve-wozniak", "wozniak": "steve-wozniak", "woz": "steve-wozniak", "stevewozniak": "steve-wozniak",
  "warren-buffett": "warren-buffett", "buffett": "warren-buffett", "warren": "warren-buffett",
  "walt-disney": "walt-disney", "disney": "walt-disney", "walt": "walt-disney", "waltdisney": "walt-disney",
  "dieter-rams": "dieter-rams", "rams": "dieter-rams", "dieter": "dieter-rams",
  "george-lucas": "george-lucas", "lucas": "george-lucas", "georgelucas": "george-lucas",
  "elon-musk": "elon-musk", "musk": "elon-musk", "elon": "elon-musk", "elonmusk": "elon-musk",
  "jensen-huang": "jensen-huang", "huang": "jensen-huang", "jensen": "jensen-huang", "jensenhuang": "jensen-huang",
  "mira-murati": "mira-murati", "murati": "mira-murati", "mira": "mira-murati", "trinity": "mira-murati", "miramurati": "mira-murati",
  "john-lasseter": "john-lasseter", "lasseter": "john-lasseter", "johnlasseter": "john-lasseter",
  "jony-ive": "jony-ive", "ive": "jony-ive", "jony": "jony-ive", "jonyive": "jony-ive",
  "carlos-silva": "carlos-silva", "carlos": "carlos-silva", "silva": "carlos-silva", "carlossilva": "carlos-silva", "carlos-silva-santin": "carlos-silva",
  "ryan-reynolds": "ryan-reynolds", "reynolds": "ryan-reynolds", "ryan": "ryan-reynolds", "ryanreynolds": "ryan-reynolds",
};

const POR_SLUG = Object.fromEntries(CONSEJEROS_CATALOGO.map((c) => [c.slug, c]));

export const VACANTES_BLOQUEADAS = new Set([
  "vacante", "silla-vacia", "silla", "tim-cook", "cook", "howard-schultz", "schultz", "ruth-porat", "porat",
]);

export function normalizarSlug(entrada) {
  return String(entrada || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function esVacante(entrada) {
  const n = normalizarSlug(entrada);
  if (!n) return true;
  if (VACANTES_BLOQUEADAS.has(n)) return true;
  if (/vacante|silla-vacia/.test(n)) return true;
  return false;
}

export function slugConsejero(entrada) {
  const raw = typeof entrada === "object" && entrada ? (entrada.slug || entrada.persona || entrada.nombre || "") : entrada;
  const n = normalizarSlug(raw);
  if (!n || esVacante(n)) return "";
  if (POR_SLUG[n]) return n;
  if (ALIAS_A_SLUG[n]) return ALIAS_A_SLUG[n];
  const plano = n.replace(/-/g, "");
  if (ALIAS_A_SLUG[plano]) return ALIAS_A_SLUG[plano];
  return "";
}

export function resolverConsejero(entrada) {
  const s = slugConsejero(entrada);
  return s ? POR_SLUG[s] : null;
}

export function urlFichaConsejero(entrada, opts = {}) {
  const s = slugConsejero(entrada);
  if (!s) return "";
  const hash = opts && opts.hash ? "#" + String(opts.hash).replace(/^#/, "") : "";
  return `/consejero.html?p=${s}${hash}`;
}

export function frasePresentacionConsejero(consejero) {
  const c = typeof consejero === "string" ? resolverConsejero(consejero) : consejero;
  if (!c) return "";
  return `Soy ${c.persona}, ${c.role} del Consejo de AdmiraNeXT.`;
}

/**
 * Genera la lista ordenada de opciones del menú contextual de un consejero.
 * «Ver detalle» siempre va primero como acción principal.
 */
export function construirOpcionesMenu(entrada, contexto = {}) {
  const c = typeof entrada === "string" ? resolverConsejero(entrada) : (entrada && entrada.slug ? resolverConsejero(entrada.slug) : null);
  if (!c) return [];

  const superficie = contexto.superficie || "web";
  const fichaUrl = urlFichaConsejero(c.slug);
  const chatUrl = urlFichaConsejero(c.slug, { hash: "chat" });
  const opciones = [];

  // 1. Acción principal: Ver detalle (ficha del consejero)
  opciones.push({
    id: "ver-detalle",
    label: "Ver detalle",
    sublabel: "Ficha de " + c.persona,
    icon: "📋",
    primary: true,
    href: fichaUrl,
    target: "_self",
  });

  // 2. Pantalla completa (en presentaciones de Win95 cuando no está ya en fullscreen)
  if (contexto.puedeFullscreen && !contexto.enFullscreen) {
    opciones.push({
      id: "fullscreen",
      label: "Ver a pantalla completa",
      icon: "🖥",
      primary: false,
    });
  }

  // 3. Preguntar / Hablar con el consejero
  const verboPreguntar = c.genero === "f" ? "Hablar con " + c.nombreCorto : "Preguntar a " + c.nombreCorto;
  opciones.push({
    id: "preguntar",
    label: verboPreguntar,
    icon: "💬",
    primary: false,
    href: superficie === "home" ? `#${c.slug}` : chatUrl,
    target: "_self",
  });

  // 4. Escuchar su voz (siempre con regla estricta de género en AdmiraVoces)
  if (c.slug === "carlos-silva") {
    opciones.push({ id: "ideas-dia", label: "Ideas", icon: "💡", primary: false, href: "/windows95/?abrir=demo-consejo", target: "_self" });
  } else opciones.push({
    id: "escuchar-voz",
    label: "Escuchar su voz",
    icon: "🔊",
    primary: false,
  });

  // 5. Fuente oficial (p. ej. Carlos Silva -> carlossilva.info)
  if (c.web) {
    opciones.push({
      id: "fuente-oficial",
      label: "Fuente oficial · " + (c.webLabel || c.web),
      icon: "🌐",
      primary: false,
      href: c.web,
      target: "_blank",
    });
  }

  // 6. Abrir ficha en nueva pestaña
  opciones.push({
    id: "abrir-pestana",
    label: "Abrir ficha en nueva pestaña",
    icon: "↗",
    primary: false,
    separatorBefore: true,
    href: fichaUrl,
    target: "_blank",
  });

  return opciones;
}

/**
 * Calcula coordenadas (left, top) dentro del viewport sin salirse por ningún borde.
 */
export function calcularPosicionMenu({
  x = 0,
  y = 0,
  menuWidth = 240,
  menuHeight = 220,
  viewportWidth = 1280,
  viewportHeight = 720,
  margin = 8,
} = {}) {
  const vw = Math.max(100, Number(viewportWidth) || 1280);
  const vh = Math.max(100, Number(viewportHeight) || 720);
  const mw = Math.max(0, Number(menuWidth) || 0);
  const mh = Math.max(0, Number(menuHeight) || 0);
  const m = Math.max(0, Number(margin) || 0);

  const maxLeft = Math.max(m, vw - mw - m);
  const maxTop = Math.max(m, vh - mh - m);

  let left = Number(x) || 0;
  let top = Number(y) || 0;

  if (left + mw + m > vw) left = vw - mw - m;
  if (top + mh + m > vh) top = vh - mh - m;

  left = Math.min(Math.max(m, left), maxLeft);
  top = Math.min(Math.max(m, top), maxTop);

  return { left: Math.round(left), top: Math.round(top) };
}
