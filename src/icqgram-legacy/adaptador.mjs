// Adaptador MTProto del grupo Legacy de ICQGram (mtcute sobre WebSocket).
// El navegador habla directamente con Telegram. mtcute trabaja solo en memoria:
// la sesión se exporta y la cifra la interfaz (icqgram-legacy-lib.mjs). Sin registros.
import { TelegramClient, MemoryStorage, WebCryptoProvider, WebPlatform, tl } from '@mtcute/web';
import wasm from '@mtcute/wasm/mtcute.wasm';
import qrcode from 'qrcode-generator';

const MEDIA = {
  photo: 'Foto', video: 'Vídeo', voice: 'Nota de voz', audio: 'Audio', document: 'Archivo', sticker: 'Sticker',
  location: 'Ubicación', live_location: 'Ubicación en directo', venue: 'Lugar', contact: 'Contacto', poll: 'Encuesta',
  dice: 'Dado', game: 'Juego', invoice: 'Factura', story: 'Historia', paid: 'Contenido de pago', todo: 'Lista de tareas',
};

function fallo(e) {
  const err = new Error('telegram');
  if (tl.RpcError.is(e)) {
    err.codigo = String(e.text || '');
    err.http = e.code;
    if (e.seconds) err.segundos = e.seconds;
  } else if (e && e.name === 'AbortError') err.codigo = 'CANCELADO';
  else if (e && /sign.?up/i.test(String(e.name) + String(e.message))) err.codigo = 'SIGN_UP_REQUIRED';
  else err.codigo = (e && e.codigo) || 'RED';
  return err;
}
const envolver = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { throw fallo(e); } };

function nombre(p) {
  try { return (p && p.displayName) || 'Sin nombre'; } catch (_) { return 'Sin nombre'; }
}
function tipoDe(p) {
  if (p.type === 'user') return p.isSelf ? 'guardados' : p.isBot ? 'bot' : 'persona';
  return p.chatType === 'channel' ? 'canal' : 'grupo';
}
function puedeEscribir(p) {
  try {
    if (p.type === 'user') return true;
    if (p.isCreator || p.isAdmin) return true;
    if (p.chatType === 'channel' || p.chatType === 'gigagroup') return false;
    return !p.permissions || p.permissions.canSendMessages !== false;
  } catch (_) { return true; }
}
function mensaje(m, chat) {
  let adjunto = '';
  try { const t = m.media && m.media.type; if (t && t !== 'webpage') adjunto = MEDIA[t] || 'Adjunto'; } catch (_) {}
  let texto = '';
  try { texto = m.isService ? '' : String(m.text || ''); } catch (_) {}
  let autor = '';
  try { autor = nombre(m.sender); } catch (_) { autor = chat ? chat.nombre : ''; }
  const mio = !!m.isOutgoing || !!(chat && chat.tipo === 'guardados');
  return { id: m.id, mio, autor, texto, adjunto, servicio: !!m.isService, fecha: m.date ? m.date.getTime() : 0 };
}
const yo = (u) => ({ id: String(u.id), nombre: nombre(u) });

export function matrizQr(texto) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  const n = q.getModuleCount(), filas = [];
  for (let r = 0; r < n; r++) { const f = []; for (let c = 0; c < n; c++) f.push(q.isDark(r, c)); filas.push(f); }
  return filas;
}

