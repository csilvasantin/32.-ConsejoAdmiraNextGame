/**
 * GET /api/win95/emision — inventario saneado de piezas públicas de
 * admira.tv para el player virtual-win95.
 *   · sin parámetro o ?lista=media → Admira Media Player (hashtags #win95,
 *     #genero95, #WindowsMediaPlayer y #AdmiraMediaPlayer), solo vídeo e imagen:
 *     el audio de esas etiquetas se omite (es de AdmirAmp) y se cuenta en audioOmitido;
 *   · ?lista=winamp → AdmirAmp (hashtag #winamp), encargo #7751: Winamp
 *     va directo a la emisión del player virtual, sin raspar el Stock.
 *   · ?lista=idea → Mac 1984 de la mesa (12-dic-2026): SOLO vídeos del Stock con #idea puesto a mano (13-dic-2026 15:09: la «idea» de serie del Stock no cuenta; ver soloIdeasAMano), de la más nueva a la más antigua
 *     (ordenados por número de Stock; el primero es «la última idea»). Misma emisión de admira.tv que el resto de players virtuales.
 *   · ?lista=entreno&tag=csilva → Demo Universidad Entreno (10-dic-2026): la playlist del hashtag de UN consejero
 *     (HASHTAGS_CONSEJEROS de win95-emision-lib.mjs, lista cerrada); vídeo e imagen, sin audio. Vacía = total 0.
 *   · ?lista=aprende&tag=sjobs[&conservar=id,id…] → Consejero que aprende (16-dic-2026): del índice del Stock, lo que lleva
 *     #consejero<Nombre>/<Apellido>, lo ya identificado como suyo y los últimos vídeos; `conservar` = relleno ya congelado
 *     (devuelve los que siguen vivos). Lógica en win95-consejero-aprende-lib.mjs.
 * No es un proxy abierto: pantalla y listas van fijas (otra lista → 400),
 * y solo se devuelven campos públicos (título, tipo, duración, URL https
 * de hosts Admira). Sin secretos.
 * /api/* no pasa por la verja HTML, así que aquí se exige cookie de
 * la puerta o sesión de Google del visitante. 401 si no hay sesión.
 */
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { SCREEN, tagsDeLista, playlistUnica, unirVideosWinamp, soloVideoImagen, TAGS_WINAMP, tagConsejero, TAG_IDEA, MAX_IDEAS, ideasEnOrden, altaDePieza, ordenPieza, soloIdeasAMano } from "../../../win95-emision-lib.mjs";
import { leerIndice } from "./ideas-tag.js";
import { tagEntrenoConsejero } from "../../../win95-entrenar-lib.mjs";
import { personaDeHashtag, hashtagsAprende, relacionados as relacionadosAprende, identificados as identificadosAprende, ultimos as ultimosAprende, vivos as vivosAprende, leerConservar } from "../../../win95-consejero-aprende-lib.mjs";
import { KV_KEY as TAGS_KEY, normalizarEstado as normalizarTags, extrasDe } from "../../../win95-idea-tags-lib.mjs";

const UPSTREAM = "https://admira.tv/api/emision";
const CABECERAS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

function json(datos, status = 200) {
  return new Response(JSON.stringify(datos), { status, headers: CABECERAS });
}

function hostOk(hostname) {
  const h = String(hostname || "");
  return (
    h === "api.admira.store" ||
    h === "admira.store" ||
    h === "admira.tv" ||
    h === "www.admira.tv" ||
    h === "admira.studio" ||
    h === "www.admira.studio" ||
    /\.admira\.(store|tv|studio)$/.test(h)
  );
}

function urlPublica(u) {
  if (typeof u !== "string" || !u) return "";
  try {
    const x = new URL(u);
    if (x.protocol !== "https:") return "";
    if (!hostOk(x.hostname)) return "";
    return x.toString();
  } catch {
    return "";
  }
}

function piezaPublica(p) {
  if (!p || typeof p !== "object") return null;
  const url = urlPublica(p.url);
  if (!url) return null;
  const tipo = String(p.tipo || p.medio || "").slice(0, 40);
  if (tipo && !/^(video|imagen|image|html|url|audio)$/i.test(tipo)) {
    // Se admite igualmente: el player solo reproduce si el recurso abre.
  }
  const pieza = {
    id: String(p.id || p.stockId || "").slice(0, 80),
    titulo: String(p.titulo || "").slice(0, 200),
    tipo: tipo || "video",
    duracion: Number(p.duracion) > 0 ? Number(p.duracion) : 0,
    url,
  };
  // El número de Stock ordena «lo último»; la miniatura es el cartel del vídeo mientras carga. Solo si vienen y son públicos.
  if (Number(p.num) > 0) pieza.num = Number(p.num);
  const mini = urlPublica(p.miniatura);
  if (mini) pieza.miniatura = mini;
  const artista = p.artista || p.artist;
  if (typeof artista === "string" && artista.trim()) pieza.artista = artista.trim().slice(0, 160);
  const descripcion = p.descripcion || p.description;
  if (typeof descripcion === "string" && descripcion.trim()) pieza.descripcion = descripcion.trim().slice(0, 600);
  const etiquetas = Array.isArray(p.tags) ? p.tags : Array.isArray(p.hashtags) ? p.hashtags : Array.isArray(p.etiquetas) ? p.etiquetas : [];
  const limpias = etiquetas.filter((x) => typeof x === "string" && x.trim()).slice(0, 20).map((x) => x.trim());
  if (limpias.length) pieza.tags = limpias;
  return pieza;
}

