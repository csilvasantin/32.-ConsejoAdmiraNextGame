const PUBLIC_ORIGIN = 'https://www.admira.live';
// 16-dic-2026 (Carlos): el login de admira.live no puede depender de equipos de la
// flota. El canje del handoff ya no va a fleet.admira.live (relays Mac Mini /
// Mac Studio / MBP16): lo completa este mismo Worker en Cloudflare.
const API_HANDOFF = PUBLIC_ORIGIN + '/auth/handoff';
const CANJE_COOKIE = '__Host-admira_canje';
const CANJE_TTL_MS = 60 * 1000;
const LOGIN_URI = PUBLIC_ORIGIN + '/auth/callback';
const GOOGLE_CLIENT_ID = '861856772040-e1ri6kpu6maagtb6crdfbb923hsaalgb.apps.googleusercontent.com';
// dominio propio: LaLiga bloquea workers.dev en horas de fútbol, FLT-1633
const WHITELIST_URL = 'https://whitelist.admira.store/list';
const CHALLENGE_COOKIE = '__Host-fleet_challenge';
const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const HANDOFF_TTL_MS = 60 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

function token(bytes = 24) {
  const value = new Uint8Array(bytes);
  crypto.getRandomValues(value);
  let raw = '';
  for (const byte of value) raw += String.fromCharCode(byte);
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function parseCookies(header) {
  const out = Object.create(null);
  for (const part of String(header || '').split(';')) {
    const at = part.indexOf('=');
    if (at < 1) continue;
    try { out[part.slice(0, at).trim()] = decodeURIComponent(part.slice(at + 1).trim()); } catch (_) {}
  }
  return out;
}

function equalText(left, right) {
  const a = String(left || ''), b = String(right || '');
  if (!a || a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

function internalAuthorized(request, env) {
  const header = String(request.headers.get('Authorization') || '');
  const supplied = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const expected = String(env.AUTH_EDGE_SHARED_SECRET || '');
  return expected.length >= 32 && equalText(supplied, expected);
}

function sessionClaims(value) {
  if (!value || typeof value !== 'object') return null;
  const claims = {
    email:String(value.email || '').trim().toLowerCase(),
    jti:String(value.jti || ''),
    csrf:String(value.csrf || ''),
    iat:Number(value.iat),
    exp:Number(value.exp),
  };
  if (!claims.email || !/^[A-Za-z0-9_-]{24,64}$/.test(claims.jti) || !/^[A-Za-z0-9_-]{32}$/.test(claims.csrf)) return null;
  if (!Number.isFinite(claims.iat) || !Number.isFinite(claims.exp) || claims.exp - claims.iat !== SESSION_TTL_MS) return null;
  return claims;
}

function sameSession(left, right) {
  return left && right && left.email === right.email && left.jti === right.jti && left.csrf === right.csrf && left.iat === right.iat && left.exp === right.exp;
}

function safeReturnPath(value) {
  const raw = String(value || '/control/');
  if (/[\u0000-\u001f\u007f]/.test(raw) || raw.startsWith('//')) return '/control/';
  try {
    const parsed = new URL(raw, PUBLIC_ORIGIN);
    if (parsed.origin !== PUBLIC_ORIGIN && parsed.origin !== 'https://admira.live') return '/control/';
    return parsed.pathname + parsed.search + parsed.hash;
  } catch (_) { return '/control/'; }
}

async function readBody(request, type, limit) {
  if (String(request.headers.get('content-type') || '').split(';', 1)[0].trim().toLowerCase() !== type) return null;
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > limit) return null;
  const raw = await request.text();
  return raw.length <= limit ? raw : null;
}

function challengeCookie(state, maxAge = CHALLENGE_TTL_MS / 1000) {
  return `${CHALLENGE_COOKIE}=${encodeURIComponent(state)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None`;
}

function json(body, status = 200, extra = {}) {
  return Response.json(body, {status, headers:{'Cache-Control':'no-store', 'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'", ...extra}});
}

// The authorization service is private. Never follow a redirect with its credential.
async function readAuthorization(env, fetchImpl) {
  const secret = String(env.WHITELIST_MACHINE_TOKEN || '').trim();
  if (!secret || /[\r\n]/.test(secret) || (env.WHITELIST_URL && env.WHITELIST_URL !== WHITELIST_URL)) {
    return {error:'authorization_unavailable', status:503, dependency_reason:'configuration'};
  }
  try {
    const response = await fetchImpl(WHITELIST_URL, {
      headers:{Accept:'application/json', 'X-Whitelist-Token':secret},
      redirect:'manual', signal:AbortSignal.timeout(8000)
    });
    if (!response.ok) return {error:'authorization_unavailable', status:503, dependency_reason:'upstream_status', dependency_status:response.status};
    const data = await response.json();
    if (!Array.isArray(data.superusers) || !data.superusers.every(email => typeof email === 'string')) {
      return {error:'authorization_unavailable', status:503, dependency_reason:'invalid_response'};
    }
    return {superusers:data.superusers.map(email => email.trim().toLowerCase())};
  } catch (error) { return {error:'authorization_unavailable', status:503, dependency_reason:'fetch_failed', dependency_error:error?.name || 'Error', dependency_detail:String(error?.message || '').replaceAll(secret, '[redacted]').slice(0, 180)}; }
}

async function verifyGoogle(credential, nonce, env, fetchImpl, now = Date.now()) {
  const invalid = {error:'google_not_authorized', status:401};
  if (!credential || credential.length > 16384 || !nonce) return invalid;
  let claims;
  try {
    const response = await fetchImpl('https://oauth2.googleapis.com/tokeninfo', {
      method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({id_token:credential}).toString(),
      redirect:'manual', signal:AbortSignal.timeout(8000)
    });
    if (!response.ok) return response.status === 400 || response.status === 401
      ? invalid : {error:'google_validation_unavailable', status:503};
    claims = await response.json();
    if (!claims || typeof claims !== 'object') return {error:'google_validation_unavailable', status:503};
  } catch (_) { return {error:'google_validation_unavailable', status:503}; }
  const exp = Number(claims.exp) * 1000, iat = Number(claims.iat) * 1000;
  if (!GOOGLE_ISSUERS.has(String(claims.iss || ''))) return invalid;
  if (String(claims.aud || '') !== String(env.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID)) return invalid;
  if (!Number.isFinite(exp) || exp <= now) return invalid;
  if (!Number.isFinite(iat) || iat > now + 5 * 60 * 1000 || iat < now - 2 * 60 * 60 * 1000) return invalid;
  if (claims.email_verified !== true && String(claims.email_verified) !== 'true') return invalid;
  if (String(claims.nonce || '') !== nonce) return invalid;
  const email = String(claims.email || '').trim().toLowerCase();
  if (!email) return invalid;
  const allow = await readAuthorization(env, fetchImpl);
  if (allow.error) return allow;
  return allow.superusers.includes(email)
    ? {identity:{email, name:String(claims.name || '')}}
    : {error:'account_not_authorized', status:403};
}

// Login por token MCP personal de AdmiraNeXT (anmcp_…), alternativa a Google
// para agentes y consejeros sin cuenta Google (Carlos, 16-10-2026). El token lo
// valida admiranext.com (/api/login-token: hash + directorio activo); aquí se
// aplica la MISMA autorización que con Google (lista de whitelist.admira.store).
const ADMIRANEXT_TOKEN_LOGIN = 'https://www.admiranext.com/api/login-token';
async function verifyAdmiraNextToken(value, env, fetchImpl) {
  const invalid = {error:'token_not_authorized', status:401};
  if (!/^anmcp_[A-Za-z0-9_-]{20,100}$/.test(String(value || ''))) return invalid;
  let data;
  try {
    const response = await fetchImpl(ADMIRANEXT_TOKEN_LOGIN, {method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'},
      body:JSON.stringify({token:value}), redirect:'manual', signal:AbortSignal.timeout(8000)});
    if (response.status === 401) return invalid;
    if (!response.ok) return {error:'token_validation_unavailable', status:503};
    data = await response.json();
  } catch (_) { return {error:'token_validation_unavailable', status:503}; }
  const email = String(data && data.ok && data.email || '').trim().toLowerCase();
  if (!email) return invalid;
  const allow = await readAuthorization(env, fetchImpl);
  if (allow.error) return allow;
  return allow.superusers.includes(email) ? {identity:{email, name:''}} : {error:'account_not_authorized', status:403};
}

function callbackError(request, error, status, extra = {}) {
  const headers = {'Set-Cookie':challengeCookie('', 0), ...extra};
  if (!String(request.headers.get('Accept') || '').includes('text/html')) return json({error}, status, headers);
  const unavailable = status === 503;
  const message = unavailable
    ? 'No podemos comprobar el acceso en este momento. Es un problema temporal del servicio; no significa que tu cuenta haya perdido permisos.'
    : error === 'account_not_authorized'
      ? 'Esta cuenta no tiene acceso a Admira. Vuelve al inicio para elegir una cuenta autorizada.'
      : 'No se ha podido completar el inicio de sesión. Vuelve al inicio para intentarlo de nuevo.';
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acceso · Admira</title><style>body{margin:0;background:#211608;color:#ffdd66;font:18px/1.6 system-ui,sans-serif;display:grid;min-height:100vh;place-items:center}main{max-width:36rem;padding:2rem}h1{font-size:1.7rem}p{color:#f2e3c9}a{display:inline-block;padding:.7rem 1rem;border:2px solid #ffdd66;color:#ffdd66;text-decoration:none}a:focus-visible{outline:3px solid white;outline-offset:4px}small{display:block;margin-top:1.4rem;color:#c9a86a}</style></head><body><main><h1>${unavailable ? 'Acceso temporalmente no disponible' : 'No se ha podido entrar'}</h1><p>${message}</p><a href="/?acceso=reintentar">Volver al inicio de sesión</a><small>Referencia: ${error}</small></main></body></html>`, {
    status, headers:{...headers, 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store',
      'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}
  });
}

function handoffRedirect(code) {
  const headers = new Headers({
    'Location':API_HANDOFF + '?code=' + encodeURIComponent(code),
    'Cache-Control':'no-store',
    'Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
  });
  headers.append('Set-Cookie', challengeCookie('', 0));
  return new Response(null, {status:303, headers});
}

export class AuthStore {
  constructor(state) { this.state = state; }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    const data = await request.json();
    const now = Number(data.now || Date.now());
    if (path === '/issue') {
      const state = token(), nonce = token();
      await this.state.storage.put('challenge:' + state, {nonce, returnPath:safeReturnPath(data.returnPath), expiresAt:now + CHALLENGE_TTL_MS});
      await this.state.storage.setAlarm(now + CHALLENGE_TTL_MS);
      return json({state, nonce, expiresAt:now + CHALLENGE_TTL_MS});
    }
    if (path === '/peek') {
      const row = await this.state.storage.get('challenge:' + String(data.state || ''));
      return json(row && row.expiresAt >= now ? row : null, row && row.expiresAt >= now ? 200 : 404);
    }
    if (path === '/exchange') {
      const result = await this.state.storage.transaction(async (txn) => {
        const key = 'challenge:' + String(data.state || '');
        const row = await txn.get(key);
        if (!row || row.expiresAt < now || row.nonce !== data.nonce) return null;
        await txn.delete(key);
        const code = token(32);
        const session = {email:String(data.email || '').trim().toLowerCase(), jti:token(18), csrf:token(24), iat:now, exp:now + SESSION_TTL_MS};
        await txn.put('session:' + session.jti, {...session, expiresAt:session.exp});
        await txn.put('handoff:' + code, {email:session.email, name:String(data.name || ''), returnPath:safeReturnPath(row.returnPath), session, expiresAt:now + HANDOFF_TTL_MS});
        await txn.setAlarm?.(Math.min(now + HANDOFF_TTL_MS, session.exp));
        return {code};
      });
      return json(result || {error:'challenge_used'}, result ? 200 : 409);
    }
    if (path === '/consume') {
      // No borrar al leer: si el relay recibe la identidad pero su respuesta
      // 303 se pierde, el proxy debe poder repetir el canje por otro relay. El
      // mismo codigo siempre devuelve la misma identidad hasta expirar; el TTL
      // corto y el alarm del Durable Object acotan el replay.
      const key = 'handoff:' + String(data.code || '');
      const row = await this.state.storage.get(key);
      return json(row && row.expiresAt >= now ? row : {error:'handoff_invalid'}, row && row.expiresAt >= now ? 200 : 409);
    }
    if (path === '/canje/issue') {
      // Vale de un solo uso para que la puerta de www (Pages, que tiene PUERTA_FIRMA)
      // firme la cookie __Host-admira_puerta. Viaja solo en cookie HttpOnly.
      const ticket = token(32);
      await this.state.storage.put('canje:' + ticket, {email:String(data.email || '').trim().toLowerCase(), returnPath:safeReturnPath(data.returnPath), fleetCode:/^[A-Za-z0-9_-]{40,80}$/.test(String(data.fleetCode || '')) ? data.fleetCode : '', expiresAt:now + CANJE_TTL_MS});
      await this.state.storage.setAlarm(now + CANJE_TTL_MS);
      return json({ticket});
    }
    if (path === '/canje/take') {
      const key = 'canje:' + String(data.ticket || '');
      const result = await this.state.storage.transaction(async (txn) => {
        const row = await txn.get(key);
        if (row) await txn.delete(key);
        return row && row.expiresAt >= now ? row : null;
      });
      return json(result || {error:'canje_invalid'}, result ? 200 : 409);
    }
    if (path === '/session/register') {
      const session = sessionClaims(data.session);
      if (!session || session.exp < now) return json({error:'session_invalid'}, 400);
      const result = await this.state.storage.transaction(async (txn) => {
        const key = 'session:' + session.jti;
        const current = await txn.get(key);
        if (current && !sameSession(current, session)) return false;
        await txn.put(key, {...session, expiresAt:session.exp});
        await txn.setAlarm?.(session.exp);
        return true;
      });
      return json(result ? {ok:true} : {error:'session_conflict'}, result ? 200 : 409);
    }
    if (path === '/session/check') {
      const session = sessionClaims(data.session);
      const current = session && await this.state.storage.get('session:' + session.jti);
      return json(current && current.expiresAt >= now && sameSession(current, session) ? {ok:true} : {ok:false}, current && current.expiresAt >= now && sameSession(current, session) ? 200 : 401);
    }
    if (path === '/session/revoke') {
      const session = sessionClaims(data.session);
      const result = session && await this.state.storage.transaction(async (txn) => {
        const key = 'session:' + session.jti;
        const current = await txn.get(key);
        if (!current || !sameSession(current, session)) return false;
        await txn.delete(key);
        return true;
      });
      return json(result ? {ok:true} : {error:'session_invalid'}, result ? 200 : 404);
    }
    return json({error:'not_found'}, 404);
  }

  async alarm() {
    const now = Date.now();
    const rows = await this.state.storage.list();
    const expired = [];
    let next = Infinity;
    for (const [key, row] of rows) {
      if (!row || Number(row.expiresAt) < now) expired.push(key);
      else next = Math.min(next, Number(row.expiresAt));
    }
    if (expired.length) await this.state.storage.delete(expired);
    if (Number.isFinite(next)) await this.state.storage.setAlarm(next);
  }
}

function store(env) {
  return env.AUTH_STORE.get(env.AUTH_STORE.idFromName('admira-auth'));
}

async function storeCall(env, path, body) {
  return store(env).fetch('https://auth-store' + path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
}

export function createWorker({fetchImpl = fetch, now = Date.now} = {}) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (!url.pathname.startsWith('/auth/')) return new Response('Not Found', {status:404});
      if (url.pathname === '/auth/health') {
        if (request.method !== 'GET' || !internalAuthorized(request, env)) return json({error:'not_authorized'}, 403);
        const result = await readAuthorization(env, fetchImpl);
        return result.error ? json({ok:false, error:result.error, dependency_reason:result.dependency_reason, dependency_status:result.dependency_status, dependency_error:result.dependency_error, dependency_detail:result.dependency_detail}, result.status)
          : json({ok:true, authorization:'ready'});
      }
      if (url.pathname === '/auth/challenge') {
        if (request.method !== 'POST' || request.headers.get('Origin') !== PUBLIC_ORIGIN) return json({error:'origin_not_allowed'}, 403);
        const raw = await readBody(request, 'application/json', 2048);
        if (raw == null) return json({error:'invalid_form'}, 400);
        let body; try { body = JSON.parse(raw); } catch (_) { return json({error:'invalid_form'}, 400); }
        const issued = await storeCall(env, '/issue', {returnPath:safeReturnPath(body.return_to), now:now()});
        const value = await issued.json();
        const headers = new Headers({'Cache-Control':'no-store', 'Content-Type':'application/json'});
        headers.append('Set-Cookie', challengeCookie(value.state));
        return new Response(JSON.stringify({...value, login_uri:LOGIN_URI}), {status:200, headers});
      }
      if (url.pathname === '/auth/token') {
        if (request.method !== 'POST') return json({error:'method_not_allowed'}, 405, {Allow:'POST'});
        const origin = request.headers.get('Origin');
        if (origin && origin !== PUBLIC_ORIGIN) return json({error:'origin_not_allowed'}, 403);
        const type = String(request.headers.get('Content-Type') || '').split(';', 1)[0].trim().toLowerCase();
        const raw = await readBody(request, type === 'application/json' ? 'application/json' : 'application/x-www-form-urlencoded', 2048);
        if (raw == null) return json({error:'invalid_form'}, 400);
        let body; try { body = type === 'application/json' ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw)); } catch (_) { return json({error:'invalid_form'}, 400); }
        const verification = await verifyAdmiraNextToken(String(body.token || ''), env, fetchImpl);
        if (verification.error) return type === 'application/json' ? json({error:verification.error}, verification.status) : callbackError(request, verification.error, verification.status);
        const issued = await (await storeCall(env, '/issue', {returnPath:safeReturnPath(body.return_to), now:now()})).json();
        const exchange = await storeCall(env, '/exchange', {state:issued.state, nonce:issued.nonce, ...verification.identity, now:now()});
        if (!exchange.ok) return json({error:'challenge_used'}, 409);
        const code = (await exchange.json()).code;
        // CLI: devuelve la URL de canje (60 s, un solo uso); navegador: misma navegación 303 que Google.
        return type === 'application/json' ? json({ok:true, email:verification.identity.email, handoff:API_HANDOFF + '?code=' + encodeURIComponent(code)}) : handoffRedirect(code);
      }
      if (url.pathname === '/auth/callback') {
        if (request.method !== 'POST') return callbackError(request, 'method_not_allowed', 405, {Allow:'POST'});
        const raw = await readBody(request, 'application/x-www-form-urlencoded', 20000);
        if (raw == null) return callbackError(request, 'invalid_form', 400);
        const form = new URLSearchParams(raw), allCookies = parseCookies(request.headers.get('Cookie'));
        if (!equalText(allCookies.g_csrf_token, form.get('g_csrf_token'))) return callbackError(request, 'csrf_invalid', 403);
        const state = String(form.get('state') || ''), credential = String(form.get('credential') || '');
        if (!equalText(allCookies[CHALLENGE_COOKIE], state) || !credential || credential.length > 16384) return callbackError(request, 'challenge_invalid', 403);
        const peekResponse = await storeCall(env, '/peek', {state, now:now()});
        if (!peekResponse.ok) return callbackError(request, 'challenge_invalid', 403);
        const challenge = await peekResponse.json();
        const verification = await verifyGoogle(credential, challenge.nonce, env, fetchImpl, now());
        if (verification.error) return callbackError(request, verification.error, verification.status);
        const exchange = await storeCall(env, '/exchange', {state, nonce:challenge.nonce, ...verification.identity, now:now()});
        if (!exchange.ok) return callbackError(request, 'challenge_used', 409);
        // El callback termina con una navegación HTTP real. No depende de JS,
        // form-action, sandbox, temporizadores ni de que el navegador permita
        // auto-enviar formularios cross-origin. El código es opaco, dura 60 s
        // y viaja sin Referer; el edge público lo convierte de nuevo
        // a POST antes de tocar el hub privado. El canje es idempotente durante
        // su TTL para tolerar perdida de respuesta y failover entre relays.
        return handoffRedirect((await exchange.json()).code);
      }
      if (url.pathname === '/auth/handoff') {
        // Canje del código de un solo uso SIN relay: lee la concesión del Durable
        // Object, comprueba que la sesión sigue activa y que el email sigue en la
        // lista privada, y deja un vale HttpOnly para /puerta/canje.
        if (request.method !== 'GET') return callbackError(request, 'method_not_allowed', 405, {Allow:'GET'});
        const entries = [...url.searchParams.keys()];
        const code = String(url.searchParams.get('code') || '');
        if (entries.length !== 1 || entries[0] !== 'code' || !/^[A-Za-z0-9_-]{40,80}$/.test(code)) return callbackError(request, 'handoff_invalid', 403);
        const consumed = await storeCall(env, '/consume', {code, now:now()});
        if (!consumed.ok) return callbackError(request, 'handoff_invalid', 409);
        const handoff = await consumed.json();
        const email = String(handoff.email || '').trim().toLowerCase();
        const session = sessionClaims(handoff.session);
        if (!email || !session || session.email !== email) return callbackError(request, 'handoff_invalid', 409);
        const active = await storeCall(env, '/session/check', {session, now:now()});
        if (!active.ok) return callbackError(request, 'handoff_invalid', 409);
        const allow = await readAuthorization(env, fetchImpl);
        if (allow.error) return callbackError(request, allow.error, allow.status);
        if (!allow.superusers.includes(email)) return callbackError(request, 'account_not_authorized', 403);
        // La entrada general termina en Cloudflare. Control necesita además la cookie
        // HttpOnly de Fleet: Pages abre primero www y solo entonces pasa el mismo
        // código corto al canje existente del relay, que vuelve a validar la concesión.
        const needsFleet = /^\/(control|hackeo)(?:\/|[?#]|$)/.test(handoff.returnPath || '');
        const issued = await (await storeCall(env, '/canje/issue', {email, returnPath:handoff.returnPath, fleetCode:needsFleet ? code : '', now:now()})).json();
        const headers = new Headers({'Location':'/puerta/canje', 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer',
          'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"});
        headers.append('Set-Cookie', CANJE_COOKIE + '=' + issued.ticket + '; Path=/; Max-Age=' + (CANJE_TTL_MS / 1000) + '; HttpOnly; Secure; SameSite=Lax');
        return new Response(null, {status:303, headers});
      }
      if (url.pathname === '/auth/handoff/canje') {
        // Solo servidor→servidor desde la función Pages /puerta/canje. Un navegador
        // siempre manda Origin en un POST; si aparece, se rechaza,
        // así el email nunca llega a JavaScript. El vale es de un solo uso.
        if (request.method !== 'POST') return json({error:'method_not_allowed'}, 405, {Allow:'POST'});
        if (request.headers.has('Origin')) return json({error:'origin_not_allowed'}, 403);
        const raw = await readBody(request, 'application/json', 1024);
        if (raw == null) return json({error:'invalid_form'}, 400);
        let body; try { body = JSON.parse(raw); } catch (_) { return json({error:'invalid_form'}, 400); }
        const ticket = String(body && body.ticket || '');
        if (!/^[A-Za-z0-9_-]{40,80}$/.test(ticket)) return json({error:'invalid_ticket'}, 400);
        return storeCall(env, '/canje/take', {ticket, now:now()});
      }
      if (url.pathname === '/auth/handoff/consume') {
        if (request.method !== 'POST' || request.headers.get('Origin') !== 'https://fleet.admira.live' || !internalAuthorized(request, env)) return json({error:'origin_not_allowed'}, 403);
        const raw = await readBody(request, 'application/x-www-form-urlencoded', 1024);
        if (raw == null) return json({error:'invalid_form'}, 400);
        const code = String(new URLSearchParams(raw).get('code') || '');
        if (!/^[A-Za-z0-9_-]{40,80}$/.test(code)) return json({error:'invalid_code'}, 400);
        return storeCall(env, '/consume', {code, now:now()});
      }
      if (url.pathname === '/auth/session/check' || url.pathname === '/auth/session/revoke' || url.pathname === '/auth/session/register') {
        if (request.method !== 'POST' || !internalAuthorized(request, env)) return json({error:'not_authorized'}, 403);
        const raw = await readBody(request, 'application/json', 2048);
        if (raw == null) return json({error:'invalid_form'}, 400);
        let data; try { data = JSON.parse(raw); } catch (_) { return json({error:'invalid_form'}, 400); }
        const action = url.pathname.slice('/auth'.length);
        return storeCall(env, action, {...data, now:now()});
      }
      return new Response('Not Found', {status:404, headers:{'Cache-Control':'no-store'}});
    }
  };
}

export default createWorker();
