/**
 * Demo StreamDeck (Win95 · Documentos / Configuración / Ejecutar «streamdeck» o «demo streamdeck»).
 * Carlos, 2-dic-2026 (t1288u): «vamos con la demo StreamDeck que tiene que lanzar el gemelo digital del
 * StreamDeck y ver la telemetría en tiempo real del objeto físico y del digital».
 *
 * Objeto físico: el Elgato Stream Deck XL conectado a AdmiraNeXT01. Su puente (puente.py, tarea AdmiraStreamDeckBridge)
 * publica cada ~2,5 s la cara 8×4, el perfil, la página, la ficha de teclas y la señal de reposo/activo en la nube
 * de admira.store; el servidor de Win95 la lee con la sesión y aquí se normaliza.
 * Gemelo digital: https://www.admira.store/objeto/stream-deck/ (3D, lee ese mismo estado) y un gemelo 2D con teclas
 * virtuales. Las teclas virtuales SIMULAN: no mandan nada a los players ni al deck (se dice en pantalla).
 *
 * Puro (sin DOM ni red): lo usan la ventana, el servidor y los tests.
 * Sin IPs, MACs, números de serie, usuarios ni claves: todo texto pasa por limpiarTexto().
 */
export const PANEL_ID = 'sdtwin';
export const PANEL_TITLE = 'Demo StreamDeck';
export const ESTADO_URL = '/api/win95/streamdeck';
export const CARA_URL = '/api/win95/streamdeck?cara=1';
export const ORIGEN_ESTADO = 'https://www.admira.store/objeto/stream-deck/api/estado';
export const ORIGEN_CARA = 'https://www.admira.store/objeto/stream-deck/api/face.png';
export const GEMELO_URL = 'https://www.ainimation.studio/digital-twins/stream-deck/';
export const MAQUINA = 'AdmiraNeXT01';
export const MODELO = 'Elgato Stream Deck XL';
export const COLS = 8;
export const FILAS = 4;
export const POLL_MS = 2000;
export const EN_LINEA_MS = 15000;   // como el gemelo: latido de menos de 15 s = en línea
export const RETRASO_MS = 6000;     // más de 6 s sin latido nuevo = sincronía retrasada
export const MAX_EVENTOS = 60;
export const SIN_DATO = 'sin dato';

export const COLUMNAS_FISICO = Object.freeze([['Métrica', 92], ['Valor', 150], ['Hora', 46]]);
export const COLUMNAS_GEMELO = Object.freeze([['Métrica', 92], ['Valor', 150], ['Hora', 46]]);
export const COLUMNAS_EVENTOS = Object.freeze([['Hora', 50], ['Origen', 78], ['Evento', 190], ['Detalle', 420]]);

const ACCIONES = Object.freeze({
  hotkey: 'Atajo de teclado', hotkeyswitch: 'Atajo de teclado', open: 'Abrir app', openurl: 'Abrir web', website: 'Abrir web',
  multimedia: 'Multimedia', multiaction: 'Multiacción', openchild: 'Carpeta', backtoparent: 'Volver', sleep: 'Dormir pantallas',
  brightness: 'Brillo', text: 'Escribir texto', switchprofile: 'Cambiar perfil', 'system.open': 'Abrir app', 'system.website': 'Abrir web',
});

/** Nombre en castellano de la acción de una tecla Elgato (u = UUID sin el prefijo com.elgato.streamdeck.). */
export function accionLegible(u, n) {
  const k = String(u || '').toLowerCase().replace(/^com\.elgato\.streamdeck\./, '');
  const ult = k.split('.').pop();
  if (ACCIONES[k]) return ACCIONES[k];
  if (ACCIONES[ult]) return ACCIONES[ult];
  const nombre = limpiarTexto(n, 40);
  return nombre || 'Acción sin nombre';
}

const RE_IP = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const RE_MAC = /\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi;
const RE_MAIL = /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g;
const RE_CLAVE = /\b(?:sc_[a-f0-9]{16,}|[A-Za-z0-9_-]{32,})\b/g;
const RE_SERIE = /\bCL\d{2}[A-Z0-9]{6,}\b/g;

/** Quita IPs, MACs, correos, claves y números de serie; recorta. */
export function limpiarTexto(t, max) {
  let s = String(t == null ? '' : t).replace(/[\u0000-\u001f]+/g, ' ');
  s = s.replace(RE_IP, '[ip]').replace(RE_MAC, '[mac]').replace(RE_MAIL, '[usuario]').replace(RE_SERIE, '[serie]').replace(RE_CLAVE, '[clave]');
  s = s.trim();
  return s.length > (max || 80) ? s.slice(0, (max || 80) - 1) + '…' : s;
}

function numero(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Hora de Madrid HH:MM:SS (o «—»). */
export function horaMadrid(ms) {
  const n = numero(ms);
  if (n == null || n <= 0) return '—';
  return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(n));
}

