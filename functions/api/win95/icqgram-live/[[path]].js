/*
 * ICQGram Live: Pages autoriza a una persona y llama al Worker privado por binding.
 * /api/* no pasa por la puerta general: esta comprobación es obligatoria aquí.
 * Ni la cookie, ni el email, ni las claves de Telegram se entregan al navegador.
 */
import { verificar, leerCookie, secretoValido } from '../../../_puerta.js';
import { CABECERAS_SUPERPROTEGIDA } from '../../../_zona-superprotegida.js';

const MAX_BODY = 32768;
const MAX_RESPONSE = 2 * 1024 * 1024;
const METHODS = Object.freeze({ status: 'GET', dialogs: 'GET', search: 'POST', messages: 'GET', login: 'POST', send: 'POST', logout: 'POST', media: 'GET', upload: 'POST' });
const MAX_MEDIA = 20 * 1024 * 1024;
const ERRORS = new Set([
  'cloud_unavailable', 'configuration_required', 'credentials_missing', 'secret_store_unavailable',
  'login_required', 'not_authorized', 'phone_invalid', 'code_invalid', 'code_expired',
  'password_required', 'password_invalid', 'rate_limited', 'flood_wait', 'session_expired',
  'invalid_chat', 'invalid_message', 'send_failed', 'telegram_unavailable', 'bad_request',
  'not_found', 'method_not_allowed', 'login_in_progress', 'conflict', 'session_not_saved',
  'session_persist_failed', 'request_too_large',
]);

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8', ...CABECERAS_SUPERPROTEGIDA,
    'Cross-Origin-Resource-Policy': 'same-origin', Vary: 'Cookie', ...extra,
  },
});

// Los límites se aplican a los bytes recibidos, también sin Content-Length.
async function boundedJSON(message, max) {
  const declared = message.headers.get('Content-Length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > max)) throw new RangeError();
  if (!message.body) throw new SyntaxError();
  const reader = message.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) { await reader.cancel(); throw new RangeError(); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

async function ownerId(secret, email) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signed = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode('icqgram-live-owner-v1\0' + email)));
  return [...signed].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const text = (value, max = 4096) => typeof value === 'string' ? value.slice(0, max) : '';
const id = (value) => typeof value === 'string' ? value.slice(0, 256) : Number.isSafeInteger(value) ? value : null;
function person(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return { id: id(value.id), name: text(value.name, 256), firstName: text(value.firstName, 256), lastName: text(value.lastName, 256), username: text(value.username, 256) };
}
function message(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result = { id: id(value.id), text: text(value.text, 16384), out: value.out === true };
  if (typeof value.date === 'string') result.date = text(value.date, 64);
  else if (Number.isFinite(value.date)) result.date = value.date;
  if (typeof value.sender === 'string') result.sender = text(value.sender, 256);
  else if (value.sender) result.sender = person(value.sender);
  if (value.replyTo != null) result.replyTo = id(value.replyTo);
  const m = value.media;
  if (m && typeof m === 'object' && !Array.isArray(m) && ['imagen', 'gif', 'video', 'voz', 'audio', 'sticker', 'archivo', 'otro'].includes(m.clase)) {
    result.media = {
      clase: m.clase, tipo: text(m.tipo, 120), nombre: text(m.nombre, 160),
      bytes: Number.isFinite(m.bytes) && m.bytes >= 0 ? Math.min(m.bytes, 4e9) : 0,
    };
    if (typeof m.emoji === 'string' && m.emoji) result.media.emoji = text(m.emoji, 16);
  }
  return result;
}

