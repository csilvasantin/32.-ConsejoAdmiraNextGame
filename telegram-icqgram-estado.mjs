// Estado independiente por mensaje y conversación del puente Telegram.
// En producción usa el bucket R2 privado, con lecturas consistentes y escrituras condicionales.
import { kv } from "./chat-hilo-http.mjs";

const ROOT = "_icqgram-telegram/";
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const parse = (v) => v == null || v === "" ? null : typeof v === "string" ? JSON.parse(v) : v;

async function reintentarR2(fn) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      if (i >= 3 || !/429|10058|rate.?limit|too many requests|reduce your rate/i.test(String(e && (e.message || e)))) throw e;
      await espera(1100 * (i + 1));
    }
  }
}

export function estadoPuente(env) {
  const r2 = env && env.OJOS_R2;
  if (r2) {
    return {
      atomico: true,
      async get(k) {
        const o = await r2.get(ROOT + k);
        if (!o) return null;
        return parse(await o.text());
      },
      async put(k, v) {
        await reintentarR2(() => r2.put(ROOT + k, JSON.stringify(v), {
          httpMetadata: { contentType: "application/json" },
          customMetadata: { estado: String((v && v.estado) || "activo") },
        }));
      },
      async crear(k, v) {
        const o = await reintentarR2(() => r2.put(ROOT + k, JSON.stringify(v), {
          onlyIf: new Headers({ "If-None-Match": "*" }),
          httpMetadata: { contentType: "application/json" },
          customMetadata: { estado: String((v && v.estado) || "activo") },
        }));
        return o !== null;
      },
      async delete(k) { await reintentarR2(() => r2.delete(ROOT + k)); },
      async list(prefix) {
        const out = [];
        let cursor;
        do {
          const r = await r2.list({ prefix: ROOT + prefix, cursor, limit: 1000, include: ["customMetadata"] });
          for (const o of r.objects || []) out.push({ key: o.key.slice(ROOT.length), estado: o.customMetadata && o.customMetadata.estado });
          cursor = r.truncated ? r.cursor : undefined;
        } while (cursor);
        return out;
      },
    };
  }
  const s = kv(env);
  const memoria = () => s;
  return {
    atomico: false,
    async get(k) { return parse(await memoria().get("icqgram:telegram:v2:" + k)); },
    async put(k, v) {
      const estado = String((v && v.estado) || "activo");
      // El registro de recuperación conserva su marca para no reenviar mensajes antiguos.
      await memoria().put("icqgram:telegram:v2:" + k, JSON.stringify(v), { expirationTtl: 14 * 86400, metadata: { estado } });
    },
    async crear(k, v) {
      if ((await this.get(k)) != null) return false;
      await this.put(k, v);
      return true;
    },
    async delete(k) {
      if (typeof memoria().delete === "function") await memoria().delete("icqgram:telegram:v2:" + k);
      else await memoria().put("icqgram:telegram:v2:" + k, JSON.stringify({ estado: "borrado" }), { expirationTtl: 60, metadata: { estado: "borrado" } });
    },
    async list(prefix) {
      const base = "icqgram:telegram:v2:";
      if (typeof memoria().list !== "function") return [];
      const out = [];
      let cursor;
      do {
        const r = await memoria().list({ prefix: base + prefix, cursor });
        for (const o of r.keys || []) out.push({ key: o.name.slice(base.length), estado: o.metadata && o.metadata.estado });
        cursor = r.list_complete === false ? r.cursor : undefined;
      } while (cursor);
      return out.filter((o) => o.estado !== "borrado");
    },
  };
}

const LEASE_MS = 5 * 60 * 1000;

export class BloqueoOcupado extends Error {
  constructor() { super("El puente de Telegram está ocupado"); this.code = "ocupado"; }
}

export async function conBloqueo(env, fn, { esperarMs = 15000 } = {}) {
  const r2 = env && env.OJOS_R2;
  if (!r2) return fn({ comprobar: async () => {} });
  const key = ROOT + "bloqueo";
  const owner = crypto.randomUUID();
  const limite = Date.now() + esperarMs;
  let adquirido = false;
  for (;;) {
    const actual = await r2.get(key);
    const datos = actual ? parse(await actual.text()) : null;
    if (!datos || !datos.owner || Number(datos.hasta) <= Date.now()) {
      const o = await reintentarR2(() => r2.put(key, JSON.stringify({ owner, hasta: Date.now() + LEASE_MS }), {
        onlyIf: actual ? { etagMatches: actual.etag } : new Headers({ "If-None-Match": "*" }),
      }));
      if (o) { adquirido = true; break; }
    }
    if (Date.now() >= limite) break;
    await espera(250);
  }
  if (!adquirido) throw new BloqueoOcupado();
  let ultima = Date.now();
  const control = {
    async comprobar() {
      const actual = await r2.get(key);
      const d = actual ? parse(await actual.text()) : null;
      if (!d || d.owner !== owner || Number(d.hasta) <= Date.now()) throw new Error("Se perdió el bloqueo del puente de Telegram");
      if (Date.now() - ultima > 60000) {
        const o = await reintentarR2(() => r2.put(key, JSON.stringify({ owner, hasta: Date.now() + LEASE_MS }), { onlyIf: { etagMatches: actual.etag } }));
        if (!o) throw new Error("No se pudo renovar el bloqueo del puente de Telegram");
        ultima = Date.now();
      }
    },
  };
  try {
    return await fn(control);
  } finally {
    // R2 limita las escrituras rápidas sobre una misma clave.
    for (let i = 0; i < 4; i++) {
      try {
        const falta = 1050 - (Date.now() - ultima);
        if (env.ICQGRAM_TEST_SIN_ESPERA !== true && falta > 0) await espera(falta);
        const actual = await r2.get(key);
        const d = actual ? parse(await actual.text()) : null;
        if (d && d.owner === owner) {
          const o = await r2.put(key, JSON.stringify({ owner: null, hasta: 0, nonce: owner }), { onlyIf: { etagMatches: actual.etag } });
          if (o) break;
        } else break;
      } catch (e) {
        if (i === 3) console.error("ICQGram Telegram: no se pudo liberar el bloqueo");
        else await espera(1100);
      }
    }
  }
}
