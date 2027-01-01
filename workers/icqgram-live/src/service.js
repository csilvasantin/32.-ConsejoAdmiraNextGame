// Sessions and API credentials must never be written to Durable Object storage.
// Persistent records below contain only hashes, timestamps and sent message IDs.
export const RESPONSE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};
export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: RESPONSE_HEADERS });
const OWNER = /^[a-f0-9]{64}$/;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const METHODS = { status: 'GET', login: 'POST', dialogs: 'GET', search: 'POST', messages: 'GET', send: 'POST', logout: 'POST', media: 'GET', upload: 'POST' };
const MAX_MEDIA = 20 * 1024 * 1024;
const LOGIN_MS = 10 * 60_000;
const IDLE_MS = 2 * 60_000;
const DEDUPE_MS = 24 * 3600_000;
export const sessionSecretName = owner => `ICQGRAM_SESSION_${owner.toUpperCase()}`;
export async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
}
class LiveError extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}
const fail = (code, status) => { throw new LiveError(code, status); };

export function safeError(error) {
  if (error instanceof LiveError) return { code: error.code, status: error.status };
  const text = String(error?.text || '');
  if (text === 'SESSION_PASSWORD_NEEDED') return { code: 'password_required', status: 401 };
  if (/^PHONE_NUMBER_(INVALID|BANNED)$/.test(text)) return { code: 'phone_invalid', status: 400 };
  if (/^PHONE_CODE_(INVALID|EMPTY)$/.test(text)) return { code: 'code_invalid', status: 400 };
  if (text === 'PHONE_CODE_EXPIRED') return { code: 'code_expired', status: 409 };
  if (text === 'PASSWORD_HASH_INVALID') return { code: 'password_invalid', status: 400 };
  if (/^FLOOD_(WAIT|PREMIUM_WAIT)(_|$)/.test(text)) return { code: 'flood_wait', status: 429 };
  if (/^(AUTH_KEY_|SESSION_REVOKED|SESSION_EXPIRED|USER_DEACTIVATED)/.test(text)) return { code: 'session_expired', status: 401 };
  if (/^(PEER_ID_INVALID|CHAT_ID_INVALID|CHANNEL_PRIVATE)$/.test(text)) return { code: 'invalid_chat', status: 404 };
  return { code: 'telegram_unavailable', status: 503 };
}

export function configured(env) {
  return !!env.SESSION_VAULT && typeof env.SESSION_VAULT.fetch === 'function';
}

// Cloud-to-cloud only. The tiny, dependency-free vault owns the deployment
// credential. It is never available to this Worker or its MTProto dependencies.
export async function writeSessionSecret(env, owner, session) {
  if (!configured(env) || !OWNER.test(owner)) fail('configuration_required', 503);
  const removing = session === null;
  try {
    const response = await env.SESSION_VAULT.fetch(new Request('https://icqgram-session-vault.internal/session', {
      method: removing ? 'DELETE' : 'POST',
      headers: { 'X-ICQGram-Owner': owner, 'Content-Type': 'application/json' },
      ...(removing ? {} : { body: JSON.stringify({ session }) }),
      signal: AbortSignal.timeout(15_000), redirect: 'error',
    }));
    const body = await response.json();
    if (!response.ok || body?.ok !== true) fail('session_persist_failed', 503);
  } catch { fail('session_persist_failed', 503); }
}

async function readBody(request) {
  if ((request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase() !== 'application/json') fail('bad_request', 415);
  if (Number(request.headers.get('Content-Length') || 0) > 32768) fail('request_too_large', 413);
  const reader = request.body?.getReader();
  if (!reader) fail('bad_request');
  const chunks = []; let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 32768) { await reader.cancel(); fail('request_too_large', 413); }
    chunks.push(value);
  }
  const all = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.byteLength; }
  try {
    const data = JSON.parse(new TextDecoder().decode(all));
    if (!data || Array.isArray(data) || typeof data !== 'object') fail('bad_request');
    return data;
  } catch { fail('bad_request'); }
}