// Lista cerrada: incluso un fallo del Worker no puede devolver sesión, API hash o stack.
function publicBody(action, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (data.ok !== true) {
    const result = { ok: false, error: ERRORS.has(data.error) ? data.error : 'telegram_unavailable' };
    if (Number.isSafeInteger(data.retryAfter) && data.retryAfter >= 0 && data.retryAfter <= 86400) result.retryAfter = data.retryAfter;
    return result;
  }
  const out = { ok: true, cloud: true };
  if (action === 'status' || action === 'login' || action === 'logout') {
    if (action === 'status' || typeof data.configured === 'boolean') out.configured = data.configured === true;
    out.authorized = data.authorized === true;
    if (['code', 'password', 'ready'].includes(data.stage)) out.stage = data.stage;
    if (data.me) out.me = person(data.me);
  }
  if (action === 'dialogs' || action === 'search') {
    if (action === 'dialogs' && data.search === true) out.search = true;
    if (!Array.isArray(data.dialogs)) return null;
    out.dialogs = data.dialogs.slice(0, action === 'search' ? 40 : 100).filter((d) => d && typeof d === 'object').map((d) => {
      const dialog = { id: id(d.id), title: text(d.title, 512), unread: Number.isSafeInteger(d.unread) && d.unread > 0 ? d.unread : 0 };
      if (typeof d.lastMessage === 'string') dialog.lastMessage = text(d.lastMessage, 16384);
      else if (d.lastMessage) dialog.lastMessage = message(d.lastMessage);
      if (typeof d.date === 'string' && Number.isFinite(Date.parse(d.date))) dialog.date = new Date(d.date).toISOString();
      else if (Number.isFinite(d.date)) dialog.date = d.date;
      if (typeof d.username === 'string' && d.username) dialog.username = text(d.username, 256);
      if (Array.isArray(d.usernames)) dialog.usernames = d.usernames.filter(u => typeof u === 'string' && u).slice(0, 10).map(u => text(u, 256));
      if (d.self === true) dialog.self = true;
      return dialog;
    });
  }
  if (action === 'messages') {
    if (!Array.isArray(data.messages)) return null;
    out.messages = data.messages.slice(0, 100).map(message).filter(Boolean);
  }
  if (action === 'send') {
    out.sent = data.sent === true;
    if (data.id != null) out.id = id(data.id);
    if (data.message) out.message = message(data.message);
    if (typeof data.duplicate === 'boolean') out.duplicate = data.duplicate;
  }
  return out;
}

function input(action, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const keys = Object.keys(data);
  if (action === 'logout') return keys.length === 0 ? {} : null;
  if (action === 'search') {
    if (keys.length !== 1 || typeof data.q !== 'string') return null;
    const q = data.q.trim();
    return q.replace(/^@+/, '').trim().length >= 2 && q.length <= 64 && ![...q].some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) ? { q } : null;
  }
  if (action === 'login') {
    if (keys.length !== 1 || !['phone', 'code', 'password'].includes(keys[0])) return null;
    const field = keys[0], value = data[field];
    const max = field === 'password' ? 256 : field === 'phone' ? 32 : 16;
    return typeof value === 'string' && value.length > 0 && value.length <= max ? { [field]: value } : null;
  }
  if (keys.some((k) => !['chatId', 'text', 'replyTo', 'idempotencyKey'].includes(k))) return null;
  if (typeof data.chatId !== 'string' || !data.chatId || data.chatId.length > 256 || /[\u0000-\u001f]/.test(data.chatId)) return null;
  if (typeof data.text !== 'string' || !data.text.trim() || data.text.length > 4096) return null;
  if (typeof data.idempotencyKey !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(data.idempotencyKey)) return null;
  if (data.replyTo != null && (!Number.isSafeInteger(data.replyTo) || data.replyTo <= 0)) return null;
  return { chatId: data.chatId, text: data.text, ...(data.replyTo == null ? {} : { replyTo: data.replyTo }), idempotencyKey: data.idempotencyKey };
}