const kvDe = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;

async function autorizado(request, env) {
  const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request));
  if (d) return true;
  return !!(await emailGoogle(request, env));
}

async function leerTag(tag, fetchImpl, max = 50) {
  const u = `${UPSTREAM}?screen=${encodeURIComponent(SCREEN)}&tag=${encodeURIComponent(tag)}`;
  const r = await fetchImpl(u, {
    headers: { accept: "application/json", "user-agent": "admira.live-win95" },
    redirect: "follow",
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) return { tag, total: 0, piezas: [], aviso: `admira.tv ${r.status}` };
  const d = await r.json();
  const raw = Array.isArray(d && d.piezas) ? d.piezas : [];
  const piezas = raw.map(piezaPublica).filter(Boolean).slice(0, max);
  const avisos = Array.isArray(d && d.avisos) ? d.avisos : [];
  const aviso = avisos.map((a) => (a && (a.es || a.en)) || "").filter(Boolean)[0] || "";
  return { tag, total: piezas.length, piezas, aviso: aviso.slice(0, 240) };
}

export async function onRequestGet({ request, env, fetch: fetchImpl }) {
  if (!(await autorizado(request, env))) return json({ ok: false, error: "sesion" }, 401);
  let lista = "media";
  try {
    lista = new URL(request.url).searchParams.get("lista") || "media";
  } catch {
    lista = "media";
  }
  const f = fetchImpl || fetch;
  if (String(lista).toLowerCase() === "idea") {
    try {
      const t = await leerTag(TAG_IDEA, f, 1000);
      // Solo #idea puesto a mano (ver soloIdeasAMano): el Stock pone «idea» de serie a todo lo que importa. Sin tocar ni borrar nada del Stock.
      // Si el índice del Stock no contesta no se puede comprobar: 502 y el player conserva la lista que ya tenía (nunca se cuelan las de serie).
      let filtro = { piezas: [], deSerie: 0, sinIndice: 0 };
      if (t.piezas.length) {
        const store = kvDe(env);
        const [indice, extras] = await Promise.all([
          leerIndice(f),
          store ? store.get(TAGS_KEY).catch(() => null) : null,
        ]);
        const est = normalizarTags(extras);
        filtro = soloIdeasAMano(t.piezas, indice, (id) => extrasDe(est, id));
      }
      const playlist = ideasEnOrden(filtro.piezas, MAX_IDEAS).map((p) => ({ ...p, tag: TAG_IDEA, alta: altaDePieza(p), orden: ordenPieza(p) }));
      return json({ ok: true, screen: SCREEN, lista: "idea", tag: TAG_IDEA, criterio: "idea-a-mano", playlist, total: playlist.length, piezasConTag: t.total, noVideo: t.total - ideasEnOrden(t.piezas, 100000).length, ideaDeSerie: filtro.deSerie, sinIndice: filtro.sinIndice, aviso: t.aviso || "", at: new Date().toISOString() });
    } catch (e) {
      return json({ ok: false, error: "admira.tv o el Stock no contestan (" + (e && e.name ? e.name : "error") + ")" }, 502);
    }
  }
  if (String(lista).toLowerCase() === "entreno") {
    let tag = null;
    try { tag = tagConsejero(new URL(request.url).searchParams.get("tag")); } catch { tag = null; }
    if (!tag) return json({ ok: false, error: "tag" }, 400);
    try {
      // Carlos, 14-dic-2026: los otros 6 ventiladores ponen los vídeos del Stock con #entreno<Nombre> (#entrenoJobs, #entrenoWoz…).
      const entreno = tagEntrenoConsejero(tag);
      let piezasEntreno = [];
      try { piezasEntreno = videosEntreno(await leerIndice(f), entreno); } catch { piezasEntreno = []; }
      if (piezasEntreno.length) {
        return json({ ok: true, screen: SCREEN, lista: "entreno", tag, tagEntreno: entreno, fuente: "stock-entreno", playlist: piezasEntreno, total: piezasEntreno.length, at: new Date().toISOString() });
      }
      // Sin vídeos #entreno<Nombre>: la playlist por hashtag de siempre (compatibilidad).
      const t = await leerTag(tag, f);
      const sv = soloVideoImagen([t]);
      const playlist = playlistUnica(sv.tags);
      return json({ ok: true, screen: SCREEN, lista: "entreno", tag, tagEntreno: entreno, fuente: "hashtag", tags: sv.tags, playlist, total: playlist.length, audioOmitido: sv.omitidas, at: new Date().toISOString() });
    } catch (e) {
      return json({ ok: false, error: "admira.tv no contesta (" + (e && e.name ? e.name : "error") + ")" }, 502);
    }
  }
  if (String(lista).toLowerCase() === "aprende") {
    // Consejero que aprende (Carlos, 16-dic-2026): lo del Stock con #consejero<Nombre>/<Apellido>, lo ya identificado como suyo
    // y los últimos vídeos (relleno). La ventana mezcla y reparte con win95-consejero-aprende-lib.mjs; aquí solo se lee el índice.
    let tag = null, conservar = [];
    try {
      const sp = new URL(request.url).searchParams;
      tag = tagConsejero(sp.get("tag"));
      conservar = leerConservar(sp.get("conservar"));
    } catch { tag = null; }
    const persona = personaDeHashtag(tag);
    if (!tag || !persona) return json({ ok: false, error: "tag" }, 400);
    try {
      const items = await leerIndice(f);
      const pub = (lista) => lista.map((p) => { const url = urlPublica(p.url); return url ? { ...p, url } : null; }).filter(Boolean);
      const relacionados = pub(relacionadosAprende(items, persona));
      const identificados = pub(identificadosAprende(items, persona, { excluir: relacionados.map((p) => p.id) }));
      const ultimos = pub(ultimosAprende(items, { excluir: relacionados.concat(identificados).map((p) => p.id) }));
      return json({ ok: true, screen: SCREEN, lista: "aprende", tag, persona, hashtags: hashtagsAprende(persona).map((h) => "#" + h), relacionados, identificados, ultimos, conservar: pub(vivosAprende(items, conservar)), total: relacionados.length, at: new Date().toISOString() });
    } catch (e) {
      return json({ ok: false, error: "el Stock no contesta (" + (e && e.name ? e.name : "error") + ")" }, 502);
    }
  }
  const TAGS = tagsDeLista(lista);
  if (!TAGS) return json({ ok: false, error: "lista" }, 400);
  try {
    let tags = await Promise.all(TAGS.map((t) => leerTag(t, f)));
    let audioOmitido = 0;
    // #8088: en la lista media, los VÍDEOS de #winamp se suman a #AdmiraMediaPlayer (el audio sigue en AdmirAmp).
    if (String(lista).toLowerCase() === "media") {
      const winamp = await leerTag(TAGS_WINAMP[0], f).catch(() => null);
      tags = unirVideosWinamp(tags, winamp);
      // El Media Player es de vídeo e imagen: el audio (aunque lleve #AdmiraMediaPlayer) es de AdmirAmp.
      const sv = soloVideoImagen(tags);
      tags = sv.tags;
      audioOmitido = sv.omitidas;
    }
    const playlist = playlistUnica(tags);
    return json({
      ok: true,
      screen: SCREEN,
      lista: String(lista).toLowerCase(),
      tags,
      playlist,
      total: playlist.length,
      audioOmitido,
      at: new Date().toISOString(),
    });
  } catch (e) {
    const name = e && e.name ? e.name : "error";
    return json({ ok: false, error: "admira.tv no contesta (" + name + ")" }, 502);
  }
}

/** Vídeos del Stock con la etiqueta #entreno<Nombre>, del más nuevo al más antiguo. */
function videosEntreno(items, entreno) {
  if (!entreno) return [];
  const k = entreno.toLowerCase();
  const lista = (Array.isArray(items) ? items : []).filter((it) => it && !it.oculto && Array.isArray(it.tags)
    && it.tags.some((t) => String(t).replace(/^#/, "").toLowerCase() === k)
    && /^(video|capsula)$/i.test(String(it.type || "")) && /\.(mp4|webm|mov)(\?|$)/i.test(String(it.url || "")));
  lista.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const out = [], vistos = new Set();
  for (const it of lista) {
    const pz = piezaPublica({ id: it.id, titulo: it.title || it.prompt || "", tipo: "video", url: it.url, num: it.num, miniatura: it.thumbnail });
    if (pz && pz.id && !vistos.has(pz.id)) { vistos.add(pz.id); out.push(pz); }
  }
  return out.slice(0, 72);
}
