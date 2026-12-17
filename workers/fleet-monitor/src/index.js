// fleet-monitor · vigilante de la flota en Cloudflare (cron cada minuto).
//
// 16-dic-2026 (#8277, Carlos): el vigilante marcaba «arriba» desde el 9-dic aunque los tres relays
// FleetControl estaban caídos y el login de www.admira.live fallaba. Sólo sondeaba un /api/health
// del hub y nunca probaba el login. Ahora comprueba DE PUNTA A PUNTA lo que hace falta para entrar
// (todo en Cloudflare: Pages admira-live + Worker admira-auth-edge + Durable Object + lista privada)
// y, aparte, el estado real de cada relay. Si el login falla 5 minutos o más, avisa a Carlos por
// Telegram; avisa también cuando vuelve.
//
// Lo único que no se puede automatizar es el propio Google (hace falta una persona). Todo lo demás
// del recorrido se prueba con peticiones reales: si algo de esto falla, el login falla.

export const PUBLIC = 'https://www.admira.live';
export const RELAYS_URL = 'https://fleet.admira.live/proxy-health';
const KEY = 'state';

export function fmtDur(ms) {
  const s = Math.max(0, Math.round(ms / 1e3));
  if (s < 90) return s + ' s';
  const m = Math.round(s / 60);
  if (m < 90) return m + ' min';
  const h = Math.round(m / 60);
  if (h < 48) return h + ' h';
  return Math.round(h / 24) + ' días';
}

function randomCode(n = 43) {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, x => abc[x % abc.length]).join('');
}

async function timed(fetchImpl, url, init, timeoutMs) {
  return fetchImpl(url, { redirect: 'manual', ...init, signal: AbortSignal.timeout(timeoutMs) });
}

// Cada paso devuelve {paso, ok, detalle}. Ningún detalle lleva secretos, cuentas ni IPs.
export async function checkLogin(env, fetchImpl = fetch) {
  const t = parseInt(env.TIMEOUT_MS || '10000', 10);
  const pasos = [];
  const paso = async (nombre, fn) => {
    try { const r = await fn(); pasos.push({ paso: nombre, ok: r === true || (r && r.ok === true), detalle: typeof r === 'object' ? r.detalle : undefined }); }
    catch (e) { pasos.push({ paso: nombre, ok: false, detalle: e && e.name === 'TimeoutError' ? 'timeout' : String(e && e.message || e).slice(0, 120) }); }
  };
  // 1) La web sirve la verja de login (Pages).
  await paso('web', async () => {
    const r = await timed(fetchImpl, PUBLIC + '/', { headers: { 'Cache-Control': 'no-cache' } }, t);
    // Sin sesión la puerta de servidor responde 401 con la verja (window.ADMIRA_PUERTA + auth-gate.js): es lo correcto.
    const html = r.status === 200 || r.status === 401 ? await r.text() : '';
    const okVerja = html.includes('auth-gate.js') && (r.status === 200 || html.includes('ADMIRA_PUERTA'));
    return { ok: okVerja, detalle: 'http ' + r.status };
  });
  // 2) El Worker emite el reto de Google (Durable Object AuthStore vivo).
  await paso('reto', async () => {
    const r = await timed(fetchImpl, PUBLIC + '/auth/challenge', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: PUBLIC }, body: JSON.stringify({ return_to: '/' }) }, t);
    let d = null; try { d = await r.json(); } catch (_) {}
    return { ok: r.status === 200 && !!d && typeof d.state === 'string' && typeof d.nonce === 'string', detalle: 'http ' + r.status };
  });
  // 3) El Worker puede leer la lista privada de cuentas (sin ella nadie entra).
  await paso('lista', async () => {
    if (!env.AUTH_EDGE_SHARED_SECRET) return { ok: false, detalle: 'falta AUTH_EDGE_SHARED_SECRET' };
    const r = await timed(fetchImpl, PUBLIC + '/auth/health', { headers: { Authorization: 'Bearer ' + env.AUTH_EDGE_SHARED_SECRET } }, t);
    let d = null; try { d = await r.json(); } catch (_) {}
    return { ok: r.status === 200 && !!d && d.ok === true && d.authorization === 'ready', detalle: 'http ' + r.status + (d && d.error ? ' ' + d.error : '') };
  });
  // 4) El canje del código (sin relay) responde: un código inventado debe dar 409, no 5xx ni 404.
  await paso('canje_codigo', async () => {
    const r = await timed(fetchImpl, PUBLIC + '/auth/handoff?code=' + randomCode(), {}, t);
    return { ok: r.status === 409, detalle: 'http ' + r.status };
  });
  // 5) El vale de un solo uso: un vale inventado debe dar 409 canje_invalid.
  await paso('canje_vale', async () => {
    const r = await timed(fetchImpl, PUBLIC + '/auth/handoff/canje', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: randomCode() }) }, t);
    return { ok: r.status === 409, detalle: 'http ' + r.status };
  });
  // 6) La puerta de Pages /puerta/canje existe (con #8276 dio 404) y devuelve al inicio ante un vale falso.
  await paso('puerta_canje', async () => {
    const r = await timed(fetchImpl, PUBLIC + '/puerta/canje', { headers: { Cookie: '__Host-admira_canje=' + randomCode() } }, t);
    const loc = r.headers.get('Location') || '';
    return { ok: r.status === 303 && loc.includes('acceso=reintentar'), detalle: 'http ' + r.status };
  });
  return { ok: pasos.every(p => p.ok), pasos };
}

