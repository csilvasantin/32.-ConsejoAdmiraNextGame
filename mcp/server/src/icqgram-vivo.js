/**
 * ICQGram · herramientas MCP para que un consejero marque «escribiendo» y reaccione a mensajes
 * (Carlos, 02-01-2027). Escribe en el KV de admira.live (RECORTE_KV), documento icqgram:vivo:v1:<chat>.
 * Además, encargo_responder / telegram_responder marcan «escribiendo» solos al coger (ack / in_progress)
 * un encargo que salió de ICQGram, y lo quitan al cerrarlo (done / blocked).
 */
import {
  personaVivo, chatVivo, cargarVivo, marcarEscribiendo, reaccionarVivo, escribiendoAhora, TTL_ESCRIBIENDO_MS,
} from '../../../icqgram-vivo-lib.mjs';

const kvDe = (env) => (env && (env.RECORTE_KV || env.CHAT_KV)) || null;

export function personaDeIdentidad(id) {
  if (!id || !id.persona) return null;
  return personaVivo(id.persona);
}

/** ¿De qué chat de ICQGram salió este encargo? Devuelve chat o null. */
export async function chatDeEncargo(store, item, persona) {
  const texto = String((item && (item.text || item.texto || item.title)) || '');
  const n = Number(item && item.id);
  if (/\[sala-comun\]/.test(texto)) {
    if (store && n > 0) {
      for (const chat of ['sala-deep', 'sala']) {
        try {
          const doc = JSON.parse((await store.get(chat === 'sala' ? 'icqgram:sala:v1' : 'icqgram:sala:deepagents:v1')) || 'null');
          if (doc && Array.isArray(doc.temas) && doc.temas.some((t) => (t.entregas || []).some((e) => Number(e.encargo) === n))) return chat;
        } catch (e) { /* siguiente */ }
      }
    }
    return ['neo', 'trinity', 'morfeo', 'oraculo'].includes(persona) ? 'sala-deep' : 'sala';
  }
  if (/\[chat-coetaneos\]/.test(texto) || /\/api\/chat\/hilo\?persona=/.test(texto)) return persona ? 'hilo:' + persona : null;
  return null;
}

export async function escribiendoPorEncargo(env, id, numero, estado, deps = {}) {
  const store = kvDe(env);
  const persona = personaDeIdentidad(id);
  if (!store || !persona || !(Number(numero) > 0)) return null;
  const f = deps.fetch || fetch;
  const base = String(env.ADMIRA_TELEGRAM_URL || 'https://bot.yokup.com').replace(/\/$/, '');
  const llave = String(env.ADMIRA_TELEGRAM_PANEL_KEY || '').trim();
  if (!llave) return null;
  const r = await f(base + '/api/bot-inbox/' + Number(numero), { headers: { accept: 'application/json', authorization: 'Bearer ' + llave }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  const item = (await r.json()).item;
  const chat = await chatDeEncargo(store, item, persona);
  if (!chat) return null;
  const activo = estado === 'ack' || estado === 'in_progress';
  await marcarEscribiendo(store, chat, persona, { activo, auto: true, encargo: Number(numero) });
  return { chat, persona, escribiendo: activo };
}

export function crearIcqgramVivo(env, deps = {}) {
  const store = kvDe(env);
  const exigir = (id) => {
    const p = personaDeIdentidad(id);
    if (!p) throw new Error('sin identidad de consejero: entra con tu clave o pasa como=<tu apellido>');
    if (!store) throw new Error('ICQGram no está disponible ahora (sin almacén)');
    return p;
  };
  return {
    async escribiendo({ chat, activo = true, segundos } = {}, id) {
      const persona = exigir(id);
      const c = chatVivo(chat);
      if (!c) throw new Error('chat inválido: sala, sala-deep o el consejero del 1:1 (p. ej. huang)');
      if (c.startsWith('hilo:') && c !== 'hilo:' + persona) throw new Error('en un chat 1:1 solo puede marcar «escribiendo» su propio consejero');
      const ttl = Math.min(60, Math.max(3, Number(segundos) || TTL_ESCRIBIENDO_MS / 1000)) * 1000;
      const d = await marcarEscribiendo(store, c, persona, { activo: activo !== false, ttl });
      return { ok: true, chat: c, persona, escribiendo: activo !== false, caduca_en_s: activo !== false ? ttl / 1000 : 0, escribiendo_ahora: escribiendoAhora(d).map((e) => e.persona) };
    },
    async reaccionar({ chat, mensaje, emoji, quitar } = {}, id) {
      const persona = exigir(id);
      let c = chatVivo(chat);
      const mid = String(mensaje || '').trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9._:+-]{0,160}$/.test(mid)) throw new Error('mensaje inválido: pasa el id del mensaje');
      if (/^[crb]:/.test(mid) && c && c.startsWith('hilo:')) c = 'sala';
      if (!c) throw new Error('chat inválido: sala, sala-deep o el consejero del 1:1 (p. ej. huang)');
      const d = await reaccionarVivo(store, c, mid, String(emoji || '').trim(), persona, { quitar: typeof quitar === 'boolean' ? quitar : null });
      return { ok: true, chat: c, mensaje: mid, persona, reacciones: (d.reacciones && d.reacciones[mid]) || {} };
    },
    async ver({ chat } = {}, id) {
      exigir(id);
      const c = chatVivo(chat);
      if (!c) throw new Error('chat inválido');
      const d = await cargarVivo(store, c);
      return { ok: true, chat: c, escribiendo: escribiendoAhora(d), reacciones: d.reacciones };
    },
  };
}