let modulo = null;
export async function crearCliente({ apiId, apiHash, sesion, alMensaje, alEstado }) {
  const plataforma = new WebPlatform();
  plataforma.log = () => {};
  plataforma.getDefaultLogLevel = () => 0;
  const tg = new TelegramClient({
    apiId, apiHash, storage: new MemoryStorage(), platform: plataforma, logLevel: 0,
    crypto: new WebCryptoProvider({ wasmInput: (modulo ||= new WebAssembly.Module(wasm)) }),
    initConnectionOptions: { deviceModel: 'ICQGram Legacy', systemVersion: 'AdmiraNeXT Win95', appVersion: '1.0' },
    network: { floodSleepThreshold: 5 },
  });
  tg.onError.add(() => {});
  const pares = new Map();
  let pendiente = null, cerrado = false;
  if (alEstado) tg.onConnectionState.add((s) => alEstado(s));
  if (alMensaje) {
    tg.onNewMessage.add((m) => {
      try {
        const id = String(m.chat.id), p = pares.get(id);
        alMensaje(id, mensaje(m, p && p.chat));
      } catch (_) {}
    });
  }
  const cerrar = async () => { if (cerrado) return; cerrado = true; pares.clear(); pendiente = null; try { await tg.destroy(); } catch (_) {} };
  const par = (id) => { const p = pares.get(String(id)); if (!p) { const e = new Error('x'); e.codigo = 'CHAT_DESCONOCIDO'; throw e; } return p; };
  try {
    if (sesion) await tg.importSession(sesion);
    let t;
    await Promise.race([tg.connect(), new Promise((_, no) => { t = setTimeout(() => no(new Error('timeout')), 25000); })]).finally(() => clearTimeout(t));
  } catch (e) { await cerrar(); throw fallo(e); }

  return {
    cerrar,
    yo: envolver(async () => yo(await tg.getMe())),
    exportar: envolver(() => tg.exportSession()),
    pedirCodigo: envolver(async (telefono) => {
      const r = await tg.sendCode({ phone: telefono });
      if (r.type === 'user') return { usuario: yo(r) };
      if (r.type === 'email_required') { const e = new Error('x'); e.codigo = 'USA_QR'; throw e; }
      pendiente = { phone: telefono, hash: r.phoneCodeHash };
      return { via: r.type };
    }),
    entrarCodigo: envolver(async (codigo) => yo(await tg.signIn({ phone: pendiente.phone, phoneCodeHash: pendiente.hash, phoneCode: codigo }))),
    entrarClave: envolver(async (clave) => yo(await tg.checkPassword(clave))),
    pista: async () => { try { return (await tg.getPasswordHint()) || ''; } catch (_) { return ''; } },
    entrarQr: envolver(async ({ alQr, alEscanear, pedirClave, claveMala, signal }) => yo(await tg.signInQr({
      onUrlUpdated: (url) => alQr(matrizQr(url)), onQrScanned: alEscanear,
      password: pedirClave, invalidPasswordCallback: claveMala, abortSignal: signal,
    }))),
    chats: envolver(async ({ limite = 100, archivados = false } = {}) => {
      const out = [];
      for await (const d of tg.iterDialogs({ limit: limite, archived: archivados ? 'only' : 'exclude' })) {
        try {
          const p = d.peer, tipo = tipoDe(p);
          const chat = { id: String(p.id), nombre: tipo === 'guardados' ? 'Mensajes guardados' : nombre(p), tipo, noLeidos: d.unreadCount || 0, fijado: !!d.isPinned, silenciado: !!d.isMuted, escribir: puedeEscribir(p) };
          chat.ultimo = d.lastMessage ? mensaje(d.lastMessage, chat) : null;
          pares.set(chat.id, { peer: p.inputPeer, chat });
          out.push(chat);
        } catch (_) {}
      }
      return out;
    }),
    historial: envolver(async (id, antes) => {
      const p = par(id);
      const r = await tg.getHistory(p.peer, { limit: 40, ...(antes ? { offset: antes } : {}) });
      const lista = r.map((m) => mensaje(m, p.chat)).sort((a, b) => a.id - b.id);
      return { mensajes: lista, antes: r.length >= 40 && r.next ? r.next : null };
    }),
    enviar: envolver(async (id, texto) => {
      const p = par(id), r = await tg.sendText(p.peer, texto);
      // Si Telegram aceptó el envío pero no devolvió el mensaje, no se presenta como fallo.
      try { const m = mensaje(r, p.chat); m.mio = true; return m; } catch (_) { return null; }
    }),
    leido: envolver(async (id, hasta) => { await tg.readHistory(par(id).peer, hasta ? { maxId: hasta } : {}); }),
    salir: envolver(async () => { await tg.logOut(); }),
  };
}