export async function checkRelays(env, fetchImpl = fetch) {
  const t = parseInt(env.TIMEOUT_MS || '10000', 10) * 4;
  try {
    const r = await timed(fetchImpl, RELAYS_URL, {}, t);
    const d = await r.json();
    const relays = (d && Array.isArray(d.relays) ? d.relays : []).map(x => ({ relay: String(x.relay), ok: x.ok === true, status: x.status || 0 }));
    return { ok: relays.some(x => x.ok), relays };
  } catch (e) {
    return { ok: false, relays: [], detalle: e && e.name === 'TimeoutError' ? 'timeout' : 'sin respuesta' };
  }
}

async function tg(env, fetchImpl, text) {
  const token = env.TELEGRAM_BOT_TOKEN, chat = env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return { sent: false, reason: 'sin token/chat' };
  try {
    const r = await fetchImpl('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    return { sent: r.ok, status: r.status };
  } catch (e) {
    return { sent: false, reason: 'error de red' };
  }
}

// Máquina de estados de un componente: avisa cuando lleva >= alertMs caído, y al recuperarse.
export function transition(prev, ok, now, alertMs) {
  prev = prev || {};
  if (ok) {
    const recovered = prev.up === false && prev.alerted === true;
    return { st: { up: true, since: prev.up === true ? (prev.since ?? now) : now, alerted: false }, alert: recovered ? 'recuperado' : null, downFor: recovered ? now - (prev.since ?? now) : 0 };
  }
  const since = prev.up === false ? (prev.since ?? now) : now;
  const st = { up: false, since, alerted: prev.alerted === true && prev.up === false };
  if (!st.alerted && now - since >= alertMs) { st.alerted = true; return { st, alert: 'caido', downFor: now - since }; }
  return { st, alert: null, downFor: now - since };
}

export async function check(env, { fetchImpl = fetch, now = Date.now() } = {}) {
  const alertMs = parseInt(env.LOGIN_ALERT_MS || '300000', 10);
  let prev = {};
  try { prev = JSON.parse(await env.MON_KV.get(KEY)) || {}; } catch (_) {}
  const [login, relays] = await Promise.all([checkLogin(env, fetchImpl), checkRelays(env, fetchImpl)]);
  const l = transition(prev.login, login.ok, now, alertMs);
  const r = transition(prev.relays, relays.ok, now, alertMs);
  const avisos = [];
  const fallos = login.pasos.filter(p => !p.ok).map(p => p.paso + (p.detalle ? ' (' + p.detalle + ')' : '')).join(', ');
  if (l.alert === 'caido') avisos.push(await tg(env, fetchImpl, '🔴 <b>Login de www.admira.live caído</b>\nLleva ' + fmtDur(l.downFor) + ' fallando.\nFalla: ' + fallos + '\nComprobado desde Cloudflare (fleet-monitor).'));
  if (l.alert === 'recuperado') avisos.push(await tg(env, fetchImpl, '🟢 <b>Login de www.admira.live recuperado</b>\nEstuvo caído ~' + fmtDur(l.downFor) + '.'));
  const caidos = relays.relays.filter(x => !x.ok).map(x => x.relay + ' ' + x.status).join(', ');
  if (r.alert === 'caido') avisos.push(await tg(env, fetchImpl, '🟠 <b>Todos los relays FleetControl caídos</b> (' + fmtDur(r.downFor) + ')\n' + (caidos || relays.detalle || '') + '\nEl login NO depende de ellos; fallan sólo las acciones sobre equipos.'));
  if (r.alert === 'recuperado') avisos.push(await tg(env, fetchImpl, '🟢 <b>Relays FleetControl de vuelta</b> tras ~' + fmtDur(r.downFor) + '.'));
  const state = {
    login: l.st, relays: r.st, checkedAt: now,
    loginPasos: login.pasos, relaysDetalle: relays.relays,
    // Compatibilidad con quien leía el formato anterior: «up» es ahora el login de punta a punta.
    up: login.ok,
  };
  await env.MON_KV.put(KEY, JSON.stringify(state));
  return { ok: login.ok, login, relays, avisos };
}

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(check(env)); },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/health') return new Response('ok\n');
    if (url.pathname === '/check') { const r = await check(env); return Response.json({ ok: r.ok, login: r.login, relays: r.relays, avisos: r.avisos.length }); }
    let st = {};
    try { st = JSON.parse(await env.MON_KV.get(KEY)) || {}; } catch (_) {}
    return Response.json({ service: 'fleet-monitor', state: st, now: Date.now() });
  },
};
