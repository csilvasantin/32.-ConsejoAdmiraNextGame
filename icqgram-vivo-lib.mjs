/**
 * ICQGram · presencia de escritura y reacciones de los consejeros (Carlos, 02-01-2027).
 *
 * Todo vive en Cloudflare KV (RECORTE_KV de admira.live, el mismo de /api/chat/icqgram-meta),
 * en un documento aparte por chat para no pisar los metadatos de Carlos:
 *   icqgram:vivo:v1:<chat>  → { escribiendo: { <persona>: { hasta, desde, auto, encargo } }, reacciones: { <mid>: { <emoji>: [<persona>] } } }
 *
 * «escribiendo» caduca solo: la marca explícita (herramienta MCP icqgram_escribiendo) dura TTL_ESCRIBIENDO_MS;
 * la automática (encargo del chat cogido: ack / in_progress) dura hasta TTL_AUTO_MS o hasta que llega la respuesta.
 * Lo usan las Pages Functions (lectura para ICQGram) y el Worker MCP (escritura por los consejeros).
 */

export const TTL_ESCRIBIENDO_MS = 8000;
export const TTL_AUTO_MS = 10 * 60 * 1000;
export const CHATS_VIVO = ["sala", "sala-deep", ...["jobs", "wozniak", "disney", "lucas", "musk", "huang", "murati", "lasseter", "ive", "neo", "trinity", "morfeo", "oraculo", "whiterabbit", "smith", "merovingio", "niobe", "cypher", "switch", "link", "persefone", "seraph", "mouse"].map((p) => "hilo:" + p)];
export const EMOJIS_VIVO = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥", "👏", "🎉", "🤔"];
export const PERSONAS_VIVO = {
  jobs: "Steve Jobs", wozniak: "Steve Wozniak", disney: "Walt Disney", lucas: "George Lucas", musk: "Elon Musk", huang: "Jensen Huang",
  murati: "Mira Murati", lasseter: "John Lasseter", ive: "Jony Ive", neo: "Neo", trinity: "Trinity", morfeo: "Morfeo", oraculo: "Oráculo",
  smith: "Smith", merovingio: "Merovingio", niobe: "Niobe", cypher: "Cypher", whiterabbit: "WhiteRabbit", switch: "Switch", link: "Link", persefone: "Perséfone", seraph: "Seraph", mouse: "Mouse", carlos: "Carlos Silva",
};
const ALIAS = { jensen: "huang", elon: "musk", stevejobs: "jobs", stevewozniak: "wozniak", waltdisney: "disney", walt: "disney", georgelucas: "lucas", miramurati: "murati", mira: "murati", johnlasseter: "lasseter", jonyive: "ive", jony: "ive", oráculo: "oraculo", steve: "jobs" };

export function personaVivo(p) {
  const s = String(p || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!s) return null;
  if (PERSONAS_VIVO[s]) return s;
  if (ALIAS[s]) return ALIAS[s];
  return null;
}

export function chatVivo(c) {
  let s = String(c || "").trim().toLowerCase();
  if (s === "sala-comun" || s === "consejo" || s === "comun") s = "sala";
  if (s === "deepagents" || s === "deep" || s === "sala-deepagents") s = "sala-deep";
  if (!s.includes(":") && ("hilo:" + s) && CHATS_VIVO.includes("hilo:" + s)) s = "hilo:" + s;
  return CHATS_VIVO.includes(s) ? s : null;
}

export const claveVivo = (chat) => "icqgram:vivo:v1:" + chat;

export function vivoVacio() { return { escribiendo: {}, reacciones: {}, actualizado: null }; }

export async function cargarVivo(store, chat) {
  if (!store) return vivoVacio();
  try { const d = JSON.parse((await store.get(claveVivo(chat))) || "null"); return d && typeof d === "object" ? Object.assign(vivoVacio(), d) : vivoVacio(); } catch (e) { return vivoVacio(); }
}
export async function guardarVivo(store, chat, d) {
  d.actualizado = new Date().toISOString();
  await store.put(claveVivo(chat), JSON.stringify(d));
}

/** Marca (o quita) «escribiendo» de una persona en un chat. */
export async function marcarEscribiendo(store, chat, persona, { activo = true, auto = false, encargo = null, ahora = Date.now(), ttl } = {}) {
  const d = await cargarVivo(store, chat);
  if (!activo) delete d.escribiendo[persona];
  else d.escribiendo[persona] = { desde: ahora, hasta: ahora + (ttl || (auto ? TTL_AUTO_MS : TTL_ESCRIBIENDO_MS)), auto: !!auto, encargo: encargo ? Number(encargo) : null };
  podar(d, ahora);
  await guardarVivo(store, chat, d);
  return d;
}

