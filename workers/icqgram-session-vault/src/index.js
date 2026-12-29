// This isolated Worker writes only ICQGram session secrets. It never imports Telegram code.
const INTERNAL_ORIGIN = 'https://icqgram-session-vault.internal';
const LIMIT = 32768;
const OWNER = /^[a-f0-9]{64}$/i;
const ACCOUNT = /^[a-f0-9]{32}$/i;
const SESSION = /^[A-Za-z0-9_+/=-]{30,24000}$/;
const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};
const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: HEADERS });
const error = (code, status) => reply({ ok: false, error: code }, status);

async function boundedJson(message) {
  const declared = message.headers.get('Content-Length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > LIMIT)) throw new RangeError();
  const reader = message.body?.getReader();
  if (!reader) throw new TypeError();
  const chunks = []; let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > LIMIT) { await reader.cancel(); throw new RangeError(); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

export async function handle(request, env, fetchImpl = fetch) {
  try {
    const url = new URL(request.url), owner = request.headers.get('X-ICQGram-Owner') || '';
    if (url.origin !== INTERNAL_ORIGIN || url.username || url.password || !OWNER.test(owner)) return error('not_authorized', 403);
    if (url.pathname !== '/session' || url.search || url.hash) return error('bad_request', 400);
    if (request.method !== 'POST' && request.method !== 'DELETE') return error('bad_request', 405);
    let session;
    if (request.method === 'POST') {
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) return error('bad_request', 415);
      let data;
      try { data = await boundedJson(request); } catch (failure) { return error('bad_request', failure instanceof RangeError ? 413 : 400); }
      if (!data || Array.isArray(data) || typeof data !== 'object' || Object.keys(data).length !== 1 || !Object.hasOwn(data, 'session') || typeof data.session !== 'string' || !SESSION.test(data.session)) return error('bad_request', 400);
      session = data.session;
    } else if (request.body !== null) return error('bad_request', 400);
    if (!ACCOUNT.test(env?.ICQGRAM_CF_ACCOUNT_ID || '') || typeof env?.ICQGRAM_SECRET_WRITER_TOKEN !== 'string' || env.ICQGRAM_SECRET_WRITER_TOKEN.length < 20) return error('configuration_required', 503);

    const name = 'ICQGRAM_SESSION_' + owner.toUpperCase();
    const endpoint = 'https://api.cloudflare.com/client/v4/accounts/' + env.ICQGRAM_CF_ACCOUNT_ID + '/workers/scripts/icqgram-live/secrets';
    const removing = request.method === 'DELETE';
    const response = await fetchImpl(removing ? endpoint + '/' + name : endpoint, {
      method: removing ? 'DELETE' : 'PUT', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + env.ICQGRAM_SECRET_WRITER_TOKEN, 'Content-Type': 'application/json' },
      ...(removing ? {} : { body: JSON.stringify({ name, type: 'secret_text', text: session }) }),
    });
    // A previous DELETE may have succeeded before its response was lost.
    if (removing && response.status === 404) { await response.body?.cancel(); return reply({ ok: true }); }
    if (!response.ok) { await response.body?.cancel(); return error('session_persist_failed', 503); }
    let result;
    try { result = await boundedJson(response); } catch (_) { return error('session_persist_failed', 503); }
    return result?.success === true ? reply({ ok: true }) : error('session_persist_failed', 503);
  } catch (_) {
    // Neither exception messages nor Cloudflare response bodies can cross this boundary.
    return error('session_persist_failed', 503);
  }
}

export default { fetch(request, env) { return handle(request, env); } };
