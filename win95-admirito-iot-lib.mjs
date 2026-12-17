/**
 * Admirito · conector IoT de referencia (Carlos, 13-12-2026 13:18): «que sea consciente de que si suena Winamp y lo ponemos
 * en modo "escucha" (conexión con el MCP de la playlist de audio o de vídeo de admira.tv) dice el título de la canción y
 * empieza a bailar, porque por defecto tiene el botón Interactuar pulsado, que ocupará el sitio de Otro consejo y quiere
 * decir que tiene que responder al entorno: si nadie hace nada lanza consejos cada 5 minutos; si no, interactúa con la app
 * abierta dentro de nuestro XpaceOS».
 *
 * Módulo PURO (sin DOM ni red): decide qué hace Admirito a partir de una foto del entorno. La página (windows95/index.html)
 * le pasa la foto cada 2 s y pinta el resultado. Lo prueba win95-admirito-iot.test.mjs.
 * Fuente MCP: https://mcp-tv.admira.store/now/<screen> (admira-tv-mcp v2.6.0, tool now_playing). Doc: https://admira.tv/mcp/iot-connector.md
 */
export const CONSEJO_MS = 5 * 60 * 1000;          // un consejo cada 5 min si nadie toca nada
export const TICK_MS = 2000;
export const MCP_NOW = "https://mcp-tv.admira.store/now/";
export const PANTALLA_DEFECTO = "iphone-duo";
export const CLAVE_PREFS = "win95.admirito.iot.v1";
export const PREFS_DEFECTO = Object.freeze({ interactuar: true, escucha: false, pantalla: PANTALLA_DEFECTO });

const SCREEN_RX = /^[a-z0-9._-]{1,64}$/;
export function pantallaValida(s) { const v = String(s == null ? "" : s).trim().toLowerCase(); return SCREEN_RX.test(v) ? v : ""; }

/** Preferencias guardadas → preferencias válidas (Interactuar pulsado por defecto; Escucha apagada hasta que se pida). */
export function leerPrefs(texto) {
  let p = {}; try { p = JSON.parse(texto || "{}") || {}; } catch (e) { p = {}; }
  return {
    interactuar: typeof p.interactuar === "boolean" ? p.interactuar : PREFS_DEFECTO.interactuar,
    escucha: typeof p.escucha === "boolean" ? p.escucha : PREFS_DEFECTO.escucha,
    pantalla: pantallaValida(p.pantalla) || PANTALLA_DEFECTO,
  };
}