export class LiveService {
  constructor(state, env, createTelegram, { now = Date.now, writeSecret = writeSessionSecret } = {}) {
    this.state = state; this.env = env; this.createTelegram = createTelegram;
    this.now = now; this.writeSecret = writeSecret;
    this.tail = Promise.resolve(); this.client = null; this.owner = null;
    this.pending = null; this.me = null; this.visible = new Map(); this.peers = new Set();
  }
  fetch(request) {
    // One coordinator per owner: reads/login/send cannot race against each other.
    const result = this.tail.then(() => this.handle(request));
    this.tail = result.catch(() => {});
    return result;
  }
  async release() {
    const client = this.client; this.client = null; this.me = null;
    this.searched = new Set();
    this.pending = null; this.visible.clear(); this.peers.clear();
    if (client) await client.destroy().catch(() => {});
  }
  async alarm() {
    const result = this.tail.then(() => this.handleAlarm());
    this.tail = result.catch(() => {});
    return result;
  }
  async handleAlarm() {
    // A delivered alarm may wait behind an active request in the queue. That
    // request can renew the deadline before the alarm gets its turn.
    if (this.client && this.releaseAt > this.now()) {
      await this.state.storage.setAlarm(this.releaseAt);
      return;
    }
    await this.release();
    // Idempotency entries expire without ever retaining text, recipients or keys.
    const records = await this.state.storage.list({ prefix: 'send:' });
    const expired = [...records].filter(([, value]) => value.at < this.now() - DEDUPE_MS).map(([key]) => key);
    if (expired.length) await this.state.storage.delete(expired);
    const remaining = [...records].filter(([, value]) => value.at >= this.now() - DEDUPE_MS);
    if (remaining.length) await this.state.storage.setAlarm(Math.min(...remaining.map(([, value]) => value.at + DEDUPE_MS + 1)));
  }
  async rateLimit(action, limit, period) {
    const key = `rate:${action}`;
    const old = await this.state.storage.get(key);
    const value = !old || this.now() >= old.until ? { count: 0, until: this.now() + period } : old;
    if (value.count >= limit) fail('rate_limited', 429);
    value.count++;
    await this.state.storage.put(key, value);
  }
  async ensureClient(request, restore = true) {
    if (this.client?.destroyed) await this.release();
    const id = request.headers.get('X-ICQGram-Api-Id') || '';
    const hash = request.headers.get('X-ICQGram-Api-Hash') || '';
    if (!/^\d{1,12}$/.test(id) || Number(id) < 1 || !/^[a-f0-9]{32}$/i.test(hash)) fail('credentials_missing', 503);
    const credentialHash = await digest(`${id}\0${hash}`);
    if (this.client && credentialHash !== this.credentialHash) await this.release();
    if (!this.client) {
      this.client = this.createTelegram({ apiId: Number(id), apiHash: hash });
      this.credentialHash = credentialHash;
      this.client.setSignal(AbortSignal.timeout(25_000));
      if (restore) {
        const session = this.env[sessionSecretName(this.owner)];
        const version = await this.state.storage.get('session-version');
        if (typeof session === 'string' && session.length > 30 && (!version || version === await digest(session))) {
          await this.client.importSession(session);
          this.me = await this.client.me();
        }
      }
    }
    this.client.setSignal(AbortSignal.timeout(25_000));
    return this.client;
  }
  async authorized(request) {
    const client = await this.ensureClient(request);
    if (!this.me) fail('login_required', 401);
    return client;
  }
  async finishLogin() {
    const session = await this.client.exportSession();
    const me = await this.client.me();
    // Persist only a digest first: stale env from an older deployment cannot
    // resurrect a replaced/revoked session while Cloudflare propagates secrets.
    await this.state.storage.put('session-version', await digest(session));
    try { await this.writeSecret(this.env, this.owner, session); }
    catch (error) {
      await this.client.logout().catch(() => {});
      await this.release();
      throw error;
    }
    this.me = me; this.pending = null;
    return { ok: true, authorized: true, stage: 'ready', me: this.me };
  }
  async login(request, data) {
    if (!configured(this.env)) fail('configuration_required', 503);
    await this.rateLimit('login', 12, 15 * 60_000);
    if (Object.keys(data).length !== 1) fail('bad_request');
    if (data.phone !== undefined) {
      if (typeof data.phone !== 'string' || !/^\+[1-9]\d{6,14}$/.test(data.phone)) fail('phone_invalid');
      await this.rateLimit('phone', 3, 15 * 60_000);
      await this.release();
      const client = await this.ensureClient(request, false);
      const sent = await client.sendCode(data.phone);
      this.pending = { phone: data.phone, hash: sent.phoneCodeHash, stage: 'code', until: this.now() + LOGIN_MS };
      return { ok: true, authorized: false, stage: 'code' };
    }
    if (!this.pending || this.now() >= this.pending.until || !this.client) {
      await this.release(); fail('code_expired', 409);
    }
    this.client.setSignal(AbortSignal.timeout(25_000));
    if (data.code !== undefined) {
      if (this.pending.stage !== 'code' || typeof data.code !== 'string' || !/^\d{3,12}$/.test(data.code)) fail('code_invalid');
      try { await this.client.signIn(this.pending.phone, this.pending.hash, data.code); }
      catch (error) {
        if (safeError(error).code !== 'password_required') throw error;
        this.pending.stage = 'password';
        return { ok: true, authorized: false, stage: 'password' };
      }
    } else if (data.password !== undefined) {
      if (this.pending.stage !== 'password' || typeof data.password !== 'string' || data.password.length < 1 || data.password.length > 256) fail('bad_request');
      await this.client.checkPassword(data.password);
    } else fail('bad_request');
    return this.finishLogin();
  }
  async send(request, data) {
    const { chatId, text, replyTo, idempotencyKey } = data;
    if (typeof chatId !== 'string' || !/^-?\d{1,16}$/.test(chatId) || typeof text !== 'string'
      || !text.trim() || text.length > 4096 || typeof idempotencyKey !== 'string' || !UUID.test(idempotencyKey)
      || (replyTo != null && (!Number.isSafeInteger(replyTo) || replyTo < 1))) fail('invalid_message');
    const client = await this.authorized(request);
    const keyHash = await digest(idempotencyKey);
    const recordKey = `send:${keyHash}`;
    const payloadHash = await digest(JSON.stringify([chatId, text, replyTo || null]));
    const previous = await this.state.storage.get(recordKey);
    if (previous) {
      if (previous.payload !== payloadHash) fail('invalid_message', 409);
      if (previous.status === 'sent') return { ok: true, sent: true, id: previous.id, duplicate: true };
      // Unknown results require inspecting the thread; never blindly resend.
      fail('send_failed', 409);
    }
    if (!this.peers.has(chatId) || !this.visible.has(chatId)) fail('invalid_chat', 404);
    if (replyTo != null && !this.visible.get(chatId).has(replyTo)) fail('invalid_message');
    await this.rateLimit('send', 20, 60_000);
    await this.state.storage.put(recordKey, { payload: payloadHash, at: this.now(), status: 'pending' });
    const id = await client.send(chatId, text, replyTo || null, keyHash.slice(0, 16));
    await this.state.storage.put(recordKey, { payload: payloadHash, at: this.now(), status: 'sent', id });
    return { ok: true, sent: true, id };
  }
  // Descarga privada de un adjunto de un mensaje visible del chat (Carlos pt1454u).
  async media(request, url) {
    const chatId = url.searchParams.get('chatId') || '';
    const messageId = Number(url.searchParams.get('id'));
    if (!/^-?\d{1,16}$/.test(chatId) || !Number.isSafeInteger(messageId) || messageId < 1) fail('bad_request');
    const client = await this.authorized(request);
    if (!this.peers.has(chatId) || !this.visible.get(chatId)?.has(messageId)) fail('invalid_chat', 404);
    await this.rateLimit('media', 240, 60_000);
    const m = await client.media(chatId, messageId);
    if (!m) fail('not_found', 404);
    const bytes = m.bytes instanceof Uint8Array ? m.bytes : new Uint8Array(m.bytes);
    if (bytes.byteLength > MAX_MEDIA) fail('request_too_large', 413);
    let tipo = String(m.tipo || 'application/octet-stream').toLowerCase();
    if (!/^(image\/(jpeg|png|gif|webp)|video\/(mp4|webm|quicktime)|audio\/[a-z0-9.+-]+|application\/pdf|text\/plain)$/.test(tipo)) tipo = 'application/octet-stream';
    if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) fail('not_found', 404);
    const nombre = String(m.nombre || 'archivo').replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'archivo';
    const inline = /^(image|video|audio)\//.test(tipo) || tipo === 'application/pdf' || tipo === 'text/plain';
    return new Response(bytes, { status: 200, headers: {
      'Content-Type': tipo, 'Content-Length': String(bytes.byteLength), 'Cache-Control': 'private, max-age=600',
      'Content-Disposition': (inline && url.searchParams.get('descargar') !== '1' ? 'inline' : 'attachment') + '; filename="' + nombre + '"',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    } });
  }
  // Envío de un adjunto desde ICQGram a Telegram con la cuenta personal (MTProto), Carlos pt1454u.
  async upload(request, url) {
    const chatId = url.searchParams.get('chatId') || '';
    const idempotencyKey = url.searchParams.get('idempotencyKey') || '';
    const replyRaw = url.searchParams.get('replyTo');
    const replyTo = replyRaw ? Number(replyRaw) : null;
    if (!/^-?\d{1,16}$/.test(chatId) || !UUID.test(idempotencyKey) || (replyTo != null && (!Number.isSafeInteger(replyTo) || replyTo < 1))) fail('invalid_message');
    let nombre = 'archivo';
    try { nombre = decodeURIComponent(request.headers.get('X-ICQGram-Nombre') || 'archivo'); } catch { /* nombre tal cual */ }
    nombre = nombre.replace(/[\\/]+/g, '/').split('/').pop().replace(/[\u0000-\u001f\u007f"<>|?*:]/g, '').trim().slice(0, 120) || 'archivo';
    const ext = (nombre.toLowerCase().split('.').pop() || '');
    if (/^(exe|dll|com|bat|cmd|msi|scr|pif|hta|jar|js|mjs|vbs|ps1|sh|apk|dmg|lnk|reg|svg|html|htm)$/.test(ext)) fail('bad_request', 415);
    const caption = (() => { try { return decodeURIComponent(request.headers.get('X-ICQGram-Texto') || '').slice(0, 1024); } catch { return ''; } })();
    const declarado = String(request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
    const sticker = request.headers.get('X-ICQGram-Sticker') === '1';
    const declaradoLen = Number(request.headers.get('Content-Length') || 0);
    if (declaradoLen > MAX_MEDIA) fail('request_too_large', 413);
    const buf = new Uint8Array(await request.arrayBuffer());
    if (!buf.byteLength) fail('bad_request');
    if (buf.byteLength > MAX_MEDIA) fail('request_too_large', 413);
    if (buf.length >= 2 && ((buf[0] === 0x4d && buf[1] === 0x5a) || (buf[0] === 0x23 && buf[1] === 0x21))) fail('bad_request', 415);
    const tipo = olfatear(buf, declarado);
    const clase = sticker && tipo.startsWith('image/') ? 'sticker' : tipo === 'image/gif' ? 'gif' : tipo.startsWith('image/') ? 'imagen' : tipo.startsWith('video/') ? 'video' : 'archivo';
    const client = await this.authorized(request);
    if (!this.peers.has(chatId) || !this.visible.has(chatId)) fail('invalid_chat', 404);
    if (replyTo != null && !this.visible.get(chatId).has(replyTo)) fail('invalid_message');
    const keyHash = await digest(idempotencyKey);
    const recordKey = 'send:' + keyHash;
    const huella = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)), x => x.toString(16).padStart(2, '0')).join('');
    const payloadHash = await digest(JSON.stringify([chatId, 'media', huella, caption, replyTo || null]));
    const previous = await this.state.storage.get(recordKey);
    if (previous) {
      if (previous.payload !== payloadHash) fail('invalid_message', 409);
      if (previous.status === 'sent') return json({ ok: true, sent: true, id: previous.id, duplicate: true });
      fail('send_failed', 409);
    }
    await this.rateLimit('send', 20, 60_000);
    await this.state.storage.put(recordKey, { payload: payloadHash, at: this.now(), status: 'pending' });
    const id = await client.sendMedia(chatId, buf, { nombre, tipo, clase }, caption, replyTo, keyHash.slice(0, 16));
    await this.state.storage.put(recordKey, { payload: payloadHash, at: this.now(), status: 'sent', id });
    return json({ ok: true, sent: true, id });
  }
  async logout(request) {
    let client;
    try { client = await this.ensureClient(request); } catch { /* Revoke even if Telegram is unavailable. */ }
    // Revoke the locally accepted digest before touching the remote secret.
    await this.state.storage.put('session-version', 'revoked');
    try {
      if (client && this.me) await client.logout();
    } catch { /* Deleting the cloud credential still prevents this app using it. */ }
    await this.release();
    await this.writeSecret(this.env, this.owner, null);
    return { ok: true, authorized: false };
  }
  async handle(request) {
    try {
      const owner = request.headers.get('X-ICQGram-Owner') || '';
      if (!OWNER.test(owner) || (this.owner && this.owner !== owner)) fail('not_authorized', 403);
      this.owner = owner;
      const url = new URL(request.url); const action = url.pathname.slice(1);
      if (!Object.hasOwn(METHODS, action)) fail('not_found', 404);
      if (request.method !== METHODS[action]) fail('method_not_allowed', 405);
      if (this.pending && this.now() >= this.pending.until) await this.release();
      if (action === 'media') return await this.media(request, url);
      if (action === 'upload') return await this.upload(request, url);
      const body = request.method === 'POST' ? await readBody(request) : null;
      if (action === 'status') {
        const hasCredentials = /^\d{1,12}$/.test(request.headers.get('X-ICQGram-Api-Id') || '')
          && /^[a-f0-9]{32}$/i.test(request.headers.get('X-ICQGram-Api-Hash') || '');
        if (!hasCredentials || !configured(this.env)) return json({ ok: true, cloud: true, configured: false, authorized: false });
        await this.ensureClient(request);
        return json({ ok: true, cloud: true, configured: true, authorized: !!this.me,
          ...(this.me ? { me: this.me } : {}), ...(this.pending ? { stage: this.pending.stage } : {}) });
      }
      if (action === 'login') return json(await this.login(request, body));
      if (action === 'logout') return json(await this.logout(request));
      const client = await this.authorized(request);
      if (action === 'dialogs') {
        const dialogs = await client.dialogs(); this.peers = new Set([...dialogs.map(row => row.id), ...(this.searched || [])]);
        return json({ ok: true, dialogs, search: true });
      }
      if (action === 'search') {
        if (Object.keys(body).length !== 1 || typeof body.q !== 'string') fail('bad_request');
        const q = body.q.trim();
        if (q.replace(/^@+/, '').trim().length < 2 || q.length > 64 || [...q].some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) fail('bad_request');
        await this.rateLimit('search', 40, 60_000);
        const dialogs = await client.search(q);
        if (!this.searched) this.searched = new Set();
        for (const row of dialogs) {
          this.searched.delete(row.id); this.searched.add(row.id); this.peers.add(row.id);
        }
        while (this.searched.size > 200) this.searched.delete(this.searched.values().next().value);
        return json({ ok: true, dialogs });
      }
      if (action === 'messages') {
        const chatId = url.searchParams.get('chatId') || '';
        if (!this.peers.has(chatId)) fail('invalid_chat', 404);
        const messages = await client.messages(chatId);
        this.visible.set(chatId, new Set(messages.map(row => row.id)));
        return json({ ok: true, messages });
      }
      return json(await this.send(request, body));
    } catch (error) {
      const safe = safeError(error);
      if (safe.code === 'session_expired') await this.release();
      return json({ ok: false, error: safe.code }, safe.status);
    } finally {
      this.client?.setSignal(undefined);
      if (this.owner) {
        this.releaseAt = this.pending ? this.pending.until : this.now() + IDLE_MS;
        await this.state.storage.setAlarm(this.releaseAt);
      }
    }
  }
}

