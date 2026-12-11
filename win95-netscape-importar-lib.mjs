/**
 * Netscape de Win95 → «Importar a admira.studio» (Carlos t1533u · 11-dic-2026: «sabiendo que detrás está en Google Chrome,
 * cómo activamos nuestro importador de admira.studio en win95»).
 *
 * Importador usado: AdmiraStudioImporter (el de la extensión de Chrome y de la Demo Ventiladores / Entrenar), por su handoff web
 *   https://www.admira.studio/stock.html?importSource=chrome&importUrl=<YouTube>&importFormat=video&importAutostart=1…
 * que reutiliza el flujo yt-dlp → Stock con la SESIÓN de Carlos (cookie de admira.studio, en su Chrome). La ventana de admira.studio
 * (window.name «admira-importer») avisa a admira.live por postMessage con origen verificado (app.js de admira-studio,
 * importHostReport): {source:'admira-studio-importer', type:'session'|'start'|'result', videoId, ok, id, error}.
 * Para enlaces que NO son de YouTube se abre /importar-enlace (el mismo importador de enlaces multimedia que usa la extensión),
 * con la URL ya cargada y SIN arrancar sola; esa página no avisa a admira.live: se dice tal cual.
 *
 * Desde r534 (Carlos t1534u · 11-dic-2026: «podemos hacer que la importación no cambie el foco de win95») los vídeos de YouTube
 * van SERVIDOR A SERVIDOR: el Netscape llama a /api/win95/importar de admira.live (misma puerta que Entrenar: pase del consejo
 * o sesión Google, mismo origen) y esa Function pide al nodo admira-tube de la flota (Mac Studio, el mismo yt-dlp → Stock que
 * usa AdmiraStudioImporter) que descargue y publique en el Stock. Sin ventana ni pestaña: el foco se queda en Win95 y el
 * progreso sale de /api/win95/importar?job=…&nodo=…. La ventana de admira.studio queda solo como alternativa a mano si la
 * flota no responde (botón «Abrir en admira.studio»), y para las webs que no son de YouTube.
 * Lógica PURA (sin DOM ni red).
 */
export const STUDIO_STOCK = 'https://www.admira.studio/stock.html';
export const STUDIO_ENLACE = 'https://www.admira.studio/importar-enlace/';
export const VENTANA_IMPORTADOR = 'admira-importer';
export const ORIGENES_STUDIO = Object.freeze(['https://admira.studio', 'https://www.admira.studio']);
export const ORIGEN_AVISO = 'admira-studio-importer';
export const ESPERA_AVISO_MS = 45000;      // sin ningún aviso de admira.studio en este tiempo → «sin aviso» (no se inventa un resultado)
export const ESPERA_RESULTADO_MS = 15 * 60 * 1000;
export const ESPERA_SERVIDOR_MS = 35 * 60 * 1000;   // el nodo abandona a los 31 min (tubePublishToStockWhenReady)
export const API_IMPORTAR = '/api/win95/importar';
export const FALLOS_SONDEO = 6;                    // sondeos seguidos sin respuesta → «no contesta» (sin inventar)
export const ETIQUETAS = 'win95, netscape';

const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS_YT = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);

/** ID de vídeo de YouTube de una URL (watch, youtu.be, shorts, embed, live, v). '' si no es un vídeo. */
export function idYoutube(url) {
  try {
    const u = new URL(String(url || '').trim());
    const h = u.hostname.toLowerCase();
    let id = '';
    if (h === 'youtu.be') id = u.pathname.split('/').filter(Boolean)[0] || '';
    else if (HOSTS_YT.has(h)) {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else id = (u.pathname.match(/^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:\/|$)/) || [])[1] || '';
    }
    return ID.test(id) ? id : '';
  } catch (_) { return ''; }
}

/** URL canónica del vídeo (la original de YouTube, no el embed ni el tiempo ni la lista). */
export function urlYoutube(id) { return ID.test(String(id || '')) ? 'https://www.youtube.com/watch?v=' + id : ''; }

/**
 * ¿Qué se puede importar de la URL que se está viendo?
 *   {tipo:'youtube', id, url, destino}  vídeo de YouTube → handoff de AdmiraStudioImporter (con aviso de vuelta)
 *   {tipo:'enlace',  url, destino}      otra web http(s) pública → /importar-enlace (sin autostart ni aviso)
 *   {tipo:'', motivo}                   nada que importar (página interna, sin dirección, no http)
 */
