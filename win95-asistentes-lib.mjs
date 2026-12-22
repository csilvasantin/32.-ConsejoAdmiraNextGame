/**
 * Win95 · Asistentes de Admira (Carlos, 02-12-2026): «tenemos que poder lanzar desde Win95 los asistentes
 * de Admira (Admirito, Bugito, etc.) para que nos ayuden en las demos y den un toque retroderno».
 *
 * Retroderno = lo clásico y lo nuevo, lo retro y lo moderno: marco y globo de ayuda de Windows 95, con
 * la cara animada de siempre (la nube de digitalavatar.ai) por dentro.
 *
 * - Fuente única de las caras: digitalavatar.ai/nube.html?personaje=<id> (el mismo cargador compartido que
 *   usa /admirito, /bugito, /arquitecto… en admiranext.com). Aquí NO se copian ni se inventan: solo se enchufan.
 * - Por defecto no aparece ninguno: el escritorio arranca vacío (solo iconos y barra de tareas). Un asistente solo sale cuando
 *   alguien lo invoca (Inicio → Programas → Asistentes Admira, Configuración, o Ejecutar → «admirito»).
 * - Sin permisos de micro, cámara ni nada: la cara va en un marco sin «allow».
 * - Módulo puro (sin DOM): lo prueba win95-asistentes.test.mjs.
 */
import { parseRunIot } from "./win95-admirito-iot-lib.mjs";

export const CARA_BASE = "https://digitalavatar.ai/nube.html?embed=1&langui=host&contract=20261016-180&v=20261021-assistants-1";

