/**
 * Demo StreamDeck · Flota Terminator (Win95). Carlos, 11-dic-2026 10:03 (t170u): «vamos con las mejoras de la demo de
 * StreamDeck para poder controlar los equipos de Terminator remotamente (AdmiraNeXT01 al 05) los MBPPro14 y 16 y todos
 * los MacBookAir respetando siempre que las ventanas de aplicaciones actuen como las de windows (doble click en la barra
 * superior pantalla completa o estado anterior, resizables y que las entreventanas también se puedan ajustar)».
 *
 * Las 32 teclas virtuales (8×4) del gemelo pasan a ser un mando REAL de la flota:
 *   · filas 1-2: elegir equipo (AdmiraNeXT01…05, MBP14, MBP16 y los MacBook Air del registro de la flota);
 *   · filas 3-4: acciones SEGURAS sobre el equipo elegido (ver pantalla, control remoto, abrir la demo, enfocar Chrome,
 *     despertar pantalla, aviso, info, playlist del player y Demo Ventiladores 01+05).
 * Nada de dormir, apagar, reiniciar, bloquear, cerrar apps ni teclear: esas acciones del relay no están en esta lista.
 * La lista de equipos sale de /api/win95/equipos (registro fleet.yokup.com/machines + latidos), no se inventa: un equipo que
 * no está en el registro sale «sin ruta» y su tecla no manda nada.
 * Las órdenes van por el relay de FleetControl (control/fleet-mesh.js, sesión Google de admira.live/control + CSRF),
 * igual que el lanzador de DeepAgents de la Bandeja. El navegador nunca ve IPs, MACs, claves ni tokens.
 *
 * Puro (sin DOM ni red): lo usan la ventana y los tests.
 */
export const VERSION = '20261230-pong';
export const CLAVE_SPLIT = 'admira:streamdeck:split';
export const CLAVE_EQUIPO = 'admira:streamdeck:equipo';
export const COLS = 8;
export const FILAS = 4;
export const DEMO_URL = 'https://www.admira.live/windows95/?abrir=streamdeck';
export const FRAME_MS = 4000;

/** Equipos de la Xperiencia Terminator, en el orden de las teclas. id = id de win95-equipos-lib.mjs. */
export const TERMINATOR = Object.freeze([
  { id: 'admiranext01', corta: '01', nombre: 'AdmiraNeXT01', so: 'windows' },
  { id: 'admiranext02', corta: '02', nombre: 'AdmiraNeXT02', so: 'windows' },
  { id: 'admiranext03', corta: '03', nombre: 'AdmiraNeXT03', so: 'windows' },
  { id: 'admiranext04', corta: '04', nombre: 'AdmiraNeXT04', so: 'windows' },
  { id: 'admiranext05', corta: '05', nombre: 'AdmiraNeXT05', so: 'windows', protegido: true },
  { id: 'mbp14', corta: 'MBP14', nombre: 'MacBook Pro 14 (Terminator)', so: 'macos' },
  { id: 'mbp16', corta: 'MBP16', nombre: 'MacBook Pro 16', so: 'macos' },
  { id: 'mbarosa', corta: 'Rosa', nombre: 'MacBook Air Rosa', so: 'macos' },
  { id: 'mbacrema', corta: 'Crema', nombre: 'MacBook Air Crema', so: 'macos' },
  { id: 'mbaplata', corta: 'Plata', nombre: 'MacBook Air Plata', so: 'macos' },
  { id: 'mbaazul', corta: 'Azul', nombre: 'MacBook Air Azul', so: 'macos' },
]);
const TERM_POR_ID = new Map(TERMINATOR.map((e) => [e.id, e]));

/**
 * Acciones seguras. relay = acción de FleetControl (/api/action). so = plataformas donde existe.
 * confirmar = texto de la pregunta antes de mandarla (cambia lo que se ve en las pantallas de esa zona).
 */