export function planImportacion(urlActual, opciones = {}) {
  const raw = String(urlActual || '').trim();
  if (!raw) return { tipo: '', motivo: 'No hay ninguna página web abierta.' };
  let u;
  try { u = new URL(raw); } catch (_) { return { tipo: '', motivo: 'Esta página no tiene una dirección web que importar.' }; }
  if (!/^https?:$/.test(u.protocol)) return { tipo: '', motivo: 'Solo se pueden importar direcciones http o https.' };
  const host = u.hostname.toLowerCase();
  if (/(^|\.)admira\.(live|studio|store|tv|app|biz)$/.test(host) || host === 'localhost' || /^[\d.]+$/.test(host)) {
    return { tipo: '', motivo: 'Esta dirección es de AdmiraNeXT o local: no es un vídeo externo que importar.' };
  }
  const comentario = String(opciones.comentario || 'Importado desde Netscape de Win95 (admira.live)').slice(0, 500);
  const id = idYoutube(raw);
  if (id) {
    const url = urlYoutube(id);
    const q = new URLSearchParams({ importSource: 'chrome', importUrl: url, importFormat: 'video', importAutostart: '1', importComment: comentario, importTags: ETIQUETAS });
    return { tipo: 'youtube', id, url, destino: STUDIO_STOCK + '?' + q.toString() };
  }
  if (HOSTS_YT.has(host) || host === 'youtu.be') return { tipo: '', motivo: 'Esta página de YouTube no es un vídeo (abre un vídeo o un Short para importarlo).' };
  const q = new URLSearchParams({ importUrl: u.toString(), importComment: comentario, importTags: ETIQUETAS });
  return { tipo: 'enlace', url: u.toString(), destino: STUDIO_ENLACE + '?' + q.toString() };
}

/** ¿Es un aviso válido de la ventana de admira.studio (origen verificado, forma esperada, mismo vídeo)? */
export function esAviso(origin, data, idEsperado) {
  return ORIGENES_STUDIO.includes(String(origin || '')) && !!data && typeof data === 'object' && data.source === ORIGEN_AVISO
    && ['session', 'start', 'result'].includes(data.type) && ID.test(String(data.videoId || '')) && (!idEsperado || data.videoId === idEsperado);
}

export const FASE = Object.freeze({
  ENVIADO: 'enviado', SESION: 'sesion', IMPORTANDO: 'importando', EN_STOCK: 'enstock', ERROR: 'error', BLOQUEADA: 'bloqueada', SIN_AVISO: 'sinaviso', ENLACE: 'enlace', SUBIENDO: 'subiendo',
});
const FINALES = new Set([FASE.EN_STOCK, FASE.ERROR, FASE.BLOQUEADA]);
export const esFinal = (fase) => FINALES.has(fase);

/** Estado inicial de una importación. */
export function nueva(plan, ahora = 0, modo = 'ventana') {
  if (!plan || !plan.tipo) return null;
  const servidor = modo === 'servidor' && plan.tipo === 'youtube';
  return { tipo: plan.tipo, modo: servidor ? 'servidor' : 'ventana', id: plan.id || '', url: plan.url, fase: plan.tipo === 'youtube' ? FASE.ENVIADO : FASE.ENLACE,
    stockId: '', error: '', desde: ahora, formato: '', job: '', nodo: 0, bytes: 0, total: 0, fallos: 0, yaEstaba: false, alternativa: false };
}

