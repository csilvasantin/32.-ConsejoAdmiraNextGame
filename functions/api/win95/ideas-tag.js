import { leerAccionesPdf } from "../../../win95-idea-howto-pdf.mjs";
/**
 * /api/win95/ideas-tag — Ideas desde etiquetas (Carlos t1584u, 12-dic-2026 21:00).
 * Cuando una pieza del Stock de admira.studio lleva la etiqueta #idea (o #idea+consejero, p. ej. #ideaSteve), el Consejo
 * le hace UN plan (una sola vez por pieza): Dream · Plan · Do · Review, consejero responsable, cómo lo abordaría cada uno,
 * primer paso y riesgos. Si no está claro quién encaja, Steve Jobs. Lógica pura en win95-idea-tag-lib.mjs.
 *
 * Dónde salta: el Stock vive en admira.studio (otro proyecto) y publica su índice en stock.admira.store/stock/index.json.
 * admira.live mira ese índice: (1) al abrir la ventana «Ideas del Consejo» de Win95 (y cada minuto mientras está abierta),
 * (2) cuando el Importer de Win95 ve publicada una importación (/api/win95/importar), y (3) con GET ?escanear=1 (sin sesión,
 * solo devuelve recuentos, una vez cada 30 s). Toda pieza nueva con #idea recibe su plan; nunca se repite.
 *   GET            → { ok, planes, base, persistencia }            (sesión de persona)
 *   GET ?escanear=1 → { ok, nuevos:[{stockId, estado, dueno}], total } (sin sesión: sin textos del plan)
 *   GET ?adjunto=<stockId>&n=1..3 → una lámina del plan en SVG (sesión de persona; &descargar=1 para guardarla)
 *   POST { op:"encargado", stockId, encargo, a } → apunta en el plan que se encargó a los DeepAgents (sesión + mismo origen)
 *   POST { op:"elaborar", stockId, consejero? } → rehace o crea el plan de cualquier pieza del Stock (sesión + mismo origen)
 * Solo a mano (Carlos, 12-dic-2026 23:35): la «idea» que el Stock pone de serie a lo importado NO dispara; solo «#idea»
 * escrito a mano en el comentario o título, o «#idea+consejero» (#ideaSteve…). Los planes ya hechos por la «idea» de serie
 * no se borran: se marcan con deSerie.
 * Adjuntos 📎 (Carlos pt1585u, 12-dic-2026 23:55): cada plan lleva 3 tarjetas = 3 ficheros: tres láminas SVG dibujadas con
 * reglas fijas (lo que el consejero ha creado) y hasta 3 piezas parecidas del Stock (lo que ha mirado). Las láminas no se
 * guardan, se dibujan al pedirlas; el plan solo guarda qué miró. Los planes anteriores los reciben en el siguiente escaneo.
 * La IA de pago está desactivada (IA_ACTIVA=false) y necesita el sí de Carlos.
 * Coste: cero. El plan sale de reglas fijas (sin modelo de pago). La opinión «de viva voz» de un consejero se pide desde
 * «Nuevas Ideas» con el botón «Al consejero» que ya existe (cada plan se copia allí, carpeta «Ideas del Stock (#idea)»).
 */
import { json, sesion, mismoOrigen } from "../../_lanzadera.js";
import { KV_KEY, MAX_POR_PASADA, MAX_PLANES, CARPETA_IDEAS, detectar, marcarDeSerie, elaborarPlan, planATexto, normalizarEstado, listaPlanes, resumenDeHtml, enlaceLegible } from "../../../win95-idea-tag-lib.mjs";
import { KV_KEY as IDEAS_KEY, aplicar as aplicarIdeas, normalizarEstado as normalizarIdeas } from "../../../win95-ideas-lib.mjs";
import { armarAdjuntos, completarAdjuntos, laminaSvg, nombreLamina, LAMINAS } from "../../../win95-idea-adjuntos-lib.mjs";
import { contieneSecretoIdea } from "../../../win95-ideas-lib.mjs";
import { CARPETA_IA, MAX_PDF, completarIdeaIA, textoPlanIA, howtoSvg, planPdf, idioma } from "../../../win95-idea-howto-lib.mjs";
import { visorHowto } from "../../../win95-idea-howto-ui.mjs";
import { STOCK_INDEX } from "./entrenar.js";

const kvDe = (env) => (env && (env.CHAT_KV || env.RECORTE_KV || env.CONSUMOS_KV)) || null;
const RATE_KEY = "win95:ideas-tag:escaneo";
const RATE_MS = 30000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
let memoria = null, memoriaIdeas = null, ultimoPublico = 0;