export const ACCIONES = Object.freeze({
  ver: { etiqueta: 'Ver pantalla', corta: 'Ver', via: 'frame', so: ['macos', 'windows'], ayuda: 'Abre «Pantalla remota» con la pantalla del equipo, renovada cada 4 s (solo mirar).' },
  control: { etiqueta: 'Control remoto', corta: 'Control', via: 'enlace', so: ['macos', 'windows'], ayuda: 'Abre admira.live/control con ese equipo, en otra pestaña.' },
  demo: { etiqueta: 'Abrir la demo', corta: 'Demo', via: 'mesh', relay: 'open', so: ['macos', 'windows'], confirmar: true, ayuda: 'Abre en Chrome la Demo StreamDeck de Win95 en ese equipo.' },
  chrome: { etiqueta: 'Enfocar Chrome', corta: 'Chrome', via: 'mesh', relay: 'open', so: ['macos'], confirmar: true, ayuda: 'Trae Chrome al frente (macOS).' },
  despertar: { etiqueta: 'Despertar pantalla', corta: 'Despertar', via: 'mesh', relay: 'displaywake', so: ['macos'], ayuda: 'Enciende la pantalla si estaba en reposo (macOS).' },
  aviso: { etiqueta: 'Aviso en pantalla', corta: 'Aviso', via: 'mesh', relay: 'notify', so: ['macos'], ayuda: 'Notificación «Demo Terminator» en el equipo (macOS).' },
  info: { etiqueta: 'Info del equipo', corta: 'Info', via: 'mesh', relay: 'sysinfo', so: ['macos'], ayuda: 'Lee el estado del equipo (solo lectura).' },
  playon: { etiqueta: 'Iniciar playlist', corta: 'Play ▶', via: 'mesh', relay: 'signage_on', so: ['macos'], confirmar: true, ayuda: 'Arranca el player de Admira con la playlist de ese equipo (macOS). En AdmiraNeXT01 y 05: «Ventiladores ON».' },
  playoff: { etiqueta: 'Parar playlist', corta: 'Stop ■', via: 'mesh', relay: 'signage_off', so: ['macos'], confirmar: true, ayuda: 'Para el player de Admira de ese equipo (macOS). En AdmiraNeXT01 y 05: «Ventiladores OFF».' },
  venton: { etiqueta: 'Ventiladores ON (01+05)', corta: 'Vent ON', via: 'ventiladores', global: true, confirmar: true, ayuda: 'Activa la Demo Ventiladores en AdmiraNeXT01 y AdmiraNeXT05 (guarda la playlist de antes).' },
  ventoff: { etiqueta: 'Ventiladores OFF (01+05)', corta: 'Vent OFF', via: 'ventiladores', global: true, confirmar: true, ayuda: 'Desactiva la Demo Ventiladores y devuelve la playlist anterior.' },
  desarrollo: { etiqueta: 'Modo desarrollo (equipo)', corta: 'Dev ⌨', via: 'energia', so: ['windows'], ayuda: 'Modo desarrollo en el AdmiraNeXT elegido (Grok Bot · navegador · LLM; en 02 y 04 navegador a pantalla completa a la derecha). Pide el PIN de Energía.' },
  desarrollo5: { etiqueta: 'Modo desarrollo (los 5)', corta: 'Dev ×5', via: 'energia', global: true, pcs: ['01', '02', '03', '04', '05'], ayuda: 'Modo desarrollo en AdmiraNeXT01–05. Pide el PIN de Energía.' },
  gemelo01: { etiqueta: 'Gemelo 01', corta: 'Gem 01', via: 'gemelo', global: true, clave: '01', ayuda: 'Abre el gemelo digital de AdmiraNeXT01.' },
  gemelo05: { etiqueta: 'Gemelo 05', corta: 'Gem 05', via: 'gemelo', global: true, clave: '05', ayuda: 'Abre el gemelo digital de AdmiraNeXT05.' },
  refrescar: { etiqueta: 'Actualizar estado', corta: '⟳ Estado', via: 'refrescar', global: true, ayuda: 'Vuelve a leer qué equipos están en línea.' },
  ninguno: { etiqueta: 'Quitar selección', corta: '✕ Equipo', via: 'ninguno', global: true, ayuda: 'Deja de apuntar a un equipo.' },
  // Pong · Fondo Norte / Fondo Sur en Callao (Carlos, 30-dic-2026 11:42): Palacio (01V) y Fnac (05V). Desde 11:47 05V Fnac = Fondo Norte, 01V Palacio = Fondo Sur. Va por Cloudflare
  // (api.admira.store/locations/cmd), sin depender de AdmiraNeXT01.
  pongcallao: { etiqueta: 'Pong Callao · Fondo Norte/Sur (Fnac + Palacio)', corta: 'Pong Callao ▶', cortaEn: 'Pong Callao ▶', via: 'pong', global: true,
    ordenes: [['admiranext01-b', 'fondonorte'], ['admiranext05-b', 'fondosur'], ['p7-mupi', 'fondos-completo']],
    ayuda: 'Arranca el Pong 1984: Fnac (05V) es el Fondo Norte y Palacio (01V) el Fondo Sur. La Philips 07 horizontal muestra la partida completa. Se envía desde Cloudflare, aunque AdmiraNeXT01 esté apagado.',
    ayudaEn: 'Starts Pong 1984: Fnac (05V) is the North backdrop and Palacio (01V) the South backdrop. The horizontal Philips 07 shows the full match. Sent from Cloudflare, even if AdmiraNeXT01 is off.' },
  pongparar: { etiqueta: 'Pong ■ Parar (Fnac + Palacio)', corta: 'Pong ■', cortaEn: 'Pong ■', via: 'pong', global: true,
    ordenes: [['admiranext01-b', 'fondos-off'], ['admiranext05-b', 'fondos-off'], ['p7-mupi', 'fondos-off']],
    ayuda: 'Para el Pong: Palacio (01V) vuelve a #palacioPrensa, Fnac (05V) a #Fnac y la Philips 07 a su contenido normal.',
    ayudaEn: 'Stops Pong: Palacio (01V) returns to #palacioPrensa, Fnac (05V) to #Fnac and Philips 07 to its normal content.' },
});