/** Cuerpo del POST a /api/win95/importar (modo servidor). qa:true añade la etiqueta qa-win95 (pruebas que se pueden borrar). */
export function pedidoServidor(plan, titulo, qa) {
  return { origen: 'netscape', id: plan && plan.id || '', titulo: String(titulo || '').slice(0, 180), qa: qa === true };
}
const limpiaId = (v) => String(v || '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 80);
const ERRORES_API = {
  sesion: 'Tu sesión de admira.live ha caducado: vuelve a entrar en admira.live y pulsa otra vez «Importar a admira.studio».',
  origen: 'admira.live rechazó la petición (origen distinto).',
  id: 'Ese vídeo de YouTube no tiene un id válido.',
  json: 'Petición mal formada al importador.',
  grande: 'Petición demasiado grande para el importador.',
};
/** Respuesta del POST: trabajo en marcha, ya estaba en el Stock, o error claro. */
export function aplicarArranque(est, status, d) {
  if (!est || est.modo !== 'servidor') return est;
  d = d && typeof d === 'object' ? d : {};
  if (d.ok && d.yaEnStock) return { ...est, fase: FASE.EN_STOCK, stockId: limpiaId(d.stockId), yaEstaba: true, error: '' };
  if (d.ok && /^[a-z0-9_-]{1,160}$/i.test(String(d.job || ''))) return { ...est, fase: FASE.IMPORTANDO, job: String(d.job), nodo: Number(d.nodo) || 0, error: '', fallos: 0 };
  const cod = String(d.error || '');
  if (status === 401 || cod === 'sesion') return { ...est, fase: FASE.ERROR, error: ERRORES_API.sesion };
  if (ERRORES_API[cod]) return { ...est, fase: FASE.ERROR, error: ERRORES_API[cod] };
  const red = !status;
  return { ...est, fase: FASE.ERROR, alternativa: true,
    error: red ? 'No se pudo contactar con admira.live para importar (¿sin red?).'
      : 'El importador de la flota (admira-tube, Mac Studio) no responde: ' + (cod.slice(0, 120) || 'HTTP ' + status) + '. Puedes reintentar o abrirlo en admira.studio.' };
}
/** Respuesta de un sondeo GET ?job=…: queued/running → importando (MB), done → subiendo, published → en Stock con id, error. */
export function aplicarEstadoNodo(est, status, d, ahora) {
  if (!est || est.modo !== 'servidor' || FINALES.has(est.fase)) return est;
  d = d && typeof d === 'object' ? d : null;
  if (!d || !status || status === 502 || (status >= 500 && !d.state)) {
    const fallos = (est.fallos || 0) + 1;
    return fallos >= FALLOS_SONDEO ? { ...est, fallos, fase: FASE.SIN_AVISO } : { ...est, fallos };
  }
  if (status === 401) return { ...est, fase: FASE.ERROR, error: ERRORES_API.sesion };
  const st = String(d.state || ''), base = { ...est, fallos: 0, bytes: Number(d.size) || est.bytes || 0, total: Number(d.total) || est.total || 0 };
  if (st === 'published') return { ...base, fase: FASE.EN_STOCK, stockId: limpiaId(d.assetId), error: '' };
  if (st === 'done') return { ...base, fase: FASE.SUBIENDO };
  if (st === 'error') return { ...base, fase: FASE.ERROR, alternativa: true, error: 'El importador falló: ' + (String(d.error || d.detail || '').slice(0, 160) || 'sin detalle') };
  if (st === 'notfound') return { ...base, fase: FASE.ERROR, alternativa: true, error: 'El nodo admira-tube ya no tiene ese trabajo (¿se reinició?). Comprueba el Stock o vuelve a importarlo.' };
  const fase = est.fase === FASE.SUBIENDO ? FASE.SUBIENDO : FASE.IMPORTANDO;
  return alPasarElTiempo({ ...base, fase }, ahora == null ? est.desde : ahora);
}
/** ¿Hay que seguir preguntando al servidor? */
export function sigueSondeo(est) { return !!est && est.modo === 'servidor' && !!est.job && (est.fase === FASE.IMPORTANDO || est.fase === FASE.SUBIENDO); }
/** La ventana no se pudo abrir (bloqueador de ventanas emergentes). */
export function bloqueada(est) { return est ? { ...est, fase: FASE.BLOQUEADA, error: 'El navegador bloqueó la ventana de admira.studio: permite ventanas emergentes para admira.live.' } : est; }

/** Aplica un aviso de admira.studio. Un estado final no retrocede (un «session» tardío no pisa un resultado). */
export function aplicarAviso(est, data) {
  if (!est || est.tipo !== 'youtube' || !data) return est;
  if (est.fase === FASE.EN_STOCK) return est;
  if (data.type === 'session') {
    if (data.sesion === false) return { ...est, fase: FASE.ERROR, error: 'admira.studio pide iniciar sesión: inicia sesión en esa ventana y vuelve a pulsar «Importar a admira.studio».' };
    return est.fase === FASE.IMPORTANDO ? est : { ...est, fase: FASE.SESION, error: '' };
  }
  if (data.type === 'start') return { ...est, fase: FASE.IMPORTANDO, error: '', formato: String(data.formato || est.formato || '') };
  if (data.type === 'result') {
    if (data.ok) return { ...est, fase: FASE.EN_STOCK, stockId: String(data.id || '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 80), error: '' };
    const motivo = data.reason === 'sesion' ? 'admira.studio pide iniciar sesión: inicia sesión en esa ventana y vuelve a intentarlo.'
      : data.reason === 'nodos' ? 'Los importadores de admira.studio no responden ahora mismo. Inténtalo en unos minutos.'
      : (String(data.error || '').slice(0, 160) || 'El importador no pudo completar la importación.');
    return { ...est, fase: FASE.ERROR, error: motivo };
  }
  return est;
}
/** Si pasó el tiempo sin avisos: se dice tal cual, sin inventar éxito ni fallo. */
export function alPasarElTiempo(est, ahora) {
  if (!est || est.tipo !== 'youtube' || FINALES.has(est.fase)) return est;
  const t = ahora - (est.desde || 0);
  if (est.fase === FASE.ENVIADO && t >= ESPERA_AVISO_MS) return { ...est, fase: FASE.SIN_AVISO };
  if (est.modo === 'servidor') return (est.fase === FASE.IMPORTANDO || est.fase === FASE.SUBIENDO) && t >= ESPERA_SERVIDOR_MS ? { ...est, fase: FASE.SIN_AVISO } : est;
  if (est.fase === FASE.IMPORTANDO && t >= ESPERA_RESULTADO_MS) return { ...est, fase: FASE.SIN_AVISO };
  return est;
}
/** Enlace a la pieza en el Stock (solo con el id confirmado por admira.studio). */
export function urlPieza(est) {
  if (!est || !est.stockId) return '';
  return STUDIO_STOCK + '?type=video&highlight=' + encodeURIComponent(est.stockId);
}
/** Texto de cada fase para la ventana del Win95. */
export function textoFase(est) {
  if (!est) return '';
  if (est.modo === 'servidor') {
    const mb = (n) => (n / 1048576).toFixed(1);
    switch (est.fase) {
      case FASE.ENVIADO: return 'Enviando al importador de la flota (yt-dlp → Stock), sin abrir ventanas…';
      case FASE.IMPORTANDO: return 'Importando el vídeo al Stock (yt-dlp → Stock)' + (est.bytes ? ' · ' + mb(est.bytes) + (est.total ? ' de ' + mb(est.total) : '') + ' MB' : '') + '. Puedes seguir usando Win95; se avisa aquí al terminar.';
      case FASE.SUBIENDO: return 'Descargado' + (est.bytes ? ' (' + mb(est.bytes) + ' MB)' : '') + '. Publicando en el Stock de admira.studio…';
      case FASE.EN_STOCK: return est.yaEstaba ? '✓ Ya estaba en el Stock de admira.studio' + (est.stockId ? ' (id ' + est.stockId + ').' : '.')
        : '✓ Importado: el vídeo ya está en el Stock de admira.studio' + (est.stockId ? ' (id ' + est.stockId + ').' : ' (el importador no devolvió el id; búscalo en el Stock).');
      case FASE.ERROR: return '✗ ' + (est.error || 'La importación falló.');
      case FASE.SIN_AVISO: return 'El importador no contesta desde hace un rato; puede seguir trabajando. Mira el Stock de admira.studio en unos minutos o vuelve a pulsar «Importar a admira.studio».';
      default: break;
    }
  }
  switch (est.fase) {
    case FASE.ENVIADO: return 'Enviado a admira.studio. Esperando a que la ventana de admira.studio confirme tu sesión…';
    case FASE.SESION: return 'Sesión de admira.studio confirmada. Preparando la importación…';
    case FASE.IMPORTANDO: return 'Importando el vídeo al Stock (yt-dlp → Stock). Puede tardar unos minutos; se avisa aquí al terminar.';
    case FASE.EN_STOCK: return '✓ Importado: el vídeo ya está en el Stock de admira.studio' + (est.stockId ? ' (id ' + est.stockId + ').' : '.');
    case FASE.ERROR: return '✗ ' + (est.error || 'La importación falló.');
    case FASE.BLOQUEADA: return '✗ ' + est.error;
    case FASE.SIN_AVISO: return 'admira.studio no ha avisado todavía. Mira la ventana «admira-importer»: puede estar pidiendo iniciar sesión o seguir importando. Si no, vuelve a pulsar «Importar a admira.studio».';
    case FASE.ENLACE: return 'Abierto el importador de enlaces de admira.studio con la dirección ya cargada. Revisa los datos y pulsa «Importar en Stock» en esa ventana: admira.studio no avisa de ese resultado a Win95.';
    default: return '';
  }
}
/** Porcentaje orientativo para la barra de estado (no hay % real): solo fases, nada inventado. */
export function pasoBarra(est) {
  if (!est) return 0;
  if (est.modo === 'servidor' && est.fase === FASE.IMPORTANDO) return est.total > 0 ? Math.min(0.85, 0.2 + 0.65 * Math.min(1, est.bytes / est.total)) : 0.4;
  return { enviado: 0.1, sesion: 0.35, importando: 0.6, subiendo: 0.92, enstock: 1, error: 0, bloqueada: 0, sinaviso: 0.15, enlace: 0.3 }[est.fase] || 0;
}

/** La ventana de admira.studio se cerró antes de recibir el resultado: la importación corre en esa página, así que pudo no completarse. */
export function ventanaCerrada(est) {
  if (!est || est.tipo !== 'youtube' || est.modo === 'servidor' || FINALES.has(est.fase)) return est;
  return { ...est, fase: FASE.ERROR, error: 'Se cerró la ventana de admira.studio antes de recibir el resultado: la importación pudo no completarse. Vuelve a pulsar «Importar a admira.studio» y deja esa ventana abierta.' };
}