async function leer(env) {
  const store = kvDe(env);
  if (!store) return { st: normalizarEstado(memoria), store: null };
  return { st: normalizarEstado(await store.get(KV_KEY).catch(() => null)), store };
}
async function guardar(store, st) { if (store) await store.put(KV_KEY, JSON.stringify(st)); else memoria = st; }

export async function leerIndice(f) {
  const r = await f(STOCK_INDEX, { headers: { accept: "application/json", "user-agent": "admira.live-win95-ideas" }, cf: { cacheTtl: 30 }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("stock " + r.status);
  const d = await r.json();
  return Array.isArray(d && d.items) ? d.items : [];
}

/** Resumen público del enlace original (solo LinkedIn/YouTube; si falla, el plan se hace con título y etiquetas). */
export async function leerResumen(url, f) {
  if (!enlaceLegible(url)) return "";
  try {
    const r = await f(url, { headers: { "user-agent": UA, accept: "text/html", "accept-language": "es-ES,es;q=0.9,en;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(6000) });
    if (!r.ok) return "";
    return resumenDeHtml((await r.text()).slice(0, 400000));
  } catch (_) { return ""; }
}

/** Copia los planes a «Nuevas Ideas» (carpeta «Ideas del Stock (#idea)») para trabajarlos con el botón «Al consejero». */
export async function copiarANuevasIdeas(store, planes, ahora) {
  if (!planes.length) return {};
  let st = normalizarIdeas(store ? await store.get(IDEAS_KEY).catch(() => null) : memoriaIdeas);

  const ids = {};
  for (const p of planes) {
    const nombre = p.tipo === "ideaIA" ? CARPETA_IA : CARPETA_IDEAS;
    let carpeta = st.carpetas.find(c => c.nombre === nombre);
    if (!carpeta) { const r = aplicarIdeas(st, { op:"carpeta", nombre }, {ahora}); if (!r.ok) continue; st=r.estado; carpeta=r.item; }
    const marca = "Pieza del Stock: " + p.stockId;
    const ya = st.ideas.find(i => String(i.texto || "").split("\n").includes(marca));
    if (ya && p.tipo !== "ideaIA") { ids[p.stockId] = ya.id; continue; }
    const links = [p.enlace, p.stockUrl];
    if (p.tipo === "ideaIA") links.push("https://www.admira.live/api/win95/ideas-tag?howto="+encodeURIComponent(p.stockId)+"&ver=1", "https://www.admira.live/api/win95/ideas-tag?ideaia="+encodeURIComponent(p.stockId)+"&pdf=1");
    const r = aplicarIdeas(st, { op: ya ? "editar" : "idea", ...(ya ? {id:ya.id}:{}), carpeta: carpeta.id, titulo: (p.tipo === "ideaIA" ? "#ideaIA · " : "")+p.titulo, texto: (p.tipo === "ideaIA" ? textoPlanIA(p).slice(0,5700) : planATexto(p,5800)) + "\n" + marca, enlaces: links.filter(Boolean) }, { ahora });
    if (r.ok) { st = r.estado; ids[p.stockId] = r.item.id; }
  }
  if (store) await store.put(IDEAS_KEY, JSON.stringify(st)); else memoriaIdeas = st;
  return ids;
}

/** A la copia del plan en «Nuevas Ideas» (planes de antes de los adjuntos) le añade como enlaces las piezas del Stock que miró. */
export async function anadirEnlacesIdeas(store, planes, ahora) {
  if (!planes.length) return;
  let st = normalizarIdeas(store ? await store.get(IDEAS_KEY).catch(() => null) : memoriaIdeas), cambio = false;
  for (const p of planes) {
    const idea = st.ideas.find((i) => i.id === p.ideaId); if (!idea) continue;
    const nuevos = (p.adjuntos.miro || []).map((m) => m.url).filter((u) => u && !(idea.enlaces || []).some((e) => (e && e.url) === u));
    if (!nuevos.length) continue;
    const r = aplicarIdeas(st, { op: "editar", id: idea.id, enlaces: (idea.enlaces || []).concat(nuevos) }, { ahora });
    if (r.ok) { st = r.estado; cambio = true; }
  }
  if (!cambio) return;
  if (store) await store.put(IDEAS_KEY, JSON.stringify(st)); else memoriaIdeas = st;
}

/** El gancho: mira el índice del Stock y hace el plan de cada pieza nueva con #idea (una sola vez). */
export async function escanear(env, f, { ahora = Date.now(), max = MAX_POR_PASADA } = {}) {
  const { st, store } = await leer(env);
  const items = await leerIndice(f);
  const { estado, nuevas } = detectar(st, items);
  const marcados = marcarDeSerie(estado, items);
  const hechos = [];
  const retro = completarAdjuntos(estado, items, { ahora });
  for (const it of nuevas.slice(0, max)) {
    if (contieneSecretoIdea(JSON.stringify([it.title,it.comment,it.prompt,it.tags]))) continue;
    const resumen = await leerResumen(it.prompt, f);
    const anterior = estado.planes[String(it.id)];
    const p = completarIdeaIA(elaborarPlan(it, { resumen, ahora }), it, anterior);
    if (anterior) { p.creado=anterior.creado || ahora; if(anterior.encargos) p.encargos=anterior.encargos; }
    if (p.tipo === "ideaIA" && !p.pdf?.adjunto) await guardarPdf(env, store, p, planPdf(p), false);
    p.adjuntos = armarAdjuntos(p, it, items, { ahora });
    estado.planes[p.stockId] = p; hechos.push(p);
  }
  const quedan = Math.max(0, nuevas.length - hechos.length);
  for (const it of nuevas.slice(max)) {
    const id = String(it.id);
    if (!estado.planes[id]) estado.planes[id] = { stockId: id, titulo: String(it.title || id).slice(0, 110), estado: "pendiente", creado: ahora, actualizado: ahora };
  }
  await anadirEnlacesIdeas(store, retro.filter((p) => p.ideaId), ahora).catch(() => {});
  const ideas = await copiarANuevasIdeas(store, hechos, ahora).catch(() => ({}));
  for (const p of hechos) if (ideas[p.stockId]) p.ideaId = ideas[p.stockId];
  const orden = listaPlanes(estado);
  if (orden.length > MAX_PLANES) for (const p of orden.slice(MAX_PLANES)) delete estado.planes[p.stockId];
  if (hechos.length || quedan || marcados || retro.length || !st.baseHecha || !st.baseManualHecha) { estado.actualizado = ahora; await guardar(store, estado); }
  return { estado, hechos, quedan, persistencia: store ? "kv" : "memoria" };
}

/** Termina los «pendiente» que quedaron de una pasada anterior (se rehacen en la siguiente). */
function pendientes(estado) { return Object.values(estado.planes).filter((p) => p.estado === "pendiente").map((p) => p.stockId); }

async function permitirPublico(store, ahora) {
  if (ahora - ultimoPublico < RATE_MS) return false;
  if (store) {
    const ult = Number(await store.get(RATE_KEY).catch(() => 0)) || 0;
    if (ahora - ult < RATE_MS) return false;
    await store.put(RATE_KEY, String(ahora), { expirationTtl: 120 }).catch(() => {});
  }
  ultimoPublico = ahora;
  return true;
}

export async function onRequestGet({ request, env, fetchImpl, fetch: fetchCtx }) {
  const f = fetchImpl || fetchCtx || fetch;
  const qp = new URL(request.url).searchParams;
  const s = await sesion(request, env, f, { escritura: false });
  if (!s.ok) {
    if (qp.get("escanear") !== "1" || qp.has("howto") || qp.has("ideaia") || qp.has("pdf")) return json({ ok: false, error: s.error }, s.status);
    const ahora = Date.now();
    if (!(await permitirPublico(kvDe(env), ahora))) return json({ ok: true, espera: true, nuevos: [] });
    try {
      const r = await escanear(env, f, { ahora });
      return json({ ok: true, nuevos: r.hechos.map((p) => ({ stockId: p.stockId, estado: p.estado, dueno: p.dueno.persona })), quedan: r.quedan, total: Object.keys(r.estado.planes).length });
    } catch (e) { return json({ ok: false, error: "Stock no contesta (" + ((e && e.message) || "error") + ")" }, 502); }
  }
  if (qp.has("howto") || qp.has("ideaia")) return servirIdeaIA(env, qp);
  if (qp.get("adjunto")) {
    const id = String(qp.get("adjunto")), n = Number(qp.get("n"));
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(id) || !LAMINAS[n - 1]) return json({ ok: false, error: "lámina" }, 400);
    const { st } = await leer(env);
    const plan = st.planes[id];
    if (!plan || plan.estado !== "listo") return json({ ok: false, error: "esa idea aún no tiene plan" }, 404);
    const svg = laminaSvg(plan, n);
    return new Response(svg, { status: 200, headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "private, max-age=60", "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", "x-robots-tag": "noindex, nofollow",
      "content-disposition": (qp.get("descargar") === "1" ? "attachment" : "inline") + '; filename="' + nombreLamina(plan, n) + '"' } });
  }
  let r, aviso = "";
  try { r = await escanear(env, f); }
  catch (e) { aviso = "No se pudo leer el Stock ahora (" + ((e && e.message) || "error") + "); se enseñan los planes guardados."; const l = await leer(env); r = { estado: l.st, hechos: [], quedan: 0, persistencia: l.store ? "kv" : "memoria" }; }
  if (contieneSecretoIdea(JSON.stringify(r.estado))) return json({ok:false,error:"planes retenidos por datos privados"},422);
  return json({ ok: true, planes: listaPlanes(r.estado), nuevos: r.hechos.map((p) => p.stockId), pendientes: pendientes(r.estado), base: r.estado.base.length, persistencia: r.persistencia, aviso });
}

export async function onRequestPost({ request, env, fetchImpl, fetch: fetchCtx }) {
  const f = fetchImpl || fetchCtx || fetch;
  if (!mismoOrigen(request)) return json({ ok: false, error: "origen" }, 403);
  const s = await sesion(request, env, f, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.error }, s.status);
  let body;
  try { const raw = await request.text(); if (raw.length > 2000) return json({ ok: false, error: "cuerpo demasiado grande" }, 413); body = JSON.parse(raw || "{}"); }
  catch (_) { return json({ ok: false, error: "json inválido" }, 400); }
  if (!body || (body.op !== "elaborar" && body.op !== "encargado")) return json({ ok: false, error: "operación desconocida" }, 400);
  const id = String(body.stockId || "");
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) return json({ ok: false, error: "pieza" }, 400);
  if (body.op === "encargado") {
    const { st, store } = await leer(env);
    const plan = st.planes[id];
    if (!plan) return json({ ok: false, error: "esa idea no tiene plan" }, 404);
    const encargo = Number(body.encargo);
    if (!Number.isInteger(encargo) || encargo < 1 || encargo > 99999999) return json({ ok: false, error: "número de encargo" }, 400);
    const ahora = Date.now();
    plan.encargos = (Array.isArray(plan.encargos) ? plan.encargos : []).filter((e) => e && e.encargo !== encargo).concat({ encargo, a: String(body.a || "").replace(/[\u0000-\u001f]+/g, " ").slice(0, 80), cuando: ahora }).slice(-5);
    st.actualizado = ahora; await guardar(store, st);
    return json({ ok: true, plan, planes: listaPlanes(st) });
  }
  let items;
  try { items = await leerIndice(f); } catch (e) { return json({ ok: false, error: "Stock no contesta (" + ((e && e.message) || "error") + ")" }, 502); }
  const it = items.find((x) => x && String(x.id) === id);
  if (!it) return json({ ok: false, error: "esa pieza no está en el Stock" }, 404);
  const { st, store } = await leer(env);
  const ahora = Date.now();
  const forzado = /^[a-z]{2,12}$/.test(String(body.consejero || "")) ? String(body.consejero) : null;
  const p = completarIdeaIA(elaborarPlan(it, { resumen: await leerResumen(it.prompt, f), ahora, forzado }), it, st.planes[id]);
  if (p.tipo === "ideaIA" && !p.pdf?.adjunto) await guardarPdf(env, store, p, planPdf(p), false);
  if (contieneSecretoIdea(JSON.stringify(p))) return json({ok:false,error:"datos privados"},422);
  p.adjuntos = armarAdjuntos(p, it, items, { ahora });
  const antes = st.planes[id];
  if (antes && Array.isArray(antes.encargos)) p.encargos = antes.encargos;
  if (antes && antes.creado) p.creado = antes.creado;
  if (antes && antes.ideaId) p.ideaId = antes.ideaId;
  { const ids = await copiarANuevasIdeas(store, [p], ahora); if (ids[id]) p.ideaId = ids[id]; }
  st.planes[id] = p; st.actualizado = ahora;
  await guardar(store, st);
  return json({ ok: true, plan: p, planes: listaPlanes(st) });
}

export function _olvidarMemoria() { memoria = null; memoriaIdeas = null; ultimoPublico = 0; }

// Only the existing R2 binding is used; KV is the persistent fallback.
const pdfKey = id => "win95:ideaia:pdf:v1:" + id;
const idValido = id => /^[A-Za-z0-9_-]{4,64}$/.test(id);
async function guardarPdf(env, store, p, bytes, adjunto) {
  const key=pdfKey(p.stockId);
  if (env?.OJOS_R2) { await env.OJOS_R2.put(key, bytes, {httpMetadata:{contentType:"application/pdf"}}); p.pdf={almacen:"r2",bytes:bytes.length,adjunto}; }
  else if (store) { let bin=""; for(const b of bytes) bin+=String.fromCharCode(b); await store.put(key,btoa(bin)); p.pdf={almacen:"kv",bytes:bytes.length,adjunto}; }
  else throw new Error("PDF necesita KV o R2 persistente");
}
async function leerPdf(env,store,p) {
  if(p.pdf?.almacen === "r2") { const o=await env.OJOS_R2?.get(pdfKey(p.stockId)); return o ? new Uint8Array(await o.arrayBuffer()) : null; }
  const raw=await store?.get(pdfKey(p.stockId));
  return raw ? Uint8Array.from(atob(raw),c=>c.charCodeAt(0)) : null;
}
async function servirIdeaIA(env,qp) {
  const id=qp.get("howto") || qp.get("ideaia");
  if(!idValido(id)) return json({ok:false,error:"pieza"},400);
  const {st,store}=await leer(env),p=st.planes[id];
  if(!p || p.tipo!=="ideaIA") return json({ok:false,error:"plan #ideaIA no encontrado"},404);
  if(contieneSecretoIdea(JSON.stringify(p))) return json({ok:false,error:"datos privados"},422);
  const lang=idioma(qp.get("lang"));
  const headers={"cache-control":"private, no-store","x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow","content-security-policy":"default-src 'none'"};
  if(qp.get("pdf")==="1") {
    const bytes=await leerPdf(env,store,p);
    if(!bytes) return json({ok:false,error:"PDF no encontrado"},404);
    return new Response(bytes,{headers:{...headers,"content-type":"application/pdf","content-disposition":(qp.get("descargar")==="1"?"attachment":"inline")+`; filename="ideaIA-stock-${p.numero}.pdf"`}});
  }
  if(qp.get("ver")==="1") return new Response(visorHowto(p,lang),{headers:{...headers,"content-type":"text/html; charset=utf-8","content-security-policy":"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"}});
  // No Browser Rendering binding exists in this project: png=1 returns SVG.
  return new Response(howtoSvg(p,{lang}),{headers:{...headers,"content-type":"image/svg+xml; charset=utf-8","content-disposition":(qp.get("descargar")==="1"?"attachment":"inline")+`; filename="ideaIA-stock-${p.numero}-${lang}.svg"`}});
}
export async function onRequestPut({request,env,fetchImpl,fetch:fetchCtx}) {
  if(!mismoOrigen(request)) return json({ok:false,error:"origen"},403);
  const s=await sesion(request,env,fetchImpl || fetchCtx || fetch,{escritura:true});
  if(!s.ok) return json({ok:false,error:s.error},s.status);
  const qp=new URL(request.url).searchParams,id=qp.get("ideaia");
  if(!idValido(id) || qp.get("pdf")!=="1") return json({ok:false,error:"pieza/pdf"},400);
  if(request.headers.get("content-type")?.split(";")[0]!=="application/pdf") return json({ok:false,error:"solo PDF"},415);
  if(Number(request.headers.get("content-length"))>MAX_PDF) return json({ok:false,error:"máximo 5 MB"},413);
  const reader=request.body?.getReader(),chunks=[];let size=0;
  if(!reader) return json({ok:false,error:"PDF vacío"},400);
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_PDF){await reader.cancel();return json({ok:false,error:"máximo 5 MB"},413);}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
  let acciones;try{acciones=await leerAccionesPdf(bytes);}catch(e){return json({ok:false,error:e.message},422);}
  const {st,store}=await leer(env),p=st.planes[id];
  if(!p || p.tipo!=="ideaIA") return json({ok:false,error:"plan no encontrado"},404);
  if(!store && !env?.OJOS_R2) return json({ok:false,error:"sin almacenamiento persistente"},503);
  p.acciones=acciones;p.accionesFuente="pdf";p.actualizado=Date.now();
  await guardarPdf(env,store,p,bytes,true);
  const ids=await copiarANuevasIdeas(store,[p],p.actualizado);if(ids[id])p.ideaId=ids[id];
  st.actualizado=p.actualizado;await guardar(store,st);
  return json({ok:true,plan:p});
}