/** Acciones del relay que este mando NUNCA manda (los tests lo comprueban). */
export const RELAY_PROHIBIDAS = Object.freeze(['sleep', 'shutdown', 'reboot', 'lock', 'closeapp', 'displaysleep', 'sudoers_energia', 'say', 'volume', 'deepagentcli', 'deepagentapp', 'screensaver_on']);

/** Mapa de teclas: «fila,col» → {tipo:'equipo', id} | {tipo:'accion', id}. */
export const TECLAS = Object.freeze((() => {
  const t = {};
  TERMINATOR.slice(0, 7).forEach((e, i) => { t['0,' + i] = { tipo: 'equipo', id: e.id }; });
  t['0,7'] = { tipo: 'accion', id: 'ninguno' };
  TERMINATOR.slice(7).forEach((e, i) => { t['1,' + i] = { tipo: 'equipo', id: e.id }; });
  ['refrescar', 'gemelo01', 'gemelo05'].forEach((a, i) => { t['1,' + (5 + i)] = { tipo: 'accion', id: a }; });
  ['ver', 'control', 'demo', 'chrome', 'despertar', 'aviso', 'info'].forEach((a, i) => { t['2,' + i] = { tipo: 'accion', id: a }; });
  ['playon', 'playoff', 'venton', 'ventoff', 'desarrollo', 'desarrollo5'].forEach((a, i) => { t['3,' + i] = { tipo: 'accion', id: a }; });
  ['pongcallao', 'pongparar'].forEach((a, i) => { t['3,' + (6 + i)] = { tipo: 'accion', id: a }; });
  return Object.freeze(t);
})());

export function tecla(fila, col) {
  return TECLAS[fila + ',' + col] || null;
}
export function teclasConAccion() {
  return Object.keys(TECLAS).length;
}
export function equipoTerminator(id) {
  return TERM_POR_ID.get(String(id || '').toLowerCase()) || null;
}

/**
 * Equipos Terminator con su estado real a partir de GET /api/win95/equipos.
 * Sin datos → estado «sin-lectura» y sin ruta (no se inventa nada).
 */
/** Censo de players admira.tv (el mismo que usa el MANDO KIOSKO del gemelo). Solo 01–05 tienen player. */
export const CENSO_URL = 'https://api.admira.store/signage/screens';
export const SEÑAL_PLAYER_S = 60;
const PANTALLA_PLAYER = Object.freeze({ admiranext01: 'admiranext01-a', admiranext02: 'admiranext02-a', admiranext03: 'admiranext03-a', admiranext04: 'admiranext04-a', admiranext05: 'admiranext05-a' });
/** → null (equipo sin player) | {listo, motivo}. censo null = sin leer. */
export function playerDe(censo, id) {
  const screen = PANTALLA_PLAYER[id];
  if (!screen) return null;
  if (!censo) return { listo: false, leido: false, motivo: 'censo de players sin leer' };
  const lista = Array.isArray(censo) ? censo : (censo.screens || []);
  const p = lista.find((x) => x && x.screen === screen);
  if (!p || !p.online || !(Number(p.age_seconds) < SEÑAL_PLAYER_S)) return { listo: false, leido: true, motivo: 'player parado o sin señal' };
  const d = (p.device && p.device.display) || {};
  if (!(Number(d.visible) > 0)) return { listo: false, leido: true, motivo: 'player no visible' };
  return { listo: true, leido: true, motivo: '' };
}
/**
 * Semáforo de Carlos (11-dic-2026): verde = latido reciente Y (si el equipo tiene player) player emitiendo;
 * amarillo = zona gris (late pero sin player, o sin dato); rojo = fuera de línea con dato. Nunca verde ni rojo por defecto.
 */