/** Alterna (o fija) la reacción de una persona a un mensaje. */
export async function reaccionarVivo(store, chat, mid, emoji, persona, { quitar = null } = {}) {
  if (!EMOJIS_VIVO.includes(emoji)) throw new Error("reacción no permitida (" + EMOJIS_VIVO.join(" ") + ")");
  const d = await cargarVivo(store, chat);
  const r = d.reacciones[mid] || {};
  const lista = Array.isArray(r[emoji]) ? r[emoji] : [];
  const tiene = lista.includes(persona);
  const quitarFinal = quitar === null ? tiene : !!quitar;
  if (quitarFinal) { r[emoji] = lista.filter((x) => x !== persona); if (!r[emoji].length) delete r[emoji]; }
  else if (!tiene) r[emoji] = lista.concat([persona]);
  if (Object.keys(r).length) d.reacciones[mid] = r; else delete d.reacciones[mid];
  podar(d, Date.now());
  await guardarVivo(store, chat, d);
  return d;
}

function podar(d, ahora) {
  for (const [p, e] of Object.entries(d.escribiendo || {})) if (!e || !(Number(e.hasta) > ahora)) delete d.escribiendo[p];
  const ks = Object.keys(d.reacciones || {});
  if (ks.length > 1500) ks.slice(0, ks.length - 1500).forEach((k) => delete d.reacciones[k]);
}

/**
 * Quién está escribiendo en un chat, según lo guardado y según los encargos cogidos.
 * encargos: [{ persona, estado, encargo, ts, respondido }] deducidos del propio chat.
 */
export function escribiendoAhora(vivo, encargos = [], ahora = Date.now()) {
  const out = new Map();
  for (const [p, e] of Object.entries((vivo && vivo.escribiendo) || {})) {
    if (e && Number(e.hasta) > ahora) out.set(p, { persona: p, auto: !!e.auto, hasta: Number(e.hasta) });
  }
  for (const x of encargos) {
    if (!x || !x.persona || x.respondido) continue;
    if (!["ack", "in_progress"].includes(String(x.estado || ""))) continue;
    const ts = Date.parse(x.ts);
    if (Number.isFinite(ts) && ahora - ts > 6 * 3600 * 1000) continue;
    if (!out.has(x.persona)) out.set(x.persona, { persona: x.persona, auto: true, hasta: null });
  }
  return [...out.values()].map((e) => ({ ...e, nombre: PERSONAS_VIVO[e.persona] || e.persona }));
}

/** Funde las reacciones de Carlos (meta) con las de los consejeros (vivo). */
export function fundirReacciones(meta, vivo) {
  const out = {};
  const meter = (src) => {
    for (const [mid, r] of Object.entries(src || {})) {
      for (const [emoji, lista] of Object.entries(r || {})) {
        if (!Array.isArray(lista) || !lista.length) continue;
        out[mid] = out[mid] || {};
        const dst = out[mid][emoji] || [];
        for (const q of lista) if (!dst.includes(q)) dst.push(q);
        out[mid][emoji] = dst;
      }
    }
  };
  meter(meta);
  meter(vivo && vivo.reacciones);
  return out;
}

/** Encargos del chat cuyo estado indica que el consejero lo cogió y aún no ha contestado. */
export function encargosSala(doc) {
  const out = [];
  const resp = (doc && doc.respuestas) || [];
  for (const t of (doc && doc.temas) || []) {
    for (const e of Array.isArray(t.entregas) ? t.entregas : []) {
      const n = Number(e && e.encargo);
      if (!(n > 0)) continue;
      const respondido = resp.some((r) => Number(r.encargo) === n && (!r.persona || r.persona === e.persona));
      out.push({ persona: e.persona, estado: e.encargo_estado, encargo: n, ts: t.ts, respondido });
    }
  }
  return out;
}
export function encargosHilo(doc, persona) {
  const turnos = (doc && doc.turnos) || [];
  const out = [];
  turnos.forEach((t, i) => {
    if (t.rol !== "carlos" || !(Number(t.encargo) > 0)) return;
    const respondido = turnos.slice(i + 1).some((x) => x.rol === persona) || turnos.some((x) => String(x.id) === "enc-" + Number(t.encargo) + "-resp");
    out.push({ persona, estado: t.encargo_estado, encargo: Number(t.encargo), ts: t.ts, respondido });
  });
  return out;
}
