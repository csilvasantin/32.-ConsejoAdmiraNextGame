import { API_CAPSULAS, MAX_TEXTO, ESTADOS, resolverIdentidadConsejero } from './consejeros-capsulas-lib.mjs';
const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const CSS = `.cap-cuaderno{padding:10px;border:1px solid currentColor;margin:8px 0;font:inherit;min-width:0}.cap-cuaderno summary{cursor:pointer;font-weight:bold}.cap-cuaderno label{display:block;margin:8px 0 3px}.cap-cuaderno input,.cap-cuaderno textarea,.cap-cuaderno select{box-sizing:border-box;width:100%;max-width:100%;font:inherit;padding:5px}.cap-cuaderno textarea{min-height:80px;resize:vertical}.cap-cuaderno button{font:inherit;cursor:pointer;padding:5px 9px;margin:6px 6px 3px 0}.cap-cuaderno button:disabled{cursor:wait}.cap-cuaderno .cap-note{font-size:.9em;line-height:1.5;opacity:.85}.cap-cuaderno .cap-status{margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}.cap-cuaderno .cap-result{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;border-top:1px dashed currentColor;padding-top:8px}.cap-cuaderno blockquote{margin:5px 0 10px 12px;font-style:italic;opacity:.8}.cap-cuaderno ul{padding-left:22px}.cap-cuaderno :focus-visible{outline:2px solid #61b9ff;outline-offset:2px}`;

/** Red/DOM aislados: cada petición lleva el consejero capturado; cambiar de ficha
 * invalida la pintura anterior, nunca mueve su aprendizaje a otro consejero. */