export function luzDe(estado, player) {
  if (estado === 'fuera') return { luz: 'off', texto: 'fuera de línea' };
  if (estado !== 'en-linea') return { luz: 'nd', texto: 'sin dato' };
  if (!player) return { luz: 'ok', texto: 'en línea' };
  if (player.listo) return { luz: 'ok', texto: 'en línea · player emitiendo' };
  return { luz: 'nd', texto: 'en línea · ' + (player.leido ? 'sin player' : 'player sin leer') };
}

export function equiposFlota(datos, censo = null) {
  const lista = datos && Array.isArray(datos.equipos) ? datos.equipos : null;
  return TERMINATOR.map((t) => {
    const e = lista ? lista.find((x) => x && x.id === t.id) : null;
    const c = e && e.control && typeof e.control === 'object' ? e.control : null;
    const controlId = c && typeof c.id === 'string' && /^[a-z0-9._-]{2,64}$/i.test(c.id) ? c.id : null;
    const estado = !lista ? 'sin-lectura' : (e ? (e.estado || 'sin-dato') : 'sin-dato');
    const player = playerDe(censo, t.id), l = luzDe(estado, player);
    return {
      id: t.id, corta: t.corta, nombre: t.nombre, so: t.so, protegido: !!t.protegido,
      estado, player, luz: l.luz, luzTexto: l.texto,
      haceS: e && e.haceS != null ? Number(e.haceS) : null,
      controlId, disponible: !!(c && c.disponible && controlId),
      motivo: !lista ? 'sin lectura del registro de la flota' : (!e ? 'no figura en el registro de la flota' : (c && c.motivo) || ''),
    };
  });
}

/** Idioma del mando: el de admira.live (admira-idioma) o el del documento. */
export function idiomaMando() {
  try { const g = typeof localStorage !== 'undefined' ? localStorage.getItem('admira-idioma') : null; const l = g || (typeof document !== 'undefined' ? document.documentElement.lang : '') || 'es'; return String(l).slice(0, 2).toLowerCase() === 'en' ? 'en' : 'es'; } catch (_) { return 'es'; }
}

/** Texto de la tecla (dos líneas cortas) para pintar el mando. */
export function rotuloTecla(fila, col, equipos, elegido) {
  const k = tecla(fila, col);
  if (!k) return { titulo: '', sub: '', clase: 'vacia', ayuda: 'Tecla ' + (fila * COLS + col + 1) + ' · sin acción' };
  if (k.tipo === 'equipo') {
    const e = (equipos || []).find((x) => x.id === k.id) || equiposFlota(null).find((x) => x.id === k.id);
    const l = e.luz ? { luz: e.luz, texto: e.luzTexto } : luzDe(e.estado, null);
    const est = l.luz === 'ok' ? 'en línea' : l.luz === 'off' ? 'fuera' : (e.estado === 'en-linea' ? 'sin player' : 'sin dato');
    const clase = 'equipo ' + l.luz + (elegido === e.id ? ' sel' : '');
    return { titulo: e.corta, sub: est, clase, ayuda: e.nombre + ' · ' + l.texto + (e.player && e.player.motivo ? ' (' + e.player.motivo + ')' : '') + (e.motivo ? ' · ' + e.motivo : '') + ' · clic: elegir este equipo' };
  }
  const a = ACCIONES[k.id];
  if (a.via === 'pong') {
    const en = idiomaMando() === 'en';
    return { titulo: en ? a.cortaEn : a.corta, sub: en ? (k.id === 'pongcallao' ? 'Fnac+Palacio' : 'Stop') : (k.id === 'pongcallao' ? 'Fnac+Palacio' : 'Parar'), clase: 'accion a-' + k.id, ayuda: (en ? a.etiqueta : a.etiqueta) + ' · ' + (en ? a.ayudaEn : a.ayuda) };
  }
  return { titulo: a.corta, sub: a.global ? '' : (a.so.length === 1 ? (a.so[0] === 'windows' ? 'Windows' : 'macOS') : ''), clase: 'accion a-' + k.id, ayuda: a.etiqueta + ' · ' + a.ayuda };
}