export async function onRequest({ request, env }) {
  try {
    if (!secretoValido(env?.PUERTA_FIRMA)) return json({ ok: false, error: 'cloud_unavailable' }, 503);
    const session = await verificar(env.PUERTA_FIRMA, leerCookie(request), undefined, { dispositivo: true, invitado: true });
    if (!session) return json({ ok: false, error: 'login_required' }, 401);
    if (session.t !== 'persona') return json({ ok: false, error: 'not_authorized' }, 403);
    const email = session.s.trim().toLowerCase();
    if (session.s.length >= 80 || !/^[^\s@]+@[^\s@]+$/.test(email)) return json({ ok: false, error: 'not_authorized' }, 403);

    const url = new URL(request.url);
    const action = /^\/api\/win95\/icqgram-live\/([a-z]+)\/?$/.exec(url.pathname)?.[1];
    if (!Object.hasOwn(METHODS, action || '')) return json({ ok: false, error: 'not_found' }, 404);
    if (request.method !== METHODS[action]) return json({ ok: false, error: 'method_not_allowed' }, 405, { Allow: METHODS[action] });
    const site = request.headers.get('Sec-Fetch-Site');
    if (site && site !== 'same-origin') return json({ ok: false, error: 'not_authorized' }, 403);
    if (request.method === 'POST' && (request.headers.get('Origin') !== url.origin || request.headers.get('X-ICQGram-Live') !== '1')) {
      return json({ ok: false, error: 'not_authorized' }, 403);
    }
    let body;
    if (request.method === 'POST') {
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) return json({ ok: false, error: 'bad_request' }, 415);
      try { body = input(action, await boundedJSON(request, MAX_BODY)); }
      catch (error) { return json({ ok: false, error: 'bad_request' }, error instanceof RangeError ? 413 : 400); }
      if (!body) return json({ ok: false, error: 'bad_request' }, 400);
    }
    if (action === 'media' || action === 'upload') return await mediaProxy({ request, env, url, action, email });
    const target = new URL('https://icqgram-live.internal/' + action);
    if (action === 'messages') {
      const chatId = url.searchParams.get('chatId');
      if (typeof chatId !== 'string' || !chatId || chatId.length > 256 || /[\u0000-\u001f]/.test(chatId)) return json({ ok: false, error: 'invalid_chat' }, 400);
      target.searchParams.set('chatId', chatId);
    }
    if (!env.ICQGRAM_LIVE || typeof env.ICQGRAM_LIVE.fetch !== 'function') {
      return json({ ok: false, cloud: true, configured: false, authorized: false, error: 'cloud_unavailable' }, 503);
    }
    const secret = secretoValido(env.ICQGRAM_LIVE_IDENTITY_KEY) ? env.ICQGRAM_LIVE_IDENTITY_KEY : env.PUERTA_FIRMA;
    const headers = new Headers({ Accept: 'application/json', 'X-ICQGram-Owner': await ownerId(secret, email) });
    const apiId = String(env.TELEGRAM_API_ID || '').trim(), apiHash = String(env.TELEGRAM_API_HASH || '').trim();
    if (/^[1-9]\d{0,9}$/.test(apiId) && Number(apiId) <= 2147483647 && /^[0-9a-f]{32}$/i.test(apiHash)) {
      headers.set('X-ICQGram-Api-Id', apiId);
      headers.set('X-ICQGram-Api-Hash', apiHash.toLowerCase());
    }
    if (body) headers.set('Content-Type', 'application/json');
    const upstream = await env.ICQGRAM_LIVE.fetch(new Request(target, {
      method: request.method, headers, ...(body ? { body: JSON.stringify(body) } : {}),
      redirect: 'manual', signal: AbortSignal.timeout(30000),
    }));
    if (upstream.status < 200 || upstream.status >= 600 || (upstream.status >= 300 && upstream.status < 400)) return json({ ok: false, error: 'cloud_unavailable' }, 502);
    let data;
    try { data = publicBody(action, await boundedJSON(upstream, MAX_RESPONSE)); }
    catch (_) { return json({ ok: false, error: 'cloud_unavailable' }, 502); }
    if (!data) return json({ ok: false, error: 'cloud_unavailable' }, 502);
    return json(data, upstream.status);
  } catch (_) {
    return json({ ok: false, error: 'cloud_unavailable' }, 503);
  }
}