/** «hace 3 s», «hace 2 min», «hace 1 h 5 min». */
export function hace(ms) {
  const n = numero(ms);
  if (n == null || n < 0) return SIN_DATO;
  const s = Math.round(n / 1000);
  if (s < 90) return 'hace ' + s + ' s';
  const m = Math.round(s / 60);
  if (m < 90) return 'hace ' + m + ' min';
  const h = Math.floor(m / 60);
  return 'hace ' + h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
}

/**
 * Estado del objeto físico a partir de GET admira.store/objeto/stream-deck/api/estado (ya sin claves).
 * `raw` null o sin ok → «sin datos». `ahora` en ms (reloj de la nube si lo manda el servidor).
 */
export function normalizarFisico(raw, ahora, rttMs) {
  const t = numero(ahora) != null ? numero(ahora) : Date.now();
  if (!raw || typeof raw !== 'object' || raw.ok === false) {
    return { ok: false, enLinea: false, estado: SIN_DATO, visto: null, edadMs: null, rttMs: numero(rttMs), maquina: MAQUINA, modelo: MODELO, teclas: [], teclasConAccion: 0 };
  }
  const nube = numero(raw.ahora) != null ? numero(raw.ahora) : t;
  const visto = numero(raw.visto);
  const edadMs = visto != null ? Math.max(0, nube - visto) : null;
  const enLinea = !!raw.enLinea && edadMs != null && edadMs <= EN_LINEA_MS;
  const rep = raw.reposo && typeof raw.reposo === 'object' ? raw.reposo : null;
  const estado = rep && (rep.estado === 'activo' || rep.estado === 'reposo') ? rep.estado : SIN_DATO;
  const teclas = [];
  const fichas = raw.keys && typeof raw.keys === 'object' ? raw.keys : {};
  for (const clave of Object.keys(fichas).slice(0, COLS * FILAS)) {
    const m = /^(\d+),(\d+)$/.exec(clave);
    if (!m) continue;
    const col = +m[1], fila = +m[2];
    if (col >= COLS || fila >= FILAS) continue;
    const f = fichas[clave] || {};
    teclas.push({ col, fila, titulo: limpiarTexto(f.t, 40), accion: accionLegible(f.u, f.n), estados: numero(f.s) || 1 });
  }
  teclas.sort((a, b) => a.fila - b.fila || a.col - b.col);
  return {
    ok: true,
    enLinea,
    estado,
    visto,
    edadMs,
    rttMs: numero(rttMs),
    maquina: MAQUINA,
    modelo: MODELO,
    pageId: String(raw.pageId || '').replace(/[^0-9a-f]/gi, '').slice(0, 8),
    pagina: limpiarTexto(raw.pageName, 60) || SIN_DATO,
    perfil: limpiarTexto(raw.profileName, 60) || SIN_DATO,
    paginas: numero(raw.pages),
    indicePagina: numero(raw.pageIndex),
    carpeta: !!raw.folder,
    teclasConAccion: Math.max(teclas.length, numero(raw.keyCount) || 0),
    hash: limpiarTexto(raw.hash, 16),
    desde: rep ? numero(rep.desde) : null,
    emision: rep && rep.pieza && typeof rep.pieza === 'object' ? limpiarTexto(rep.pieza.title, 90) : '',
    playlist: rep && rep.playlist && typeof rep.playlist === 'object' ? limpiarTexto(rep.playlist.name, 50) : '',
    teclas,
  };
}

/** Sincronía físico → gemelo: el gemelo lee el mismo estado cada ~2,5 s; si el puente no late, no hay nada que sincronizar. */
export function estadoSincro(f, ahora) {
  if (!f || !f.ok) return { codigo: 'sin-datos', texto: 'Sin datos de la nube', retrasoMs: null };
  if (!f.enLinea) return { codigo: 'sin-puente', texto: 'Puente sin señal · el gemelo muestra la última cara', retrasoMs: f.edadMs };
  if (f.edadMs > RETRASO_MS) return { codigo: 'retrasado', texto: 'Sincronía retrasada', retrasoMs: f.edadMs };
  return { codigo: 'sincronizado', texto: 'Sincronizado', retrasoMs: f.edadMs };
}

/** Estado virtual inicial (teclas del gemelo 2D). Todo simulado. */
export function nuevoVirtual() {
  return { pulsaciones: 0, enviadas: 0, ultima: null, pulsadas: {}, cargado3d: null, caraHash: '', caraEn: null };
}

/**
 * Pulsación en una tecla virtual: SIMULADA. No envía nada (enviadas se queda en 0).
 * Devuelve { v, evento }.
 */