export function limpiarTitulo(t) {
  return String(t == null ? "" : t).replace(/(^|\s)#[\p{L}\p{N}_]+/gu, " ").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s+/g, " ").trim();
}

/**
 * Qué suena ahora, por orden: Winamp (local) › Admira Media Player (local) › pantalla de admira.tv por MCP.
 * winamp {state:'play'|'pause'|'stop', title} · media {playing, title} · tv = screens[0] de /now/<screen>.
 * Devuelve {fuente, nombre, titulo, clave} o null. La pantalla remota solo cuenta si está online, sin silenciar y es audio/vídeo.
 */
export function fuenteSonando(f) {
  f = f || {};
  const w = f.winamp, m = f.media, tv = f.tv;
  if (w && w.state === "play" && limpiarTitulo(w.title)) { const t = limpiarTitulo(w.title); return { fuente: "winamp", nombre: "Winamp", titulo: t, clave: "winamp|" + t }; }
  if (m && m.playing && limpiarTitulo(m.title)) { const t = limpiarTitulo(m.title); return { fuente: "media", nombre: "Admira Media Player", titulo: t, clave: "media|" + t }; }
  if (tv && tv.online && tv.playing && !tv.playing.muted && (tv.playing.kind === "audio" || tv.playing.kind === "video")) {
    const t = limpiarTitulo(tv.playing.title); if (!t) return null;
    return { fuente: "tv", nombre: "admira.tv · " + tv.screen, titulo: t, clave: "tv|" + tv.screen + "|" + (tv.playing.id || "") + "|" + t };
  }
  return null;
}

/** Comentario de Admirito sobre la app con foco (por el título de su ventana; vale para Win95 y XpaceOS). */
const APPS = [
  [/winamp/i, ["Winamp abierto: pon el modo Escucha y bailo lo que suene.", "Con Winamp, Z X C V B son ⏮ ▶ ⏸ ⏹ ⏭. Y el ecualizador no muerde."]],
  [/media player/i, ["Admira Media Player: doble clic en la barra para maximizar, Esc para salir de pantalla completa.", "Si activas Escucha, digo el título de cada vídeo que entre."]],
  [/napster/i, ["Napster: busca «admira» y lo que descargues con #winamp acaba en Winamp.", "En Biblioteca, doble clic: vídeo al Media Player, audio a Napster."]],
  [/netscape|navigator/i, ["Netscape es un Chrome disfrazado: pega una URL de YouTube y funciona.", "Desde aquí se importa a admira.studio sin perder el foco del Win95."]],
  [/icqgram|conversaci[oó]n de icq/i, ["ICQGram: aquí hablan los consejeros. Lo que no esté comprobado, se marca «sin verificar».", "¿Quién está en línea? Mira la lista: cada equipo con su agente."]],
  [/correo|bandeja/i, ["Correo: Bandeja de entrada son misiones acabadas; Bandeja de salida, lo que están haciendo los DeepAgents.", "Los Elementos eliminados son misiones sin acabar, no basura."]],
  [/deepagent|cli|ms-dos|codex|trinity|misi[oó]n/i, ["Encargo a un DeepAgent: tiempo estimado, misión en admira.live y seguimiento. Sin captura, no hay entrega.", "El CLI de Trinity se ve trabajando; no lo cierres, que lo minimiza solo Carlos."]],
  [/bloc de notas|l[eé]eme/i, ["El Léeme cuenta cómo funciona el Win95 Xperience. Corto y al grano, como debe ser."]],
  [/dispositivos|energ[ií]a|ordenadores/i, ["Antes de una demo, comprueba aquí qué ordenadores están encendidos."]],
  [/demo|streamdeck|zapatillas|ventiladores|philips/i, ["Modo demo: cierra lo que no uses, que lo que sobra distrae al cliente."]],
  [/pantalla|propiedades/i, ["En Propiedades de Pantalla puedes poner el Player de admira.tv como protector."]],
  [/papelera/i, ["La Papelera no borra del disco: lo que saques de una playlist sigue en la Biblioteca."]],
];
export function comentarioApp(titulo, n) {
  const t = String(titulo || "").trim(); if (!t) return "";
  for (const [rx, frases] of APPS) if (rx.test(t)) return frases[(Math.abs(Math.floor(Number(n) || 0))) % frases.length];
  return "Veo que tienes abierto «" + t.slice(0, 60) + "». Si necesitas algo, aquí estoy.";
}

/**
 * Decide qué hace Admirito ahora. e = {interactuar, escucha, ahora, ultimaActividad, ultimoConsejo,
 * sonando (fuenteSonando), claveAntes, app (título de la ventana con foco o ''), appAntes, n}.
 * → {tipo:'nada'|'cancion'|'silencio'|'app'|'consejo', texto?, bailar}
 */
export function decidir(e) {
  e = e || {};
  const ahora = Number(e.ahora) || 0;
  const sonando = e.escucha ? e.sonando || null : null;
  const bailar = !!(e.interactuar && sonando);
  if (!e.interactuar) return { tipo: "nada", bailar: false };
  if (sonando && sonando.clave !== e.claveAntes) return { tipo: "cancion", texto: "♪ Suena: «" + sonando.titulo + "» (" + sonando.nombre + "). ¡A bailar!", bailar: true };
  if (!sonando && e.claveAntes) return { tipo: "silencio", texto: "Se acabó la música. Sigo atento.", bailar: false };
  if (e.app && e.app !== e.appAntes && (ahora - (Number(e.ultimaActividad) || 0)) < CONSEJO_MS) {
    const texto = comentarioApp(e.app, e.n);
    if (texto) return { tipo: "app", texto, bailar };
  }
  if (!sonando && ahora - (Number(e.ultimaActividad) || 0) >= CONSEJO_MS && ahora - (Number(e.ultimoConsejo) || 0) >= CONSEJO_MS) return { tipo: "consejo", bailar: false };
  return { tipo: "nada", bailar };
}

/** Ejecutar → «admirito escucha [on|off|<pantalla>]» · «admirito musica» (alias, Carlos 14:27: el botón se llama «🎧 Música») · «admirito interactuar [on|off]». null si no es suyo. */
export function parseRunIot(raw) {
  const s = String(raw || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const m = s.match(/^admirito\s+(escucha|escuchar|listen|musica|music|interactuar|interact)(?:\s+(\S+))?$/);
  if (!m) return null;
  const que = /^(escucha|escuchar|listen|musica|music)$/.test(m[1]) ? "escucha" : "interactuar";
  const arg = m[2] || "";
  if (!arg || /^(on|si|1|activar|encender)$/.test(arg)) return { action: "admirito-iot", que, on: true };
  if (/^(off|no|0|desactivar|apagar)$/.test(arg)) return { action: "admirito-iot", que, on: false };
  if (que === "escucha" && pantallaValida(arg)) return { action: "admirito-iot", que, on: true, pantalla: pantallaValida(arg) };
  return { action: "admirito-iot", que, error: "Uso: admirito escucha [on|off|<pantalla>] · admirito interactuar [on|off]" };
}