/**
 * ¿Qué hay que hacer al pulsar una acción con el equipo `eq` elegido?
 * → { ok:false, error } | { ok:true, via, accion, equipo?, peticion?, url?, confirmar? }
 */
export function planAccion(accionId, eq) {
  const a = ACCIONES[accionId];
  if (!a) return { ok: false, error: 'acción desconocida' };
  if (a.relay && RELAY_PROHIBIDAS.includes(a.relay)) return { ok: false, error: 'acción no permitida' };
  if (a.via === 'pong') return { ok: true, via: 'pong', accion: accionId, etiqueta: a.etiqueta, ordenes: a.ordenes.map((o) => o.slice()) };
  if (a.global) {
    const out = { ok: true, via: a.via, accion: accionId, etiqueta: a.etiqueta };
    if (a.via === 'gemelo') out.clave = a.clave;
    if (a.via === 'energia') { out.pcs = a.pcs.slice(); return out; }
    if (a.confirmar) out.confirmar = a.etiqueta + ': cambia lo que se ve en los ventiladores de AdmiraNeXT01 y AdmiraNeXT05. ¿Tienes esa zona? (cadena de mando)';
    return out;
  }
  if (!eq) return { ok: false, error: 'Elige primero un equipo (filas 1 y 2 del mando).' };
  // En AdmiraNeXT01/05 la playlist es la Demo Ventiladores.
  if ((accionId === 'playon' || accionId === 'playoff') && (eq.id === 'admiranext01' || eq.id === 'admiranext05')) {
    return planAccion(accionId === 'playon' ? 'venton' : 'ventoff', eq);
  }
  if (a.via === 'energia') {
    const m = /^admiranext0([1-5])$/.exec(eq.id || '');
    if (!m) return { ok: false, error: a.etiqueta + ': solo para AdmiraNeXT01–05 (' + eq.nombre + ' no lo tiene).' };
    return { ok: true, via: 'energia', accion: accionId, etiqueta: a.etiqueta, equipo: eq.id, pcs: ['0' + m[1]] };
  }
  if (!a.so.includes(eq.so)) return { ok: false, error: a.etiqueta + ' no existe en ' + (eq.so === 'windows' ? 'Windows' : 'macOS') + ' (' + eq.nombre + ').' };
  if (!eq.controlId) return { ok: false, error: eq.nombre + ': ' + (eq.motivo || 'sin ruta de control en la flota') + '.' };
  if (eq.protegido && (accionId === 'demo' || accionId === 'chrome')) {
    return { ok: false, error: eq.nombre + ' tiene el player de los ventiladores en kiosco: no se abre nada encima.' };
  }
  if (a.via === 'enlace') return { ok: true, via: 'enlace', accion: accionId, etiqueta: a.etiqueta, url: '/control/?rc=' + encodeURIComponent(eq.controlId) };
  if (a.via === 'frame') return { ok: true, via: 'frame', accion: accionId, etiqueta: a.etiqueta, path: '/live/frame?machine=' + encodeURIComponent(eq.controlId) + '&display=0&scale=0.5&q=0.6&maxWidth=1280' };
  let arg;
  if (accionId === 'demo') arg = 'Chrome ' + DEMO_URL;
  else if (accionId === 'chrome') arg = 'Google Chrome';
  else if (accionId === 'aviso') arg = 'Demo Terminator · mando Stream Deck de admira.live';
  const peticion = { machine: eq.controlId, action: a.relay };
  if (arg !== undefined) peticion.arg = arg;
  const out = { ok: true, via: 'mesh', accion: accionId, etiqueta: a.etiqueta, equipo: eq.id, peticion };
  if (a.confirmar) out.confirmar = a.etiqueta + ' en ' + eq.nombre + ': cambia lo que se ve en esa pantalla. ¿Tienes esa zona? (cadena de mando)';
  if (!eq.disponible) out.aviso = eq.nombre + ' figura ' + (eq.estado === 'fuera' ? 'fuera de línea' : 'sin dato') + ': puede no responder.';
  return out;
}

const RE_IP = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const RE_MAC = /\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi;
const RE_CLAVE = /\b[A-Za-z0-9_-]{32,}\b/g;
const RE_MAIL = /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g;
export function limpiar(t, max) {
  let s = String(t == null ? '' : t).replace(/[\u0000-\u001f]+/g, ' ').replace(RE_IP, '[ip]').replace(RE_MAC, '[mac]').replace(RE_MAIL, '[usuario]').replace(RE_CLAVE, '[clave]').trim();
  const m = max || 140;
  return s.length > m ? s.slice(0, m - 1) + '…' : s;
}

