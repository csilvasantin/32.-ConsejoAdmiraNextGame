// Private remote QA entry, never the production entrypoint. Uses only synthetic
// application credentials and a synthetic secret, which is deleted in finally.
// Run from this Worker directory:
// npx wrangler dev test/cloud-runtime-spike.mjs --remote --port 8795 --config wrangler.toml
import { createTelegram } from '../src/telegram.js';
export { ICQGramLive } from '../src/index.js';

async function vault(env, owner, session) {
  if (!env.SESSION_VAULT || typeof env.SESSION_VAULT.fetch !== 'function') return false;
  try {
    const response = await env.SESSION_VAULT.fetch(new Request('https://icqgram-session-vault.internal/session', {
      method: session === null ? 'DELETE' : 'POST',
      headers: { 'X-ICQGram-Owner': owner, 'Content-Type': 'application/json' },
      ...(session === null ? {} : { body: JSON.stringify({ session }) }),
      signal: AbortSignal.timeout(8000), redirect: 'error',
    }));
    return response.ok && (await response.json()).ok === true;
  } catch { return false; }
}

export default {
  async fetch(_request, env) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(crypto.randomUUID()));
    const owner = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
    const session = btoa(`synthetic-cloud-runtime-${crypto.randomUUID()}`)
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    let transport = 'unavailable', secretWrite = false, secretDelete = false, client;
    try {
      secretWrite = await vault(env, owner, session);
      client = createTelegram({ apiId: 1, apiHash: '0'.repeat(32) });
      client.setSignal(AbortSignal.timeout(15_000));
      try { await client.me(); }
      catch (error) {
        if (error?.text === 'AUTH_KEY_UNREGISTERED') transport = 'AUTH_KEY_UNREGISTERED';
      }
    } catch { /* The response contains only fixed result codes. */ }
    finally {
      try { await client?.destroy(); } catch { /* Continue synthetic secret cleanup. */ }
      secretDelete = await vault(env, owner, null);
    }
    return Response.json({
      ok: transport === 'AUTH_KEY_UNREGISTERED' && secretWrite && secretDelete,
      transport, secretWrite, secretDelete,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  },
};
