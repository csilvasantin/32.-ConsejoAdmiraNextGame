import { MemoryStorage, WebCryptoProvider, WebSocketTransport, TelegramClient, BaseTelegramClient } from '@mtcute/web';
import { WebSocketConnection } from '@fuman/net';
import Long from 'long';
import cryptoModule from '@mtcute/wasm/mtcute.wasm';
import { withDeadline } from './deadline.js';

// Only transport/runtime adapters live here. MTProto and all cryptography are
// provided by the pinned mtcute packages, including their precompiled Wasm.
const DC_HOSTS = Object.freeze({ 1: 'pluto', 2: 'venus', 3: 'aurora', 4: 'vesta', 5: 'flora' });
class CloudflareTransport extends WebSocketTransport {
  constructor() { super({ ws: class UnusedWebSocket {} }); }
  async connect(dc, signal) {
    const host = DC_HOSTS[dc.id];
    if (!host || dc.testMode) throw new Error('Unsupported Telegram datacenter');
    const response = await fetch(`https://${host}.web.telegram.org/apiws`, {
      headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': 'binary' }, signal,
    });
    if (response.status !== 101 || !response.webSocket) throw new Error('Telegram transport unavailable');
    const socket = response.webSocket;
    socket.binaryType = 'arraybuffer';
    const connection = new WebSocketConnection(socket);
    socket.accept();
    return connection;
  }
}

export function createTelegram({ apiId, apiHash }) {
  let signal;
  const base = new BaseTelegramClient({
    apiId, apiHash,
    storage: new MemoryStorage(),
    crypto: new WebCryptoProvider({ wasmInput: cryptoModule }),
    transport: new CloudflareTransport(),
    platform: {
      log() {}, // Never log MTProto payloads, peers, credentials, or sessions.
      getDefaultLogLevel: () => 0,
      getDeviceModel: () => 'ICQGram Live Cloudflare',
      beforeExit: () => () => {},
      isOnline: () => true,
      onNetworkChanged: () => () => {},
    },
    logLevel: 0,
    disableUpdates: true,
    updates: false,
    initConnectionOptions: {
      deviceModel: 'ICQGram Live Cloudflare', systemVersion: 'Cloudflare Workers',
      appVersion: '1.0', langCode: 'en', systemLangCode: 'en', langPack: '',
    },
  });
  // Avoid automatic flood waits or mutation retries beyond the user's request.
  const call = base.call.bind(base);
  base.call = (request, options) => {
    const requestSignal = AbortSignal.any([signal, options?.abortSignal, AbortSignal.timeout(25_000)].filter(Boolean));
    return withDeadline(() => call(request, {
      ...options, maxRetryCount: 0, floodSleepThreshold: 0, timeout: 25_000,
      abortSignal: requestSignal,
    }), requestSignal, () => base.destroy());
  };
  base.onError.add(() => {});
  const tg = new TelegramClient({ client: base, disableUpdates: true });
  const peers = new Map();
  return {
    get destroyed() { return base.destroyed; },
    setSignal(value) { signal = value; },
    importSession: session => tg.importSession(session),
    exportSession: () => tg.exportSession(),
    async me() {
      const user = await tg.getMe();
      if (user.isBot) throw Object.assign(new Error('User account required'), { text: 'BOT_ACCOUNT_INVALID' });
      return { name: user.displayName || 'Telegram' };
    },
    async sendCode(phone) {
      const result = await tg.sendCode({ phone, abortSignal: signal });
      return { phoneCodeHash: result.phoneCodeHash, type: result.type };
    },
    async signIn(phone, phoneCodeHash, code) {
      await tg.signIn({ phone, phoneCodeHash, phoneCode: code, abortSignal: signal });
    },
    async checkPassword(password) { await tg.checkPassword({ password, abortSignal: signal }); },
    async dialogs() {
      const rows = [];
      peers.clear();
      for await (const dialog of tg.iterDialogs({ limit: 100, abortSignal: signal })) {
        const peer = dialog.peer;
        const id = String(peer.id);
        peers.set(id, peer.inputPeer);
        rows.push({ id, title: peer.displayName || 'Telegram', unread: dialog.unreadCount || 0 });
      }
      return rows;
    },
    async messages(chatId) {
      const peer = peers.get(chatId);
      if (!peer) throw Object.assign(new Error('Unknown chat'), { text: 'PEER_ID_INVALID' });
      const rows = [];
      for await (const message of tg.iterHistory(peer, { limit: 40, abortSignal: signal })) {
        const row = {
          id: message.id, text: message.text || (message.isService ? '[Event]' : '[Attachment]'),
          date: message.date.toISOString(), out: message.isOutgoing,
          sender: message.sender?.displayName || '',
        };
        const reply = message.replyToMessage?.id;
        if (Number.isSafeInteger(reply) && reply > 0) row.replyTo = reply;
        rows.push(row);
      }
      return rows.reverse();
    },
    async send(chatId, text, replyTo, randomIdHex) {
      const peer = peers.get(chatId);
      if (!peer) throw Object.assign(new Error('Unknown chat'), { text: 'PEER_ID_INVALID' });
      const sent = await tg.sendText(peer, text, {
        replyTo: replyTo || undefined, disableWebPreview: true,
        randomId: Long.fromString(randomIdHex, true, 16), abortSignal: signal,
      });
      return sent.id;
    },
    async logout() { await tg.logOut(); },
    async destroy() { peers.clear(); await tg.destroy(); },
  };
}