export function pulsarVirtual(v, fila, col, f, ahora) {
  const t = numero(ahora) != null ? numero(ahora) : Date.now();
  const ok = Number.isInteger(fila) && Number.isInteger(col) && fila >= 0 && fila < FILAS && col >= 0 && col < COLS;
  if (!ok) return { v, evento: null };
  const ficha = f && Array.isArray(f.teclas) ? f.teclas.find((k) => k.fila === fila && k.col === col) : null;
  const nombre = ficha ? (ficha.titulo || ficha.accion) : 'tecla ' + (fila * COLS + col + 1);
  const accion = ficha ? ficha.accion : 'sin acción en esta página';
  const nuevo = { ...v, pulsaciones: (v.pulsaciones || 0) + 1, pulsadas: { ...(v.pulsadas || {}), [fila + ',' + col]: t } };
  nuevo.ultima = { ts: t, fila, col, nombre, accion };
  return {
    v: nuevo,
    evento: { ts: t, origen: 'Gemelo', evento: 'Tecla virtual pulsada', detalle: 'fila ' + (fila + 1) + ', columna ' + (col + 1) + ' · «' + nombre + '» · ' + accion + ' · SIMULADA: no se envía a los players' },
  };
}

/** Filas de la retícula «Objeto físico». `ahora` = reloj local para «hace N s». */
export function filasFisico(f, ahora, extra) {
  const t = numero(ahora) != null ? numero(ahora) : Date.now();
  const e = extra || {};
  if (!f || !f.ok) {
    return [{ metrica: 'Conexión', valor: 'Sin datos de la nube', hora: t }, { metrica: 'Máquina', valor: MAQUINA, hora: null }, { metrica: 'Modelo', valor: MODELO, hora: null }];
  }
  const estadoTxt = f.estado === 'activo' ? 'Activo (se ha usado hace poco)' : f.estado === 'reposo' ? 'En reposo (salvapantallas)' : SIN_DATO;
  const filas = [
    { metrica: 'Conexión', valor: f.enLinea ? 'EN LÍNEA' : 'SIN SEÑAL', hora: f.visto },
    { metrica: 'Máquina', valor: f.maquina, hora: null },
    { metrica: 'Modelo', valor: f.modelo + ' · ' + COLS + '×' + FILAS + ' teclas', hora: null },
    { metrica: 'Último latido', valor: f.edadMs != null ? hace(f.edadMs) : SIN_DATO, hora: f.visto },
    { metrica: 'Latencia puente→nube', valor: f.edadMs != null ? f.edadMs + ' ms (edad del latido)' : SIN_DATO, hora: f.visto },
    { metrica: 'Latencia nube→Win95', valor: f.rttMs != null ? f.rttMs + ' ms' : SIN_DATO, hora: t },
    { metrica: 'Uso', valor: estadoTxt, hora: f.desde },
    { metrica: 'Página', valor: f.pagina + (f.paginas ? ' (' + ((f.indicePagina || 0) + 1) + ' de ' + f.paginas + ')' : '') + (f.carpeta ? ' · carpeta' : ''), hora: null },
    { metrica: 'Perfil', valor: f.perfil, hora: null },
    { metrica: 'Teclas con acción', valor: String(f.teclasConAccion), hora: null },
    { metrica: 'Pulsaciones detectadas', valor: String(e.pulsaciones || 0) + ' desde que abriste la ventana', hora: e.ultimaPulsacion || null },
    { metrica: 'Última acción', valor: e.ultimaAccion || 'tecla exacta: sin dato (la nube solo sabe que se usó)', hora: e.ultimaPulsacion || null },
    { metrica: 'Cara (huella)', valor: f.hash || SIN_DATO, hora: e.caraEn || null },
  ];
  if (f.estado === 'reposo' && f.emision) filas.push({ metrica: 'En emisión (reposo)', valor: f.emision, hora: f.desde });
  return filas;
}

/** Filas de la retícula «Gemelo digital». */
export function filasGemelo(f, v, ahora) {
  const t = numero(ahora) != null ? numero(ahora) : Date.now();
  const vv = v || nuevoVirtual();
  const s = estadoSincro(f, t);
  const filas = [
    { metrica: 'Gemelo 3D', valor: vv.cargado3d === true ? 'cargado · lee el estado cada 2,5 s' : vv.cargado3d === false ? 'no se pudo cargar' : 'cargando…', hora: vv.cargado3d ? t : null },
    { metrica: 'Sincronía', valor: s.texto, hora: f && f.visto ? f.visto : null },
    { metrica: 'Retraso de sincronía', valor: s.retrasoMs != null ? s.retrasoMs + ' ms' : SIN_DATO, hora: f && f.visto ? f.visto : null },
    { metrica: 'Cara del gemelo', valor: vv.caraHash ? (f && f.hash && vv.caraHash === f.hash ? vv.caraHash + ' = físico' : vv.caraHash + ' ≠ físico') : SIN_DATO, hora: vv.caraEn },
    { metrica: 'Teclas virtuales', valor: COLS * FILAS + ' (' + (vv.conAccion != null ? vv.conAccion + ' con acción · mando Flota Terminator' : (f && f.ok ? f.teclasConAccion : 0) + ' con acción') + ')', hora: null },
    { metrica: 'Pulsaciones virtuales', valor: String(vv.pulsaciones || 0), hora: vv.ultima ? vv.ultima.ts : null },
    { metrica: 'Acciones enviadas', valor: String(vv.enviadas || 0) + (vv.conAccion != null ? ' · a la flota (órdenes reales)' : ' · modo simulación'), hora: null },
    { metrica: 'Última tecla virtual', valor: vv.ultima ? '«' + vv.ultima.nombre + '» · ' + vv.ultima.accion : '—', hora: vv.ultima ? vv.ultima.ts : null },
  ];
  return filas;
}