/** Texto final de una orden al relay (status HTTP + JSON). */
export function textoResultado(plan, eq, status, data) {
  const d = data && typeof data === 'object' ? data : {};
  const quien = eq ? eq.nombre : '';
  if (status === 401) return 'Sin sesión en la flota: entra una vez en admira.live/control con csilva@admira.com o csilvasantin@gmail.com y repite.';
  if (status === 403) return 'La flota rechaza la orden (' + limpiar(d.error || 'sin permiso', 60) + ').';
  if (status === 400 && /m[aá]quina|machine|desconocid/i.test(String(d.error || ''))) return quien + ': la flota no conoce ese equipo (' + limpiar(d.error, 60) + ').';
  if (status === 429) return 'Demasiadas órdenes seguidas: espera unos segundos.';
  const ok = status >= 200 && status < 300 && (d.rc === 0 || d.rc == null) && !d.error;
  if (ok) return plan.etiqueta + ' · ' + quien + ': ' + (limpiar(d.stdout || d.out, 120) || 'hecho') + '.';
  return plan.etiqueta + ' · ' + quien + ': no se pudo (' + limpiar(d.error || d.stderr || ('HTTP ' + status), 120) + ').';
}

/* ---------- entreventanas (separadores) de la ventana ---------- */
export const SPLIT_DEFECTO = Object.freeze({ c1: 0.34, c2: 0.33, abajo: 120, tablaF: 110, tablaG: 110, tablaM: 110 });
export const COL_MIN = 0.12;      // fracción mínima de cada columna
export const ABAJO_MIN = 40;      // px mínimos del registro de eventos
export const TABLA_MIN = 40;      // px mínimos de cada tabla de métricas
export const VIS_MIN = 90;        // px mínimos de la vista (cara / gemelo / mando)
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null));

/** Lo guardado → {c1, c2 (fracciones de las dos primeras columnas), abajo, tablaF, tablaG (px)}. Basura → por defecto. */
export function leerSplit(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  let c1 = num(o.c1), c2 = num(o.c2);
  if (c1 == null || c1 < COL_MIN || c1 > 1 - 2 * COL_MIN) c1 = SPLIT_DEFECTO.c1;
  if (c2 == null || c2 < COL_MIN || c1 + c2 > 1 - COL_MIN) c2 = Math.min(SPLIT_DEFECTO.c2, 1 - COL_MIN - c1);
  const px = (v, d, min) => { const n = num(v); return n != null && n >= min && n <= 4000 ? Math.round(n) : d; };
  return {
    c1: Math.round(c1 * 1000) / 1000, c2: Math.round(c2 * 1000) / 1000,
    abajo: px(o.abajo, SPLIT_DEFECTO.abajo, ABAJO_MIN), tablaF: px(o.tablaF, SPLIT_DEFECTO.tablaF, TABLA_MIN), tablaG: px(o.tablaG, SPLIT_DEFECTO.tablaG, TABLA_MIN), tablaM: px(o.tablaM, SPLIT_DEFECTO.tablaM, TABLA_MIN),
  };
}

/** Mover el separador vertical `cual` (1 = entre físico y gemelo, 2 = entre gemelo y flota) hasta la fracción `x` (0..1). */
export function moverColumna(s, cual, x) {
  const v = leerSplit(s), f = Math.max(0, Math.min(1, Number(x) || 0));
  if (cual === 1) {
    const fin = v.c1 + v.c2;
    const c1 = Math.max(COL_MIN, Math.min(fin - COL_MIN, f));
    return { ...v, c1: Math.round(c1 * 1000) / 1000, c2: Math.round((fin - c1) * 1000) / 1000 };
  }
  const c2 = Math.max(COL_MIN, Math.min(1 - COL_MIN - v.c1, f - v.c1));
  return { ...v, c2: Math.round(c2 * 1000) / 1000 };
}

/** Alto en px limitado entre `min` y lo que deja `disponible - resto`. */
export function limitarAlto(px, disponible, min, resto) {
  const d = Number(disponible) || 0, m = Number(min) || 0;
  const max = Math.max(m, d - (Number(resto) || 0));
  return Math.round(Math.max(m, Math.min(max, Number(px) || m)));
}