/** Tipos: «Asistente» (Admirito y sus niveles) · «Personaje» (pieles de Admirito con oficio). */
export const ASISTENTES = Object.freeze([
  {
    id: "admirito", nombre: "Admirito", rol: "Anfitrión de las demos", tipo: "Asistente", nivel: "good",
    param: "", alias: ["admirito", "good", "nube", "admira"],
    tips: [
      "Hola, soy Admirito. Si vas a enseñar el Win95, abre primero ICQGram y el CLI: así se ve el equipo trabajando.",
      "Truco de demo: Inicio → Ejecutar → «demo» y el ratón fantasma te enseña el escritorio solo.",
      "Para una demo limpia, cierra lo que no uses: lo que sobra en pantalla distrae al cliente.",
      "¿Ordenadores encendidos? Mira Inicio → Configuración → Dispositivos AdmiraNeXT antes de empezar.",
      "Nunca enseñes claves, IPs ni PIN en pantalla. Si te los piden, se mandan por el canal privado.",
    ],
  },
  {
    id: "bugito", nombre: "Bugito", rol: "Rompe a propósito para probar incidencias", tipo: "Personaje", nivel: "",
    param: "bugito", alias: ["bugito", "bug", "diablillo"],
    tips: [
      "Soy Bugito, el Admirito diablillo. Rompo un player virtual de laboratorio y compruebo que se abre la incidencia.",
      "Mi banco de pruebas está en admira.biz/bugito.html: player virtual a la izquierda, yo a la derecha.",
      "Importante: yo solo rompo el player virtual de laboratorio, nunca un player real de una tienda.",
      "En la demo de incidencias, yo provoco el fallo, el Supervisor lo ve y Admirito avisa. ¡Tres en uno!",
    ],
  },
  {
    id: "luna", nombre: "Luna", rol: "Anfitriona web, más humana", tipo: "Asistente", nivel: "better",
    param: "", alias: ["luna", "better"],
    tips: [
      "Soy Luna, la anfitriona web. Soy el nivel «better»: una cara más cercana para quien llega por primera vez.",
      "Si el cliente es nuevo, empieza por lo que ya conoce: su sector y su local. Yo te ayudo con el hilo.",
    ],
    dedicada: "https://digitalavatar.ai/best.html?embed=1&langui=host&kiosk=0&contract=20261016-180",
  },
  {
    id: "neo", nombre: "Neo", rol: "MetaHuman, el nivel máximo", tipo: "Asistente", nivel: "best",
    param: "", alias: ["neo", "best", "metahuman"],
    tips: [
      "Soy Neo, el nivel «best»: un MetaHuman. Solo sale si el equipo de render está encendido.",
      "Si no aparezco, no pasa nada: Luna o Admirito cubren la demo igual de bien.",
    ],
    dedicada: "https://digitalavatar.ai/metahuman.html?embed=1&langui=host",
  },
  {
    id: "arquitecto", nombre: "El Arquitecto", rol: "Crea, reforma e inventaría Xpacios", tipo: "Personaje", nivel: "",
    param: "arquitecto", alias: ["arquitecto", "obra"],
    tips: [
      "Soy el Arquitecto: Admirito con casco de obra. Creo, reformo e inventarío Xpacios.",
      "Mi estudio está en admira.biz/arquitecto.html. Órdenes: crear [tipo], reformar, inventariar.",
    ],
  },
  {
    id: "creativo", nombre: "Creativito", rol: "Diseño gráfico e interactivos", tipo: "Personaje", nivel: "",
    param: "creativo", alias: ["creativo", "creativito", "boina"],
    tips: [
      "Soy Creativito. Diseño gráficos e interactivos. Mira cómo dibujo el logo de Admira en mi mesa de trabajo.",
      "Una demo con una sola idea clara se recuerda más que una con diez.",
    ],
  },
  {
    id: "comercial", nombre: "El Comercial", rol: "Cierra la conversación con el cliente", tipo: "Personaje", nivel: "",
    param: "comercial", alias: ["comercial", "ventas"],
    tips: [
      "Soy el Comercial: Admirito de traje. Mi consejo: enseña primero el resultado y luego cómo se hace.",
      "Termina siempre con un siguiente paso concreto: una fecha, un local, una pantalla piloto.",
    ],
  },
  {
    id: "angelito", nombre: "Angelito", rol: "El contrapunto bueno de Bugito", tipo: "Personaje", nivel: "",
    param: "angelito", alias: ["angelito", "angel"],
    tips: [
      "Soy Angelito, el contrapunto de Bugito. Él rompe, yo recuerdo que todo debe quedar arreglado y cerrado.",
      "Tras una prueba de incidencias, comprueba que la incidencia de laboratorio queda cerrada.",
    ],
  },
  {
    id: "supervisor", nombre: "El Supervisor", rol: "Vigila y abre incidencias", tipo: "Personaje", nivel: "",
    param: "supervisor", alias: ["supervisor", "vigilante"],
    tips: [
      "Soy el Supervisor: la nube con gorra de vigilante y ojo de cámara. Vigilo y abro la incidencia cuando algo falla.",
      "Mi tablero está en admira.app/supervisor, detrás de login.",
    ],
  },
  {
    id: "musicologo", nombre: "El Musicólogo", rol: "Escucha Winamp y reconoce la canción que suena", tipo: "Personaje", nivel: "",
    param: "musicologo", alias: ["musicologo", "dj", "shazam", "oido"],
    tips: [
      "Soy el Musicólogo. Actívame mientras suena Winamp y escucho el audio en directo para decirte qué canción está sonando.",
      "Con la escucha continua encendida detecto cada cambio de pista en Winamp y puedo anunciarlo con voz masculina.",
      "Si Winamp está parado o en silencio te lo digo claro: nunca me invento una canción que no esté sonando.",
    ],
  },
]);

export const ID_POR_DEFECTO = ""; // «por defecto no aparece nada»: ningún asistente está activo al arrancar