/**
 * Eventos entre dos lecturas del físico (prev, cur). Solo cambios REALES. La nube no dice qué tecla se pulsó:
 * cuando el deck está «activo», `desde` es el instante de la última pulsación y cambia con cada una.
 */
export function detectarEventos(prev, cur, ahora) {
  const t = numero(ahora) != null ? numero(ahora) : Date.now();
  const out = [];
  if (!cur) return out;
  if (!prev) return out;
  if (!!prev.enLinea !== !!cur.enLinea) {
    out.push({ ts: t, origen: 'Puente', evento: cur.enLinea ? 'Puente en línea' : 'Puente sin señal', detalle: cur.enLinea ? 'El Stream Deck de ' + MAQUINA + ' vuelve a publicar su estado' : 'No llega latido del deck desde hace más de 15 s' });
  }
  if (cur.ok && prev.ok) {
    if (prev.estado !== cur.estado && (cur.estado === 'activo' || cur.estado === 'reposo')) {
      out.push({ ts: cur.estado === 'activo' && cur.desde ? cur.desde : t, origen: 'Físico', evento: cur.estado === 'activo' ? 'Deck tocado: sale de reposo' : 'Deck en reposo', detalle: cur.estado === 'activo' ? 'Alguien ha pulsado una tecla del XL' : 'Entra el salvapantallas de Elgato' });
    } else if (cur.estado === 'activo' && cur.desde && prev.desde && cur.desde !== prev.desde) {
      out.push({ ts: cur.desde, origen: 'Físico', evento: 'Pulsación en el deck físico', detalle: 'Tecla exacta: sin dato · página «' + cur.pagina + '»' });
    }
    if (prev.pageId && cur.pageId && prev.pageId !== cur.pageId) {
      out.push({ ts: t, origen: 'Físico', evento: 'Cambio de página', detalle: '«' + prev.pagina + '» → «' + cur.pagina + '»' });
    }
    if (prev.hash && cur.hash && prev.hash !== cur.hash) {
      out.push({ ts: t, origen: 'Físico → gemelo', evento: 'Cara actualizada', detalle: 'Huella ' + prev.hash + ' → ' + cur.hash + ' · el gemelo la repinta' });
    }
    if (prev.teclasConAccion !== cur.teclasConAccion) {
      out.push({ ts: t, origen: 'Físico', evento: 'Cambian las teclas con acción', detalle: prev.teclasConAccion + ' → ' + cur.teclasConAccion });
    }
  }
  return out;
}

/** Añade eventos al registro (más recientes primero, tope MAX_EVENTOS). */
export function anotar(registro, eventos) {
  const nuevos = (eventos || []).filter(Boolean).map((e) => ({ ts: numero(e.ts) || Date.now(), origen: limpiarTexto(e.origen, 24), evento: limpiarTexto(e.evento, 60), detalle: limpiarTexto(e.detalle, 160) }));
  return nuevos.concat(registro || []).slice(0, MAX_EVENTOS);
}

/** ¿Ejecutar pide la demo StreamDeck? «streamdeck», «stream deck», «demo streamdeck», «gemelo streamdeck»… */
export function esComandoStreamdeck(raw) {
  const c = String(raw || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\.exe$/, '').replace(/^\/+/, '').replace(/[\s_-]+/g, ' ').trim();
  return /^(demo |gemelo |gemelo digital |telemetria )?stream ?deck( gemelo| gemelo digital| telemetria)?$/.test(c);
}

/** Tecla H: alterna la interfaz limpia (como en Escena 0). Se ignora al escribir. */
export function esTeclaLimpia(ev) {
  if (!ev || ev.ctrlKey || ev.metaKey || ev.altKey) return false;
  const k = String(ev.key || '');
  if (k !== 'h' && k !== 'H') return false;
  const tag = String((ev.target && ev.target.tagName) || '').toLowerCase();
  return !(tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable));
}
