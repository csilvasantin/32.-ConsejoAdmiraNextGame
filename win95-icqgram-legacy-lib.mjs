// ICQGram · grupo Legacy: lógica sin DOM (bóveda cifrada por usuario, errores y formato).
export const RUTA_CONFIG = '/icqgram-legacy/config';
export const PREFIJO = 'icqgram-legacy:v1:';
export const MAX_TEXTO = 4096;
const enc = new TextEncoder();

const aB64 = (b) => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
const deB64 = (t) => { const s = String(t).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0)); };

// Bóveda de un solo usuario. La clave AES llega del servidor solo con su sesión y nunca se guarda.
export async function crearBoveda({ usuario, clave, almacen, cripto = globalThis.crypto }) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(String(usuario || ''))) throw new Error('usuario');
  const sitio = PREFIJO + usuario, aad = enc.encode(sitio);
  let k = null;
  if (clave) {
    const raw = deB64(clave);
    if (raw.length !== 32) throw new Error('clave');
    k = await cripto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }
  return {
    hay() { try { return !!almacen.getItem(sitio); } catch (_) { return false; } },
    async guardar(sesion) {
      if (!k || typeof sesion !== 'string' || !sesion) throw new Error('boveda');
      const iv = cripto.getRandomValues(new Uint8Array(12));
      const ct = await cripto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, k, enc.encode(sesion));
      almacen.setItem(sitio, JSON.stringify({ iv: aB64(iv), ct: aB64(ct) }));
    },
    async leer() {
      if (!k) return null;
      try {
        const v = almacen.getItem(sitio); if (!v) return null;
        const o = JSON.parse(v);
        return new TextDecoder().decode(await cripto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(o.iv), additionalData: aad }, k, deB64(o.ct)));
      } catch (_) { return null; }
    },
    borrar() { try { almacen.removeItem(sitio); } catch (_) {} },
    olvidar() { k = null; },
  };
}

export async function pedirConfig(f = globalThis.fetch) {
  const r = await f(RUTA_CONFIG, { method: 'POST', cache: 'no-store', credentials: 'same-origin', redirect: 'error', headers: { 'X-ICQGram-Legacy': '1', Accept: 'application/json' } });
  if (r.status === 401 || r.status === 403) return { ok: false, denegado: true, status: r.status };
  if (!r.ok) return { ok: false, status: r.status };
  let d = null; try { d = await r.json(); } catch (_) {}
  return d && d.ok === true && d.usuario ? d : { ok: false, status: r.status };
}

export function normalizarTelefono(t) {
  let s = String(t || '').replace(/[\s().-]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  return /^\+[1-9]\d{6,14}$/.test(s) ? s : '';
}

const ERRORES = {
  PHONE_NUMBER_INVALID: 'Ese número de teléfono no es válido.',
  PHONE_NUMBER_BANNED: 'Telegram tiene bloqueado ese número.',
  PHONE_NUMBER_FLOOD: 'Demasiados intentos con ese número. Prueba más tarde.',
  PHONE_CODE_INVALID: 'El código no es correcto.',
  PHONE_CODE_EMPTY: 'Escribe el código.',
  PHONE_CODE_EXPIRED: 'El código ha caducado. Pide otro.',
  PASSWORD_HASH_INVALID: 'La contraseña no es correcta.',
  API_ID_INVALID: 'Telegram rechaza TELEGRAM_API_ID / TELEGRAM_API_HASH. Revisa la configuración.',
  API_ID_PUBLISHED_FLOOD: 'Telegram ha limitado esta aplicación (api_id publicado).',
  SIGN_UP_REQUIRED: 'Ese número no tiene cuenta de Telegram. Créala antes en la app oficial.',
  USA_QR: 'Telegram pide un paso adicional para este número. Entra con el código QR.',
  AUTH_RESTART: 'Telegram pide empezar de nuevo la conexión.',
  CHAT_WRITE_FORBIDDEN: 'No tienes permiso para escribir en este chat.',
  CHAT_ADMIN_REQUIRED: 'Solo los administradores pueden escribir aquí.',
  USER_IS_BLOCKED: 'No puedes escribir a este usuario.',
  YOU_BLOCKED_USER: 'Tienes bloqueado a este usuario.',
  MESSAGE_TOO_LONG: 'El mensaje es demasiado largo.',
  CHAT_DESCONOCIDO: 'Actualiza la lista de chats e inténtalo de nuevo.',
  RED: 'No se pudo conectar con Telegram. Revisa la conexión.',
};
export function sesionCaducada(e) {
  return !!e && (e.http === 401 && e.codigo !== 'SESSION_PASSWORD_NEEDED' || /^(AUTH_KEY_UNREGISTERED|AUTH_KEY_DUPLICATED|SESSION_REVOKED|SESSION_EXPIRED|USER_DEACTIVATED)/.test(e.codigo || ''));
}
export function textoError(e) {
  const c = String((e && e.codigo) || '');
  if (ERRORES[c]) return ERRORES[c];
  if (/FLOOD|SLOWMODE/.test(c)) return 'Telegram pide esperar' + (e.segundos ? ' ' + e.segundos + ' s' : ' un rato') + ' antes de reintentar.';
  if (sesionCaducada(e)) return 'La sesión de Telegram ya no es válida. Vuelve a conectar.';
  return 'Telegram devolvió un error' + (/^[A-Z0-9_%]{3,60}$/.test(c) ? ' (' + c + ')' : '') + '.';
}

export function viaCodigo(v) {
  return v === 'app' ? 'Te hemos enviado el código a tu app de Telegram.' : v === 'email' ? 'Te hemos enviado el código a tu correo.' : v === 'call' ? 'Telegram te dictará el código por llamada.' : 'Te hemos enviado el código por SMS.';
}

const dos = (n) => String(n).padStart(2, '0');
export function hora(ms, ahora = Date.now()) {
  if (!ms) return '';
  const d = new Date(ms), h = dos(d.getHours()) + ':' + dos(d.getMinutes());
  return d.toDateString() === new Date(ahora).toDateString() ? h : dos(d.getDate()) + '/' + dos(d.getMonth() + 1) + ' ' + h;
}
export function cuerpo(m) {
  if (m.servicio) return '[Aviso del chat]';
  return [m.adjunto ? '[' + m.adjunto + ']' : '', m.texto || ''].filter(Boolean).join(' ') || '[Mensaje sin texto]';
}
export function fusionar(a, b) {
  const mapa = new Map();
  for (const m of [...a, ...b]) mapa.set(m.id, m);
  return [...mapa.values()].sort((x, y) => x.id - y.id);
}
const plano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function filtrar(chats, q) { const t = plano(q).trim(); return t ? chats.filter((c) => plano(c.nombre).includes(t)) : chats; }
export const totalNoLeidos = (chats) => chats.reduce((n, c) => n + (c.noLeidos > 0 ? c.noLeidos : 0), 0);
export const TIPOS = { persona: 'Chat personal', grupo: 'Grupo', canal: 'Canal', bot: 'Bot', guardados: 'Tus notas' };
