import { MemoryStorage, WebCryptoProvider, WebSocketTransport, TelegramClient, BaseTelegramClient, User, Chat, getMarkedPeerId } from '@mtcute/web';
import { WebSocketConnection } from '@fuman/net';
import Long from 'long';
import cryptoModule from '@mtcute/wasm/mtcute.wasm';
import { withDeadline } from './deadline.js';
import { describirChat, coincideChat, normalizarBusqueda, ordenarChats } from './chats.js';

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
  const peers = new Map(), found = new Map();
  let extraCache = null;
  const abrirEncontrado = (peer, entry) => {
    const id = String(peer.id);
    let input = peers.get(id);
    if (!input) {
      try { input = peer.isSelf ? { _: 'inputPeerSelf' } : peer.inputPeer; } catch (_) { return; }
    }
    if (!input || String(input._ || '').includes('Min')) return;
    found.delete(id); found.set(id, input);
    peers.set(id, input);
    while (found.size > 200) found.delete(found.keys().next().value);
  };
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
        rows.push(describirChat(peer, dialog));
      }
      // Los chats encontrados con el buscador siguen disponibles al actualizar la lista.
      for (const [id, input] of found) if (!peers.has(id)) peers.set(id, input);
      return ordenarChats(rows);
    },
    async search(query) {
      const term = normalizarBusqueda(query).replace(/^@+/, '').trim();
      const results = new Map();
      let successes = 0, failure = null;
      const attempt = async fn => {
        try { await fn(); successes++; }
        catch (error) {
          if (/^(AUTH_KEY_|SESSION_REVOKED|SESSION_EXPIRED|USER_DEACTIVATED|FLOOD_)/.test(String(error?.text || '')) || signal?.aborted || base.destroyed) throw error;
          failure = error;
        }
      };
      const add = (peer, entry) => {
        try {
          const row = entry || describirChat(peer);
          if (results.has(row.id) || results.size >= 40 || !coincideChat(row, term)) return;
          abrirEncontrado(peer, row);
          if (peers.has(row.id)) results.set(row.id, row);
        } catch (_) { /* Peer incompleto o no disponible. */ }
      };
      // Conversaciones antiguas, archivadas y contactos: filtrado sin distinguir acentos.
      await attempt(async () => {
        if (!extraCache || Date.now() - extraCache.at > 120000) {
          const cached = { at: Date.now(), dialogs: [], contacts: [] };
          for await (const dialog of tg.iterDialogs({ limit: 300, archived: 'keep', abortSignal: signal })) {
            cached.dialogs.push({ peer: dialog.peer, entry: describirChat(dialog.peer, dialog) });
          }
          cached.contacts = await tg.getContacts();
          extraCache = cached;
        }
        for (const item of extraCache.dialogs) add(item.peer, item.entry);
        for (const contact of extraCache.contacts) add(contact);
      });
      await attempt(async () => {
        const res = await base.call({ _: 'contacts.search', q: String(query).trim().replace(/^@+/, '').trim(), limit: 30 });
        const index = new Map();
        for (const raw of res.users || []) {
          if (raw._ === 'user') { const u = new User(raw); index.set(String(u.id), u); }
        }
        for (const raw of res.chats || []) {
          if (['chat', 'channel', 'chatForbidden', 'channelForbidden'].includes(raw._)) {
            const c = new Chat(raw); index.set(String(c.id), c);
          }
        }
        const listed = [...(res.myResults || []), ...(res.results || [])];
        for (const raw of listed) {
          const peer = index.get(String(getMarkedPeerId(raw)));
          if (peer) add(peer);
        }
      });
      if (!successes && failure) throw failure;
      return ordenarChats([...results.values()]);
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
        const media = describirMedia(message.media);
        if (media) { row.media = media; if (!message.text) row.text = ''; }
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
    async media(chatId, messageId) {
      const peer = peers.get(chatId);
      if (!peer) throw Object.assign(new Error('Unknown chat'), { text: 'PEER_ID_INVALID' });
      const [message] = await tg.getMessages(peer, [messageId]);
      const desc = message && describirMedia(message.media);
      if (!desc) return null;
      if (desc.bytes > MAX_MEDIA) throw Object.assign(new Error('too large'), { text: 'MEDIA_TOO_LARGE' });
      const bytes = await tg.downloadAsBuffer(message.media, { abortSignal: signal });
      return { bytes, tipo: desc.tipo, nombre: desc.nombre, clase: desc.clase };
    },
    async sendMedia(chatId, bytes, info, caption, replyTo, randomIdHex) {
      const peer = peers.get(chatId);
      if (!peer) throw Object.assign(new Error('Unknown chat'), { text: 'PEER_ID_INVALID' });
      let media;
      if (info.clase === 'imagen' && /^image\/(jpeg|png)$/.test(info.tipo)) media = { type: 'photo', file: bytes, caption };
      else if (info.clase === 'video') media = { type: 'video', file: bytes, fileName: info.nombre, fileMime: info.tipo, caption };
      else media = { type: 'document', file: bytes, fileName: info.nombre, fileMime: info.tipo, caption };
      const sent = await tg.sendMedia(peer, media, {
        replyTo: replyTo || undefined, randomId: Long.fromString(randomIdHex, true, 16), abortSignal: signal,
      });
      return sent.id;
    },
    async logout() { await tg.logOut(); },
    async destroy() { peers.clear(); found.clear(); extraCache = null; await tg.destroy(); },
  };
}

// Adjuntos de Telegram (Carlos pt1454u, 31-12-2026): solo metadatos; los bytes se piden aparte por mensaje.
export const MAX_MEDIA = 20 * 1024 * 1024;
export function describirMedia(media) {
  if (!media || typeof media !== 'object') return null;
  const t = media.type;
  const base = { tipo: 'application/octet-stream', nombre: '', bytes: 0 };
  if (t === 'photo') return { ...base, clase: 'imagen', tipo: 'image/jpeg', nombre: 'foto.jpg', bytes: Number(media.fileSize) || 0 };
  if (t === 'video') {
    const gif = media.isAnimation || media.isLegacyGif;
    return { ...base, clase: gif ? 'gif' : 'video', tipo: media.mimeType || 'video/mp4', nombre: media.fileName || (gif ? 'gif.mp4' : 'video.mp4'), bytes: Number(media.fileSize) || 0 };
  }
  if (t === 'voice') return { ...base, clase: 'voz', tipo: media.mimeType || 'audio/ogg', nombre: 'nota-de-voz.ogg', bytes: Number(media.fileSize) || 0 };
  if (t === 'audio') return { ...base, clase: 'audio', tipo: media.mimeType || 'audio/mpeg', nombre: media.fileName || 'audio.mp3', bytes: Number(media.fileSize) || 0 };
  if (t === 'sticker') return { ...base, clase: 'sticker', tipo: media.mimeType || 'image/webp', nombre: 'sticker', emoji: typeof media.emoji === 'string' ? media.emoji.slice(0, 16) : '', bytes: Number(media.fileSize) || 0 };
  if (t === 'document') {
    const tipo = media.mimeType || 'application/octet-stream';
    const clase = tipo === 'image/gif' ? 'gif' : tipo.startsWith('image/') ? 'imagen' : tipo.startsWith('video/') ? 'video' : tipo.startsWith('audio/') ? 'audio' : 'archivo';
    return { ...base, clase, tipo, nombre: media.fileName || 'archivo', bytes: Number(media.fileSize) || 0 };
  }
  return { ...base, clase: 'otro', nombre: '' };
}