export function crearCuadernoCapsulas(root, entrada, env = {}) {
 const doc = root.ownerDocument, f = env.fetch || fetch, pause = env.pause || (ms => new Promise(r => setTimeout(r, ms)));
 if (!doc.getElementById('capsula-cuaderno-css')) { const s = doc.createElement('style'); s.id = 'capsula-cuaderno-css'; s.textContent = CSS; doc.head.appendChild(s); }
 let identity, epoch = 0, revision = 0, selected = null, items = [], busy = false, tick = 0;
 root.classList.add('cap-cuaderno');
 root.innerHTML = '<details open><summary>Entrenar con una cápsula · <span data-cap="persona"></span></summary>' +
  '<p class="cap-note">El vídeo de entrenamiento se guarda en el Stock de Admira Studio con #consejero y el nombre del consejero. Después se analiza y guarda lo aprendido. Sólo se aplica cuando lo pides.</p>' +
  '<form data-cap="form"><label>URL de la cápsula<input data-cap="url" type="url" required maxlength="2000" placeholder="https://www.youtube.com/watch?v=…" aria-label="URL de la cápsula"></label>' +
  '<details><summary>Texto o transcripción</summary><p class="cap-note">Opcional para YouTube y cápsulas con guion publicado de Admira Studio. Para otras webs, pega aquí el contenido. No basta con el título. Hasta 24.000 caracteres.</p><textarea data-cap="texto" maxlength="' + MAX_TEXTO + '" aria-label="Texto o transcripción de la cápsula"></textarea></details>' +
  '<button type="submit" data-cap="importar">Importar y analizar</button></form>' +
  '<button type="button" data-cap="refrescar">Releer cuaderno</button><button type="button" data-cap="cancelar" hidden>Dejar de esperar</button>' +
  '<div class="cap-status" data-cap="status" role="status" aria-live="polite"></div>' +
  '<label>Cápsulas de este consejero<select data-cap="lista" aria-label="Cápsulas del consejero"><option value="">Sin cápsulas</option></select></label>' +
  '<div data-cap="detalle"></div><button type="button" data-cap="continuar" hidden>Continuar análisis</button><button type="button" data-cap="eliminar" hidden>Eliminar del cuaderno</button>' +
  '<section data-cap="aplicar-panel" hidden><label>¿A qué encargo quieres aplicar este aprendizaje?<textarea data-cap="encargo" maxlength="2000" placeholder="Por ejemplo: aplica esta idea al diseño de nuestra demo" aria-label="Encargo para aplicar el aprendizaje"></textarea></label><button type="button" data-cap="aplicar">Aplicar a este encargo</button><p class="cap-note">Entrega una propuesta para revisar. No activa equipos ni publica contenidos.</p><div class="cap-result" data-cap="propuesta"></div></section></details>';
 const $ = key => root.querySelector('[data-cap="' + key + '"]');
 const status = text => { $('status').textContent = text; };
 function controles(value) { busy = value; for (const key of ['importar', 'refrescar', 'continuar', 'aplicar', 'eliminar', 'lista', 'url', 'texto', 'encargo']) $(key).disabled = value; $('cancelar').hidden = !value; }
 async function request(body, who = identity) {
  const r = await f(API_CAPSULAS, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, consejero: who.slug }), signal: AbortSignal.timeout(75000) });
  const d = await r.json(); if (!r.ok || !d.ok) { const e = new Error(d.error || 'No se pudo completar la petición.'); e.capsula = d.capsula; throw e; } return d;
 }
 function detalle(c) {
  if (c?.id !== selected?.id) { $('url').value = c?.fuente.url || ''; $('texto').value = ''; $('encargo').value = ''; }
  selected = c || null; const stockPendiente = c && c.fuente.tipo !== 'referencia' && !c.etiquetasConfirmadas;
  $('continuar').hidden = !c || (c.estado === 'aprendida' && !stockPendiente); $('eliminar').hidden = !c;
  $('aplicar-panel').hidden = c?.estado !== 'aprendida' || stockPendiente; $('propuesta').textContent = '';
  if (!c) { $('detalle').textContent = ''; return; }
  const a = c.analisis;
  $('detalle').innerHTML = '<p><strong>' + esc(ESTADOS[c.estado] || c.estado) + '</strong> · <a href="' + esc(c.fuente.url) + '" target="_blank" rel="noopener noreferrer">Ver fuente ↗</a></p>' +
   '<p class="cap-note">' + esc(c.stockId ? 'En Stock · ' + c.stockId : c.importacion === 'referencia' ? 'Referencia importada al cuaderno. No se ha descargado el vídeo al Stock.' : 'Importación al Stock todavía sin confirmar.') + '</p>' +
   (c.etiquetasConfirmadas ? '<p class="cap-note">Entrena: ' + esc(c.consejeroStock) + ' · ' + esc(c.etiquetasStock.map(t=>'#'+t).join(' ')) + ' · <a href="https://admira.studio/stock.html" target="_blank" rel="noopener">Abrir Stock ↗</a></p>' : '') +
   (c.contenido ? '<p class="cap-note">Base del análisis: ' + esc(c.contenido.tipo) + ' · ' + c.contenido.caracteres + ' caracteres' + (c.contenido.parcial ? ' · texto parcial o aportado por el usuario' : '') + '. No se han analizado las imágenes.</p>' : '') +
   (c.aviso ? '<p>' + esc(c.aviso) + '</p>' : '') +
   (a ? '<p>' + esc(a.resumen) + '</p><ul>' + a.lecciones.map(l => '<li>' + esc(l.idea) + '<blockquote>«' + esc(l.evidencia) + '»</blockquote></li>').join('') + '</ul>' +
    (a.aplicaciones.length ? '<p><strong>Puede servir para:</strong> ' + esc(a.aplicaciones.join(' · ')) + '</p>' : '') + '<p class="cap-note"><strong>Alcance:</strong> ' + esc(a.limites || 'Conclusiones basadas en esta fuente, sin verificación independiente.') + '</p>' : '');
 }
 function upsert(c) { revision++; items = [c, ...items.filter(x => x.id !== c.id)]; pintar(c.id); }
 function pintar(id = selected?.id) { $('lista').innerHTML = items.length ? items.map(c => '<option value="' + esc(c.id) + '">' + esc(c.titulo + ' · ' + (ESTADOS[c.estado] || c.estado)) + '</option>').join('') : '<option value="">Sin cápsulas</option>'; $('lista').value = items.some(x => x.id === id) ? id : (items[0]?.id || ''); detalle(items.find(x => x.id === $('lista').value)); }
 async function cargar() {
  const e = epoch, rev = revision, who = identity;
  try { const r = await f(API_CAPSULAS + '?consejero=' + encodeURIComponent(who.slug), { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(15000) }); const d = await r.json(); if (!r.ok || !d.ok) throw new Error(d.error || 'No se pudo leer el cuaderno.'); if (e !== epoch || rev !== revision) return; items = d.capsulas || []; pintar(); status(items.length ? items.length + ' cápsula(s) en el cuaderno de ' + who.persona + '.' : 'Todavía no hay cápsulas en este cuaderno.'); }
  catch (err) { if (e === epoch) status(err.message); }
 }
 async function ejecutar(work) {
  if (busy) return; const e = epoch, who = identity, started = Date.now(); let etapa = 'Preparando…';
  controles(true); status(etapa); tick = setInterval(() => { if (e === epoch) status(etapa + ' · ' + Math.floor((Date.now() - started) / 1000) + ' s'); }, 1000);
  const progress = text => { etapa = text; if (e === epoch) status(text); };
  try { await work(who, e, progress); } catch (err) { if (e === epoch) { if (err.capsula) upsert(err.capsula); status(/timeout|abort/i.test(err.message) ? 'La respuesta ha tardado demasiado. Relee el cuaderno antes de reintentar: el trabajo podría seguir en el servidor.' : err.message); } }
  finally { if (e === epoch) { clearInterval(tick); controles(false); } }
 }
 async function continuar(c, who, e, progress) {
  for (let n = 0; c.estado === 'importando' && n < 120; n++) { progress('Importando la cápsula al Stock…'); await pause(4000); if (e !== epoch) return; c = (await request({ accion: 'comprobar', id: c.id }, who)).capsula; if (e !== epoch) return; upsert(c); }
  if (e !== epoch) return;
  if (c.estado === 'etiquetando' || (c.estado !== 'importando' && c.fuente.tipo !== 'referencia' && !c.etiquetasConfirmadas)) { progress('Confirmando el vídeo y las etiquetas en Stock…'); c = (await request({ accion: 'comprobar', id: c.id }, who)).capsula; if (e !== epoch) return; upsert(c); if (c.estado === 'etiquetando') { status(c.aviso || ESTADOS.etiquetando); return; } }
  if (c.estado === 'error') { status(c.aviso); return; }
  if (c.estado === 'importando') { status('La importación sigue pendiente. Puedes continuar más tarde desde el cuaderno.'); return; }
  if (c.estado !== 'aprendida') { progress('Analizando lo que explica la cápsula…'); c = (await request({ accion: 'analizar', id: c.id, transcripcion: $('texto').value }, who)).capsula; if (e !== epoch) return; upsert(c); }
  status(c.estado === 'aprendida' ? 'Aprendizaje guardado para ' + who.persona + '. Ya puedes pedirle que lo aplique a un encargo.' : c.aviso || ESTADOS[c.estado]);
  if (c.estado === 'aprendida' && env.alAprender) env.alAprender(c);
 }
 $('form').addEventListener('submit', event => { event.preventDefault(); const url = $('url').value, transcripcion = $('texto').value; ejecutar(async (who, e, progress) => { progress('Importando esta cápsula…'); const d = await request({ accion: 'importar', url, transcripcion }, who); if (e !== epoch) return; upsert(d.capsula); await continuar(d.capsula, who, e, progress); }); });
 $('continuar').addEventListener('click', () => { const c = selected; if (!c) return; ejecutar(async (who, e, progress) => { if (c.estado === 'error') { $('url').value = c.fuente.url; status('La importación no se confirmó. Pulsa Importar y analizar para reintentar esta URL.'); return; } await continuar(c, who, e, progress); }); });
 $('aplicar').addEventListener('click', () => { const c = selected, encargo = $('encargo').value.trim(); if (!c || !encargo) { status('Escribe primero el encargo al que quieres aplicar la cápsula.'); return; } ejecutar(async (who, e, progress) => { progress(who.persona + ' está preparando la propuesta…'); const d = await request({ accion: 'aplicar', id: c.id, encargo }, who); if (e !== epoch) return; $('propuesta').textContent = d.propuesta + '\n\nFuente: ' + d.fuente; status('Propuesta entregada.'); }); });
 $('eliminar').addEventListener('click', () => { const c = selected; if (!c) return; ejecutar(async (who, e) => { await request({ accion: 'eliminar', id: c.id }, who); if (e !== epoch) return; items = items.filter(x => x.id !== c.id); pintar(); status('Eliminada del cuaderno. El historial conserva que se realizó el entreno.'); }); });
 $('lista').addEventListener('change', () => detalle(items.find(x => x.id === $('lista').value)));
 $('refrescar').addEventListener('click', cargar);
 $('cancelar').addEventListener('click', () => { epoch++; clearInterval(tick); controles(false); status('Has dejado de esperar. El trabajo enviado puede seguir en el servidor; pulsa Releer cuaderno para comprobarlo.'); });
 function setConsejero(value) { const c = resolverIdentidadConsejero(value); if (!c || c.slug === identity?.slug) return; epoch++; clearInterval(tick); controles(false); identity = c; items = []; selected = null; $('persona').textContent = c.persona; $('url').value = ''; $('texto').value = ''; $('encargo').value = ''; pintar(); cargar(); }
 setConsejero(entrada);
 return { refrescar: cargar, setConsejero, destruir() { epoch++; clearInterval(tick); root.replaceChildren(); } };
}