// Adjuntos Live (Carlos pt1454u, 31-12-2026): misma autorización de persona que el resto de Live.
async function mediaProxy({ request, env, url, action, email }) {
  const chatId = url.searchParams.get('chatId') || '';
  if (!/^-?\d{1,16}$/.test(chatId)) return json({ ok: false, error: 'invalid_chat' }, 400);
  const target = new URL('https://icqgram-live.internal/' + action);
  target.searchParams.set('chatId', chatId);
  if (action === 'media') {
    const mid = url.searchParams.get('id') || '';
    if (!/^\d{1,12}$/.test(mid)) return json({ ok: false, error: 'bad_request' }, 400);
    target.searchParams.set('id', mid);
    if (url.searchParams.get('descargar') === '1') target.searchParams.set('descargar', '1');
  } else {
    const key = url.searchParams.get('idempotencyKey') || '';
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(key)) return json({ ok: false, error: 'invalid_message' }, 400);
    target.searchParams.set('idempotencyKey', key);
    const reply = url.searchParams.get('replyTo');
    if (reply) {
      if (!/^\d{1,12}$/.test(reply)) return json({ ok: false, error: 'invalid_message' }, 400);
      target.searchParams.set('replyTo', reply);
    }
    const len = Number(request.headers.get('Content-Length') || 0);
    if (len > MAX_MEDIA) return json({ ok: false, error: 'request_too_large' }, 413);
  }
  if (!env.ICQGRAM_LIVE || typeof env.ICQGRAM_LIVE.fetch !== 'function') return json({ ok: false, error: 'cloud_unavailable' }, 503);
  const secret = secretoValido(env.ICQGRAM_LIVE_IDENTITY_KEY) ? env.ICQGRAM_LIVE_IDENTITY_KEY : env.PUERTA_FIRMA;
  const headers = new Headers({ 'X-ICQGram-Owner': await ownerId(secret, email) });
  const apiId = String(env.TELEGRAM_API_ID || '').trim(), apiHash = String(env.TELEGRAM_API_HASH || '').trim();
  if (/^[1-9]\d{0,9}$/.test(apiId) && Number(apiId) <= 2147483647 && /^[0-9a-f]{32}$/i.test(apiHash)) {
    headers.set('X-ICQGram-Api-Id', apiId);
    headers.set('X-ICQGram-Api-Hash', apiHash.toLowerCase());
  }
  let body;
  if (action === 'upload') {
    for (const h of ['X-ICQGram-Nombre', 'X-ICQGram-Texto', 'X-ICQGram-Sticker', 'Content-Type']) {
      const v = request.headers.get(h);
      if (v && v.length <= 1024) headers.set(h, v);
    }
    body = new Uint8Array(await request.arrayBuffer());
    if (body.byteLength > MAX_MEDIA) return json({ ok: false, error: 'request_too_large' }, 413);
  }
  let upstream;
  try {
    upstream = await env.ICQGRAM_LIVE.fetch(new Request(target, {
      method: request.method, headers, ...(body ? { body } : {}), redirect: 'manual', signal: AbortSignal.timeout(60000),
    }));
  } catch (_) { return json({ ok: false, error: 'telegram_unavailable' }, 502); }
  const ct = upstream.headers.get('Content-Type') || '';
  if (action === 'media' && upstream.ok && !/application\/json/.test(ct)) {
    const out = new Headers({
      'Content-Type': ct || 'application/octet-stream', 'Cache-Control': 'private, max-age=600',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin', Vary: 'Cookie',
    });
    const cd = upstream.headers.get('Content-Disposition');
    if (cd) out.set('Content-Disposition', cd);
    return new Response(upstream.body, { status: 200, headers: out });
  }
  let data = null;
  try { data = await upstream.json(); } catch (_) {}
  if (!data || typeof data !== 'object') return json({ ok: false, error: 'cloud_unavailable' }, upstream.status === 404 ? 404 : 502);
  if (data.ok !== true) {
    const code = ERRORS.has(data.error) ? data.error : 'telegram_unavailable';
    return json({ ok: false, error: code }, upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502);
  }
  const out = { ok: true, sent: data.sent === true };
  if (data.id != null) out.id = id(data.id);
  if (typeof data.duplicate === 'boolean') out.duplicate = data.duplicate;
  return json(out, upstream.status);
}
