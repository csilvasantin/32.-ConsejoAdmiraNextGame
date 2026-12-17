/**
 * Modo presentaciones (Carlos, 10-dic-2026, t1567u): Inicio → Configuración → «Modo presentaciones…».
 * Un clic en Win95 deja la sala de reuniones de Terminator lista para una visita:
 *   · Philips 86BDL3650Q → el Consejo de admira.live a pantalla completa (la vista de leyendas de la lanzadera).
 *   · Pizarra terminator (AirPlay) → digitalsignage.ai a pantalla completa.
 * Las dos ventanas las abre el MacBookAirRosa (el portátil de la sala), en Chrome modo kiosco con perfiles propios
 * (~/.demo-terminator/philips y ~/.demo-terminator/pizarra), sin tocar el Chrome de cada día ni robar el foco.
 *
 * Camino de la orden (mismo patrón que Dispositivos AdmiraNeXT / la lanzadera: el navegador solo encola):
 *   Win95 (sesión de persona) → POST /api/win95/presentaciones {accion:"lanzar"} → KV
 *   MacBookAirRosa (vigilante com.admiranext.modo-presentaciones, cookie de kiosco de solo lectura)
 *     → GET ?maquina=MacBookAirRosa → ejecuta ~/demo-terminator/modo-presentaciones.sh → POST {accion:"acuse"}.
 * Sin login a mano: la pantalla del Consejo entra con la cookie de kiosco (GET /puerta/kiosco), que la verja reconoce.
 * Puro: sin red ni DOM. Lo usan el endpoint, Win95 y los tests.
 */
export const ACTION = 'modo-presentaciones';
export const LABEL = 'Modo presentaciones…';
export const TITULO = 'Modo presentaciones';
export const MAQUINA = 'MacBookAirRosa';
export const SALA = 'Sala de reuniones de Terminator';
export const KV_KEY = 'win95:modo-presentaciones:v1';
/** Una orden que el portátil no recoge en 3 minutos caduca: nunca se abre una demo «tarde». */
export const ORDEN_VIDA_MS = 3 * 60 * 1000;
export const URL_CONSEJO = 'https://www.admira.live/?autonomo=leyendas&tema=admiranext';
export const URL_DIGITALSIGNAGE = 'https://digitalsignage.ai/';
export const LANZADOR_MAC = '~/demo-terminator/modo-presentaciones.sh';

export const PANTALLAS = Object.freeze([
  Object.freeze({ id: 'philips', nombre: 'Philips 86BDL3650Q', busca: '86BDL', perfil: 'philips', url: URL_CONSEJO, que: 'el Consejo (consejeros)' }),
  Object.freeze({ id: 'pizarra', nombre: 'Pizarra terminator', busca: 'Pizarra', perfil: 'pizarra', url: URL_DIGITALSIGNAGE, que: 'digitalsignage.ai' }),
]);