export function quitarAcentos(s) {
  return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function normalizarTexto(s) {
  return quitarAcentos(s).trim().toLowerCase().replace(/^\/+/, "").replace(/\.exe$/, "").replace(/\s+/g, " ");
}

/** "Bugito", "/bugito", "El Arquitecto", "good" → asistente; cualquier otra cosa → null. */
export function buscarAsistente(x) {
  const t = normalizarTexto(x).replace(/^(el|la)\s+/, "");
  if (!t) return null;
  return ASISTENTES.find((a) => a.id === t || normalizarTexto(a.nombre).replace(/^(el|la)\s+/, "") === t || a.alias.includes(t)) || null;
}

/** URL de la cara. Siempre https y el host fijo digitalavatar.ai; el id viene de la lista cerrada. */
export function urlCara(a) {
  const asist = typeof a === "string" ? buscarAsistente(a) : a;
  if (!asist) return "";
  if (asist.dedicada) return asist.dedicada;
  return CARA_BASE + (asist.param ? "&personaje=" + encodeURIComponent(asist.param) : "");
}

/** Consejo n-ésimo (cíclico) de un asistente; sin asistente, "". */
export function consejo(a, n) {
  const asist = typeof a === "string" ? buscarAsistente(a) : a;
  if (!asist || !asist.tips.length) return "";
  const i = ((Math.floor(Number(n) || 0) % asist.tips.length) + asist.tips.length) % asist.tips.length;
  return asist.tips[i];
}

/** Filas de la retícula (la página las ordena por cabezal: Asistente, Rol, Tipo). */
export function filasAsistentes() {
  return ASISTENTES.map((a) => ({ id: a.id, Asistente: a.nombre, Rol: a.rol, Tipo: a.tipo }));
}

/**
 * Ejecutar → «admirito», «bugito», «asistentes», «asistente luna», «asistente cerrar».
 * Devuelve null si no es de los asistentes (la página sigue con el resto de comandos).
 * «neo» a secas NO se reclama (en Win95 es otra cosa: el consejero); sí «asistente neo».
 */
export function parseRunAsistente(raw) {
  const cmd = normalizarTexto(raw);
  if (!cmd) return null;
  // Admirito IoT (13-12-2026): «admirito escucha [on|off|<pantalla>]» · «admirito interactuar [on|off]».
  const iot = parseRunIot(raw);
  if (iot) return { ok: true, action: "asistente", id: "admirito", iot, raw: String(raw || ""), canonical: "admirito " + iot.que };
  if (cmd === "asistentes" || cmd === "asistente" || cmd === "assistants" || cmd === "ayudante" || cmd === "ayudantes") {
    return { ok: true, action: "asistente", id: "", raw: String(raw || ""), canonical: "asistentes" };
  }
  // Carlos (22-12-2026, t563u): «/asistenteMusicologo» (sin espacio, cualquier capitalización)
  const mPegado = cmd.match(/^(?:asistente|assistant|ayudante)([a-z0-9]+)$/);
  if (mPegado) {
    const aPeg = buscarAsistente(mPegado[1]);
    if (aPeg) return { ok: true, action: "asistente", id: aPeg.id, raw: String(raw || ""), canonical: "asistente " + aPeg.id };
  }
  const m = cmd.match(/^(?:asistente|assistant|ayudante)\s+(.+)$/);
  if (m) {
    if (/^(cerrar|ocultar|off|close|hide|apagar)$/.test(m[1])) return { ok: true, action: "asistente", cerrar: true, raw: String(raw || ""), canonical: "asistente cerrar" };
    const a = buscarAsistente(m[1]);
    if (a) return { ok: true, action: "asistente", id: a.id, raw: String(raw || ""), canonical: "asistente " + a.id };
    return { ok: false, action: "unknown", raw: String(raw || ""), message: "No conozco ese asistente. Pruebe con «asistentes».", suggest: "asistentes" };
  }
  // Verbo directo: solo el id o el nombre propio («bugito», «el arquitecto»); los alias sueltos
  // (good, neo, nube…) no se reclaman para no pisar otros comandos de Win95.
  const solo = buscarAsistente(cmd);
  if (solo && (cmd === solo.id || cmd.replace(/^(el|la)\s+/, "") === normalizarTexto(solo.nombre).replace(/^(el|la)\s+/, "")) && solo.id !== "neo") {
    return { ok: true, action: "asistente", id: solo.id, raw: String(raw || ""), canonical: solo.id };
  }
  return null;
}
