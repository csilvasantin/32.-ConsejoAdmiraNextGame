// Optional real Workers-runtime transport smoke test. Not the production entry.
// Run: npx wrangler dev test/mtproto-runtime-spike.mjs --port 18740
// Then request / once. Synthetic application credentials cannot log in, send
// an OTP, read private data, or mutate a Telegram account.
import { createTelegram } from '../src/telegram.js';
export { ICQGramLive } from '../src/index.js';

export default {
  async fetch() {
    const client = createTelegram({ apiId: 1, apiHash: '0'.repeat(32) });
    client.setSignal(AbortSignal.timeout(20_000));
    try {
      await client.me();
      return Response.json({ ok: false, result: 'unexpected_authorization' });
    } catch (error) {
      const code = String(error?.text || '');
      const expected = ['AUTH_KEY_UNREGISTERED', 'API_ID_INVALID', 'API_ID_PUBLISHED_FLOOD'];
      return Response.json({ ok: expected.includes(code), result: expected.includes(code) ? code : 'transport_unavailable' });
    } finally { await client.destroy(); }
  },
};