/** Flags del kiosco en el Mac. Sin --kiosk no es pantalla completa; perfil propio siempre. */
export function chromeKioskArgsMac({ perfilDir, x, y, ancho = 1920, alto = 1080, url } = {}) {
  const perfil = String(perfilDir || '').trim();
  if (!perfil) throw new Error('hace falta un perfil dedicado');
  if (!/^https:\/\//.test(String(url || ''))) throw new Error('url https obligatoria');
  const args = [
    `--user-data-dir=${perfil}`,
    '--kiosk',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-session-crashed-bubble',
    '--noerrdialogs',
    '--disable-translate',
    '--disable-features=Translate,TranslateUI',
    '--autoplay-policy=no-user-gesture-required',
  ];
  if ([x, y, ancho, alto].every(Number.isFinite)) {
    args.push(`--window-position=${Math.round(x)},${Math.round(y)}`);
    args.push(`--window-size=${Math.round(ancho)},${Math.round(alto)}`);
  }
  args.push(String(url));
  return args;
}

export function estadoVacio() { return { v: 1, orden: null, ultima: null }; }

export function normalizarEstado(e) {
  const b = e && typeof e === 'object' ? e : {};
  return { v: 1, orden: b.orden && typeof b.orden === 'object' ? b.orden : null, ultima: b.ultima && typeof b.ultima === 'object' ? b.ultima : null };
}

function limpiaTexto(t, max = 240) { return String(t == null ? '' : t).replace(/[\u0000-\u001f]/g, ' ').slice(0, max); }

/** Nueva orden. Si había una pendiente, la sustituye (el último clic manda). */
export function encolar(estado, { quien = '', ahora = Date.now() } = {}) {
  const e = normalizarEstado(estado);
  const orden = { id: 'mp-' + ahora.toString(36), maquina: MAQUINA, accion: ACTION, creada: ahora, quien: limpiaTexto(quien, 60), estado: 'pendiente' };
  return { estado: { ...e, orden }, orden };
}

export function vigente(orden, ahora = Date.now()) {
  return !!(orden && orden.estado === 'pendiente' && ahora - Number(orden.creada || 0) < ORDEN_VIDA_MS);
}

/** Lo que recoge el portátil: la orden viva para su máquina, o null. */
export function ordenPara(estado, maquina, ahora = Date.now()) {
  const e = normalizarEstado(estado);
  if (String(maquina || '').toLowerCase() !== MAQUINA.toLowerCase()) return null;
  if (!vigente(e.orden, ahora)) return null;
  const { id, accion, creada } = e.orden;
  return { id, accion, creada, pantallas: PANTALLAS.map(({ id: pid, busca, perfil, url }) => ({ id: pid, busca, perfil, url })) };
}

/** Acuse del portátil. Solo cierra la orden que está pendiente y con el mismo id. */
export function anotarAcuse(estado, body, ahora = Date.now()) {
  const e = normalizarEstado(estado);
  const b = body && typeof body === 'object' ? body : {};
  if (!e.orden || String(b.orden || '') !== e.orden.id) return { error: 'orden desconocida' };
  if (e.orden.estado !== 'pendiente') return { error: 'orden ya cerrada' };
  const pantallas = {};
  for (const p of PANTALLAS) {
    const v = b.pantallas && b.pantallas[p.id];
    pantallas[p.id] = v === 'ok' ? 'ok' : (v === 'sin_pantalla' ? 'sin_pantalla' : 'error');
  }
  const cerrada = { ...e.orden, estado: b.ok === true ? 'hecha' : 'fallo', acuse: ahora, pantallas, nota: limpiaTexto(b.nota) };
  return { estado: { ...e, orden: cerrada, ultima: cerrada } };
}

/** Texto para el diálogo de Win95. */
export function resumen(estado, ahora = Date.now()) {
  const e = normalizarEstado(estado);
  const o = e.orden;
  if (!o) return { fase: 'sin_orden', texto: 'Sin órdenes todavía.' };
  if (o.estado === 'pendiente') {
    if (!vigente(o, ahora)) return { fase: 'caducada', id: o.id, texto: 'El portátil de la sala (' + MAQUINA + ') no recogió la orden en 3 minutos. ¿Está encendido y con su vigilante en marcha?' };
    return { fase: 'pendiente', id: o.id, texto: 'Orden enviada a ' + MAQUINA + '. Abriendo las pantallas…' };
  }
  const partes = PANTALLAS.map((p) => {
    const r = o.pantallas && o.pantallas[p.id];
    return p.nombre + ': ' + (r === 'ok' ? p.que + ' a pantalla completa' : r === 'sin_pantalla' ? 'no conectada' : 'error');
  });
  return { fase: o.estado, id: o.id, texto: (o.estado === 'hecha' ? 'Listo. ' : 'Hecho a medias. ') + partes.join(' · ') + (o.nota ? ' (' + o.nota + ')' : '') };
}