export async function route(request, env) {
  const owner = request.headers.get('X-ICQGram-Owner') || '';
  if (!OWNER.test(owner)) return json({ ok: false, error: 'not_authorized' }, 403);
  const path = new URL(request.url).pathname.slice(1);
  if (!Object.hasOwn(METHODS, path)) return json({ ok: false, error: 'not_found' }, 404);
  if (!env.LIVE) return json({ ok: false, error: 'configuration_required' }, 503);
  const id = env.LIVE.idFromName(owner);
  return env.LIVE.get(id).fetch(request);
}

function olfatear(b, declarado) {
  const eq = (arr, off = 0) => arr.every((x, i) => b[off + i] === x);
  if (b.length >= 3 && eq([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (b.length >= 8 && eq([0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (b.length >= 6 && eq([0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  if (b.length >= 12 && eq([0x52, 0x49, 0x46, 0x46]) && eq([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  if (b.length >= 12 && eq([0x66, 0x74, 0x79, 0x70], 4)) return 'video/mp4';
  if (b.length >= 4 && eq([0x1a, 0x45, 0xdf, 0xa3])) return declarado === 'audio/webm' ? 'audio/webm' : 'video/webm';
  if (/^[a-z]+\/[a-z0-9.+-]+$/.test(declarado) && !/html|javascript|svg/.test(declarado)) return declarado;
  return 'application/octet-stream';
}
