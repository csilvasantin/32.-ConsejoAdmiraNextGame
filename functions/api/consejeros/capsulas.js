import { autorizadoSuperprotegido, json } from '../council/_auth.mjs';
import { kv } from '../../../chat-hilo-http.mjs';
import { analizarContenidoCapsula, aplicarAprendizajeCapsula } from '../../../consejo-ask-lib.mjs';
import { MAX_TEXTO, MAX_CAPSULAS, limpiar, fuenteDeUrl, idCapsula, prefijoCapsulas, claveCapsula, resolverIdentidadConsejero, validarAnalisis } from '../../../consejeros-capsulas-lib.mjs';
import { leerFuenteCapsula } from '../../../consejeros-capsulas-fuentes.mjs';
import { pedidoNodo, cabecerasNodo, nodos } from '../win95/importar.js';
import { leerStock } from '../win95/entrenar.js';
import { confirmarVideoConsejero, comprobarConexionStock } from '../../../consejeros-stock-lib.mjs';
import { agregarEntreno, normalizarEntreno, claveKvConsejero, CLAVE_KV_RESUMEN, resumenDeLista } from '../../../consejeros-entrenos-lib.mjs';

const ID = /^[a-f0-9]{24}$/;
const JOB = /^[a-z0-9_-]{1,160}$/i;
async function leer(store, key, fallback = null) { const raw = await store.get(key); try { return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } }
function publica(c) { const { contenido, job, ...rest } = c; return { ...rest, contenido: contenido ? { tipo: contenido.tipo, idioma: contenido.idioma, parcial: contenido.parcial, caracteres: contenido.texto.length } : null }; }
async function guardar(store, c, identity) {
 // KV limita las escrituras sucesivas de una clave a una por segundo.
 // Studio y un modelo rápido pueden completar etapas dentro del mismo segundo.
 const elapsed = Date.now() - Date.parse(c.actualizado || '');
 if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 1100) await new Promise(resolve => setTimeout(resolve, 1100 - elapsed));
 c.actualizado = new Date().toISOString(); await store.put(claveCapsula(identity, c.id), JSON.stringify(c)); return c;
}
async function acceso(request, env) {
 const auth = await autorizadoSuperprotegido(request, env);
 if (!auth.ok) return json({ ok: false, error: auth.error }, auth.status || 401);
 if (request.method !== 'GET' && request.headers.get('Origin') && request.headers.get('Origin') !== new URL(request.url).origin) return json({ ok: false, error: 'Origen no autorizado.' }, 403);
 if (!kv(env)) return json({ ok: false, error: 'No hay almacenamiento disponible.' }, 503);
 return null;
}
export async function onRequestGet({ request, env, fetch: fetchImpl }) {
 const denied = await acceso(request, env); if (denied) return denied;
 if(new URL(request.url).searchParams.get('conexionStock')==='1')return json({ok:true,stock:await comprobarConexionStock(env,fetchImpl||fetch)});
 const q = new URL(request.url).searchParams, identity = resolverIdentidadConsejero(q.get('consejero'));
 if (!identity) return json({ ok: false, error: 'Elige un consejero reconocido.' }, 400);
 const store = kv(env), id = q.get('id');
 if (id) { if (!ID.test(id)) return json({ ok: false, error: 'Cápsula no válida.' }, 400); const c = await leer(store, claveCapsula(identity, id)); return c ? json({ ok: true, capsula: publica(c) }) : json({ ok: false, error: 'Cápsula no encontrada para este consejero.' }, 404); }
 const keys = await store.list({ prefix: prefijoCapsulas(identity), limit: MAX_CAPSULAS });
 const items = (await Promise.all(keys.keys.map(k => leer(store, k.name)))).filter(Boolean).sort((a, b) => b.actualizado.localeCompare(a.actualizado));
 return json({ ok: true, consejero: identity, capsulas: items.map(publica) });
}
async function importar(env, f, c, identity) {
 if (c.fuente.tipo === 'studio') { c.importacion = 'stock'; await confirmarEtiquetas(env, f, c, identity); return; }
 if (c.fuente.tipo !== 'youtube') { c.estado = 'importada'; c.importacion = 'referencia'; return; }
 const stock = await leerStock(f,{soloVideo:true}).catch(() => new Map());
 if (stock.has(c.fuente.id)) { c.stockId = stock.get(c.fuente.id).stockId; c.importacion = 'stock-existente'; await confirmarEtiquetas(env, f, c, identity); return; }
 const lista = nodos(env);
 for (let n = 0; n < lista.length; n++) {
  try {
   const r = await f(lista[n] + '/import-to-stock', { method: 'POST', headers: { ...cabecerasNodo(env), 'content-type': 'application/json' }, body: JSON.stringify(pedidoNodo(identity, c.fuente.id, 'Cápsula de aprendizaje')), signal: AbortSignal.timeout(20000) });
   const d = await r.json(); if (r.ok && JOB.test(String(d.jobId || ''))) { c.job = { id: d.jobId, nodo: n }; c.estado = 'importando'; c.importacion = 'stock'; return; }
  } catch { /* sin mostrar detalles de la flota al cliente */ }
 }
 c.estado = 'error'; c.aviso = 'No se ha podido confirmar la importación al Stock. Conservamos la URL; puedes reintentar.';
}
async function confirmarEtiquetas(env, f, c, identity) {
 try {
  Object.assign(c, await confirmarVideoConsejero(env, f, {fuente:c.fuente,consejero:identity,stockId:c.stockId}));
  c.estado = c.analisis ? 'aprendida' : 'importada'; c.aviso = ''; return true;
 } catch (e) { c.estado = 'etiquetando'; c.etiquetasConfirmadas = false; c.aviso = e.message; return false; }
}
async function historial(store, identity, c) {
 const nuevo = normalizarEntreno({ id: 'capsula-' + c.id, persona: identity.persona, accion: 'capsula_aprendida', modo: 'capsula', resumen: 'Cápsula analizada: ' + c.analisis.resumen, piezas: [{ id: c.id, stockId: c.stockId, titulo: c.titulo, url: c.fuente.url, tipo: 'cápsula' }] });
 const key = claveKvConsejero(identity.slug), actual = await leer(store, key, []), r = agregarEntreno(actual, nuevo);
 await store.put(key, JSON.stringify(r.lista)); const resumen = await leer(store, CLAVE_KV_RESUMEN, {}); resumen[identity.slug] = resumenDeLista(r.lista); await store.put(CLAVE_KV_RESUMEN, JSON.stringify(resumen));
}
export async function onRequestPost({ request, env, fetch: fetchImpl, analizarImpl = analizarContenidoCapsula, aplicarImpl = aplicarAprendizajeCapsula, fuenteImpl = leerFuenteCapsula }) {
 const denied = await acceso(request, env); if (denied) return denied;
 let b; try { const raw = await request.text(); if (raw.length > MAX_TEXTO + 5000) return json({ ok: false, error: 'Texto demasiado largo.' }, 413); b = JSON.parse(raw); } catch { return json({ ok: false, error: 'Datos no válidos.' }, 400); }
 const identity = resolverIdentidadConsejero(b?.consejero); if (!identity) return json({ ok: false, error: 'Elige un consejero reconocido.' }, 400);
 const store = kv(env), f = fetchImpl || fetch;
 if (b.accion === 'importar') {
  const fuente = fuenteDeUrl(b.url); if (!fuente) return json({ ok: false, error: 'Escribe una URL HTTPS válida.' }, 400);
  if (typeof b.transcripcion === 'string' && b.transcripcion.length > MAX_TEXTO) return json({ ok: false, error: 'La transcripción admite hasta 24.000 caracteres.' }, 413);
  const texto = limpiar(b.transcripcion, MAX_TEXTO);
  if (fuente.tipo === 'referencia' && texto.length < 60) return json({ ok: false, error: 'Para esta web pega también el texto o la transcripción. La lectura automática admite YouTube y cápsulas con guion publicado de Admira Studio.' }, 422);
  const id = await idCapsula(fuente), old = await leer(store, claveCapsula(identity, id));
  if (old && old.estado !== 'error') {
   if (old.fuente.tipo !== 'referencia' && !['importando','analizando'].includes(old.estado)) { await confirmarEtiquetas(env, f, old, identity); await guardar(store, old, identity); }
   return json({ ok: true, duplicada: true, capsula: publica(old) });
  }
  const keys = await store.list({ prefix: prefijoCapsulas(identity), limit: MAX_CAPSULAS });
  if (!old && keys.keys.length >= MAX_CAPSULAS) return json({ ok: false, error: 'El cuaderno admite 40 cápsulas. Elimina una antes de importar otra.' }, 409);
  const c = { id, consejero: identity.slug, fuente, titulo: fuente.tipo === 'youtube' ? 'YouTube · ' + fuente.id : fuente.url, creado: old?.creado || new Date().toISOString(), inicioImportacion: new Date().toISOString(), contenido: texto.length >= 60 ? { texto, tipo: 'texto-aportado', parcial: true, idioma: '' } : null };
  await importar(env, f, c, identity); await guardar(store, c, identity); return json({ ok: true, capsula: publica(c) }, 201);
 }
 if (!ID.test(String(b.id || ''))) return json({ ok: false, error: 'Selecciona una cápsula.' }, 400);
 const c = await leer(store, claveCapsula(identity, b.id)); if (!c) return json({ ok: false, error: 'Cápsula no encontrada para este consejero.' }, 404);
 if (b.accion === 'eliminar') { await store.delete(claveCapsula(identity, c.id)); return json({ ok: true }); }
 if (b.accion === 'comprobar') {
  if (c.estado === 'importando' && c.job) {
   try {
    const r = await f(nodos(env)[c.job.nodo] + '/status?id=' + encodeURIComponent(c.job.id), { headers: cabecerasNodo(env), signal: AbortSignal.timeout(15000) });
    const d = await r.json();
    if (r.ok && d.ok !== false && /^(published|done)$/.test(d.state) && limpiar(d.assetId, 120)) { c.stockId = limpiar(d.assetId, 120); c.titulo = limpiar(d.title, 180) || c.titulo; delete c.job; await confirmarEtiquetas(env, f, c, identity); }
    else if (!r.ok || d.ok === false || /^(error|notfound)$/.test(d.state)) { c.estado = 'error'; c.aviso = 'El importador no ha confirmado esta cápsula. Puedes reintentar.'; }
    else if (Date.now() - Date.parse(c.inicioImportacion || c.creado) > 8 * 60000) { c.estado = 'error'; c.aviso = 'La importación sigue sin confirmar tras ocho minutos. Puedes reintentar.'; }
    await guardar(store, c, identity);
   } catch { return json({ ok: false, error: 'El importador no responde ahora. Reintenta la comprobación.' }, 502); }
  }
  else if (c.estado === 'etiquetando' || (c.fuente.tipo !== 'referencia' && !c.etiquetasConfirmadas)) { await confirmarEtiquetas(env, f, c, identity); await guardar(store, c, identity); }
  return json({ ok: true, capsula: publica(c) });
 }
 if (b.accion === 'analizar') {
  if (typeof b.transcripcion === 'string' && b.transcripcion.length > MAX_TEXTO) return json({ ok: false, error: 'La transcripción admite hasta 24.000 caracteres.' }, 413);
  if (['importando', 'error'].includes(c.estado)) return json({ ok: false, error: 'Primero debe confirmarse la importación.' }, 409);
  if (c.estado === 'analizando' && Date.now() - Date.parse(c.actualizado) < 120000) return json({ ok: false, error: 'El análisis sigue en curso. Revisa el cuaderno en unos instantes.' }, 409);
  if (c.fuente.tipo !== 'referencia') { await confirmarEtiquetas(env, f, c, identity); await guardar(store, c, identity); }
  if (c.estado === 'etiquetando') return json({ ok: false, error: c.aviso, capsula: publica(c) }, 409);
  if (c.estado === 'aprendida') return json({ ok: true, capsula: publica(c) });
  const texto = limpiar(b.transcripcion, MAX_TEXTO);
  if (texto.length >= 60) c.contenido = { texto, tipo: 'texto-aportado', parcial: true, idioma: '' };
  if (!c.contenido) {
   try { c.contenido = await fuenteImpl(c.fuente, f); } catch { /* transcripción ausente, no inventar conocimiento */ }
  }
  if (!c.contenido || c.contenido.texto.length < 60) { c.estado = 'sin_texto'; c.aviso = 'No pudimos leer la transcripción. Pega el texto de la cápsula y pulsa Analizar. Importar o reproducir el vídeo no equivale a analizarlo.'; await guardar(store, c, identity); return json({ ok: true, capsula: publica(c) }); }
  c.titulo = c.contenido.titulo || c.titulo; c.estado = 'analizando'; c.aviso = ''; await guardar(store, c, identity);
  try {
   const result = await analizarImpl(env, { consejero: identity, fuente: c.fuente, contenido: c.contenido });
   const analisis = validarAnalisis(result.texto, c.contenido.texto); if (!analisis) throw new Error('evidencia');
   c.analisis = analisis; c.llm = result.llm; c.estado = 'aprendida'; c.aprendido = new Date().toISOString(); await guardar(store, c, identity);
   try { await historial(store, identity, c); } catch { c.aviso = 'El aprendizaje está guardado; no se pudo actualizar el historial de entrenos.'; }
   return json({ ok: true, capsula: publica(c) });
  } catch { c.estado = 'importada'; c.aviso = 'No se ha guardado un aprendizaje: el análisis falló o no aportó citas verificables del texto. Puedes reintentar.'; await guardar(store, c, identity); return json({ ok: false, error: c.aviso, capsula: publica(c) }, 502); }
 }
 if (b.accion === 'aplicar') {
  if (!c.analisis) return json({ ok: false, error: 'La cápsula todavía no tiene un análisis guardado.' }, 409);
  if (c.fuente.tipo !== 'referencia') { await confirmarEtiquetas(env, f, c, identity); await guardar(store, c, identity); }
  if (c.estado === 'etiquetando') return json({ ok: false, error: c.aviso, capsula: publica(c) }, 409);
  if (c.estado !== 'aprendida' || !c.analisis) return json({ ok: false, error: 'La cápsula todavía no tiene un análisis guardado.' }, 409);
  const encargo = limpiar(b.encargo, 2000); if (!encargo || String(b.encargo).length > 2000) return json({ ok: false, error: 'Escribe el encargo al que quieres aplicar este aprendizaje (hasta 2.000 caracteres).' }, 400);
  try { const r = await aplicarImpl(env, { consejero: identity, capsula: c, encargo }); return json({ ok: true, propuesta: limpiar(r.texto, 10000), fuente: c.fuente.url, consejero: identity.persona }); }
  catch { return json({ ok: false, error: 'No se pudo preparar la propuesta. El aprendizaje sigue guardado.' }, 502); }
 }
 return json({ ok: false, error: 'Acción desconocida.' }, 400);
}
