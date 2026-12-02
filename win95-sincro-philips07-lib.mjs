/**
 * Panel Win95 «Sincro Philips07» (Documentos / Configuración / Ejecutar «sincro»).
 * Carlos t158u, 2-dic-2026: frame de Ojos Remotos con login, estado de emisión
 * y botones de prueba persona / bici / coche / base.
 * Sin IPs, MACs ni tokens en el cliente.
 */
export const PANEL_ID = 'sincroph';
export const PANEL_TITLE = 'Sincro Philips07';
export const SCREEN_CANONICAL = 'p7-mupi';
export const SCREEN_ALIAS = 'terminator-philips';
export const VIRTUAL_PLAYER = 'xtore-virtual-zapatillas';
export const AUDIENCIA_URL = 'https://admira.tv/api/audiencia-virtual';
export const OJOS_URL = '/api/win95/ojos-remotos';
export const ESTADO_URL = '/api/win95/sincro-philips07';
export const SIN_DATO = 'sin dato';
export const KINDS = Object.freeze({
  persona: 'person',
  bici: 'bicycle',
  coche: 'car',
  base: 'none',
});
export const KIND_LABELS = Object.freeze({
  person: 'persona',
  bicycle: 'bici',
  car: 'coche',
  none: 'base',
  motorcycle: 'moto',
});

export function kindForButton(btn) {
  return KINDS[String(btn || '').trim().toLowerCase()] || null;
}

export function payloadAudiencia(kind) {
  const k = String(kind || '').trim().toLowerCase();
  if (!Object.values(KINDS).includes(k)) return null;
  return { screen: VIRTUAL_PLAYER, kind: k };
}

export function formatHoraMadrid(isoOrDate) {
  if (isoOrDate == null || isoOrDate === '') return SIN_DATO;
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return SIN_DATO;
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);
}

const PRIVADOS = /^(ip|mac|token|secret|password|key|auth|cookie|ssid|host|addr|device|producer|user-agent|ua)$/i;

export function redactar(obj, depth) {
  if (depth > 8) return null;
  if (Array.isArray(obj)) return obj.slice(0, 12).map((x) => redactar(x, (depth || 0) + 1));
  if (!obj || typeof obj !== 'object') return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (PRIVADOS.test(k)) continue;
    if (typeof v === 'string' && /(?:\d{1,3}\.){3}\d{1,3}|(?:[0-9a-f]{2}:){5}[0-9a-f]{2}/i.test(v)) continue;
    out[k] = redactar(v, (depth || 0) + 1);
  }
  return out;
}

/** Estado que puede ver el consejero: pareja, título o «sin dato», nunca telemetría de red. */
export function estadoVisible(opts) {
  const pairing = opts && opts.pairing;
  const now = opts && opts.now;
  const fuente = pairing && pairing.source && pairing.source.screen
    ? pairing.source.screen
    : null;
  const titulo = now && now.item && (now.item.title || now.item.name);
  const hayTelemetria = !!(now && (now.lastSeen || now.item));
  return {
    ok: true,
    pantalla: SCREEN_CANONICAL,
    alias: SCREEN_ALIAS,
    pareja: fuente || SIN_DATO,
    modo: (pairing && pairing.source && pairing.source.mode) || SIN_DATO,
    emite: hayTelemetria && titulo ? String(titulo).slice(0, 180) : SIN_DATO,
    telemetria: hayTelemetria ? 'ok' : SIN_DATO,
    lastSeen: hayTelemetria && now.lastSeen ? now.lastSeen : null,
  };
}

export function cambioObservado(antes, despues) {
  if (!antes || !despues) return false;
  if (antes.emite !== despues.emite && despues.emite && despues.emite !== SIN_DATO) return true;
  if (antes.frameHash && despues.frameHash && antes.frameHash !== despues.frameHash) return true;
  return false;
}

export const CORS_ORIGINS = Object.freeze([
  'https://www.admira.live',
  'https://admira.live',
]);

export function corsPermitido(origin) {
  return CORS_ORIGINS.includes(String(origin || ''));
}
