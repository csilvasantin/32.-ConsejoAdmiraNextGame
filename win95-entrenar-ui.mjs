/**
 * Ventana «Entrenar consejero» del Win95 (Demo Ventiladores · modo Entreno · Carlos, 10-dic-2026).
 * Busca vídeos nuevos de la especialidad del consejero (/api/win95/entrenar), deja elegir cuáles (por defecto los
 * recomendados), los manda UNO A UNO a AdmiraStudioImporter (handoff de la extensión, en una sola ventana de
 * admira.studio con la sesión del usuario), sigue el progreso mirando el Stock y al terminar relee la playlist.
 * Lógica pura en win95-entrenar-lib.mjs; aquí solo DOM.
 */
import { PERIODOS, PERIODO_DEFECTO, MAX_IMPORTAR, ESPERA_IMPORT_MS, urlImportador, estadoTanda, textoProgreso, expertiseDe } from './win95-entrenar-lib.mjs?v=20261210-shorts';
import * as EM from './win95-emision-lib.mjs?v=20261210-shorts';

/** Clave de localStorage con la expertise editada por el usuario ({hashtag: texto}); la define la tabla de consejeros. */
export const CLAVE_EXPERTISE = EM.CLAVE_EXPERTISE || 'admira:ventiladores:expertise';
export function expertiseEditada(storage) {
  try { const v = JSON.parse((storage || globalThis.localStorage).getItem(CLAVE_EXPERTISE) || 'null'); return v && typeof v === 'object' ? v : null; } catch (_) { return null; }
}

export const URL_ENTRENAR = '/api/win95/entrenar';
export const VENTANA_IMPORTADOR = 'admira-importer';
export const SONDEO_MS = 10000;

const CSS = `
#entrenarw{display:none;flex-direction:column;min-width:420px;min-height:260px}
#entrenarw .en-bar{display:flex;align-items:center;gap:5px;padding:3px 4px;flex-wrap:wrap;font-size:11px}
#entrenarw .en-bar input[type=text]{flex:1;min-width:160px;font:11px Tahoma,sans-serif}
#entrenarw .en-esp{color:#000080;font-weight:bold}
#entrenarw .en-lista{flex:1;overflow:auto;border:2px inset #fff;background:#fff;margin:0 4px;min-height:120px}
#entrenarw table{border-collapse:collapse;width:100%;font:11px Tahoma,sans-serif}
#entrenarw th{position:sticky;top:0;background:#c0c0c0;border:1px outset #fff;text-align:left;padding:1px 4px;font-weight:normal}
#entrenarw td{padding:1px 4px;border-bottom:1px solid #e0e0e0;vertical-align:middle}
#entrenarw td img{width:64px;height:36px;object-fit:cover;display:block;background:#000}
#entrenarw tr.rec td{background:#f3f6ff}
#entrenarw tr.hecho td{background:#e6ffe6}
#entrenarw tr.actual td{background:#fff6cc}
#entrenarw .en-t{max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#entrenarw td:nth-child(4){max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#entrenarw td:last-child{white-space:nowrap}
#entrenarw .en-prog{height:12px;border:2px inset #fff;background:#fff;margin:3px 4px}
#entrenarw .en-prog i{display:block;height:100%;width:0;background:repeating-linear-gradient(90deg,#000080 0 8px,#fff 8px 10px)}
#entrenarw .en-st{padding:2px 6px 4px;font-size:11px;min-height:28px}
`;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vistasTxt = (n) => !n ? '' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' M' : n >= 1e3 ? Math.round(n / 1e3) + ' K' : String(n);

export function crearEntrenar(env) {
  const doc = env.document || document;
  const win = env.window || window;
  const f = env.fetch || ((...a) => win.fetch(...a));
  const st = { consejero: null, expertise: '', candidatos: [], sel: new Set(), datos: null, tanda: null, buscando: false };
  let w = null, timer = 0, pop = null;

  const $ = (s) => w && w.querySelector(s);
  const estado = (t) => { const s = $('.en-st'); if (s) s.textContent = t; };
  const progreso = (hechos, total) => { const i = $('.en-prog i'); if (i) i.style.width = total ? Math.round((hechos / total) * 100) + '%' : '0'; };
  function getJson(url) {
    return f(url, { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
      .then((r) => r.json().catch(() => ({ ok: false, error: 'HTTP ' + r.status })).then((j) => (r.status === 401 ? { ok: false, error: 'inicia sesión en admira.live (pase consejo o Google)' } : j)), () => ({ ok: false, error: 'sin red' }));
  }

  function crearVentana() {
    if (!doc.getElementById('entrenarCss')) { const s = doc.createElement('style'); s.id = 'entrenarCss'; s.textContent = CSS; doc.head.appendChild(s); }
    w = doc.createElement('div'); w.id = 'entrenarw'; w.className = 'win'; w.setAttribute('aria-label', 'Entrenar consejero');
    Object.assign(w.style, { left: '70px', top: '40px', width: '640px', height: '400px' });
    w.innerHTML = '<div class="tb"><span data-ico="demoVent"></span><span class="t">Entrenar consejero</span><span class="x" data-en="min">_</span><span class="x gap" data-en="close">×</span></div>' +
      '<div class="en-bar"><span class="en-esp"></span></div>' +
      '<div class="en-bar"><label>Shorts de YouTube</label><input type="text" data-en="q" maxlength="120" title="Consulta = expertise del consejero (columna Expertise) + su especialidad; se puede retocar aquí">' +
      '<select data-en="periodo" title="Solo vídeos nuevos">' + Object.keys(PERIODOS).map((k) => `<option value="${esc(k)}"${k === PERIODO_DEFECTO ? ' selected' : ''}>${esc(PERIODOS[k].txt)}</option>`).join('') + '</select>' +
      '<button class="btn" data-en="buscar" type="button">Buscar</button></div>' +
      '<div class="en-lista"><table><thead><tr><th></th><th></th><th>Título</th><th>Canal</th><th>Duración</th><th>Publicado</th><th>Vistas</th><th></th></tr></thead><tbody></tbody></table></div>' +
      '<div class="en-prog"><i></i></div>' +
      '<div class="en-bar"><button class="btn" data-en="importar" type="button" title="Abre AdmiraStudioImporter en admira.studio con tu sesión y los importa uno a uno al Stock">Importar seleccionados</button>' +
      '<button class="btn" data-en="releer" type="button" title="Vuelve a leer la playlist #hashtag y la pone en los ventiladores">Releer playlist</button>' +
      '<button class="btn" data-en="cerrar" type="button">Cerrar</button></div>' +
      '<div class="en-st" role="status"></div>';
    (env.desk && env.desk() || doc.body).appendChild(w);
    w.querySelectorAll('[data-ico]').forEach((el) => { if (!el.firstChild && env.icons && env.icons[el.getAttribute('data-ico')]) el.innerHTML = env.icons[el.getAttribute('data-ico')]; });
    try { env.makeDraggable && env.makeDraggable(w.querySelector('.tb'), w); } catch (_) {}
    try { env.attachResize && env.attachResize(w); } catch (_) {}
    w.addEventListener('pointerdown', () => { try { env.focusWin && env.focusWin(w); } catch (_) {} });
    w.addEventListener('click', onClick);
    w.addEventListener('change', (e) => { const cb = e.target.closest && e.target.closest('input[data-id]'); if (cb) { cb.checked ? st.sel.add(cb.dataset.id) : st.sel.delete(cb.dataset.id); pintarBoton(); } });
    w.querySelector('[data-en="q"]').addEventListener('keydown', (e) => { if (e.key === 'Enter') buscar(); });
  }

  function pintarBoton() {
    const b = $('[data-en="importar"]'); if (!b) return;
    b.textContent = 'Importar seleccionados (' + st.sel.size + ')';
    b.disabled = !st.sel.size || st.sel.size > MAX_IMPORTAR || !!st.tanda;
  }
  function pintar() {
    const c = st.consejero; if (!w || !c) return;
    $('.tb .t').textContent = 'Entrenar consejero · ' + c.persona + ' · #' + c.hashtag;
    const d = st.datos;
    $('.en-esp').textContent = c.persona + ' · #' + c.hashtag + (d && d.expertise ? ' · expertise: ' + d.expertise : '') + (d && d.especialidad ? ' · especialidad: ' + d.especialidad : '');
    const tb = $('tbody'); tb.innerHTML = '';
    const tanda = st.tanda;
    st.candidatos.forEach((v) => {
      const tr = doc.createElement('tr');
      const hecho = tanda && tanda.hechos.has(v.id), actual = tanda && tanda.actual === v.id;
      tr.className = (v.recomendado ? 'rec ' : '') + (hecho ? 'hecho ' : '') + (actual ? 'actual' : '');
      tr.innerHTML = `<td><input type="checkbox" data-id="${esc(v.id)}"${st.sel.has(v.id) ? ' checked' : ''}${tanda ? ' disabled' : ''} aria-label="Importar"></td>` +
        `<td><img src="${esc(v.miniatura)}" alt="" loading="lazy"></td>` +
        `<td class="en-t" title="${esc(v.titulo)}"><a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.titulo)}</a></td>` +
        `<td>${esc(v.canal)}</td><td>${esc(v.duracionTxt || (v.short ? 'Short' : '—'))}</td><td>${esc(v.publicado)}</td><td>${esc(vistasTxt(v.vistas))}</td>` +
        `<td>${hecho ? '✓ en Stock' : actual ? 'importando…' : `<a href="${esc(urlImportador(v, c.hashtag, c.persona))}" target="${VENTANA_IMPORTADOR}" rel="opener" title="Importar solo este con AdmiraStudioImporter">Importar</a>`}</td>`;
      tb.appendChild(tr);
    });
    pintarBoton();
  }

  function buscar() {
    const c = st.consejero; if (!c || st.buscando) return;
    st.buscando = true;
    const q = ($('[data-en="q"]').value || '').trim(), periodo = $('[data-en="periodo"]').value;
    estado('Buscando Shorts (' + (PERIODOS[periodo] || PERIODOS[PERIODO_DEFECTO]).txt + ') para ' + c.persona + '…');
    const ex = expertiseDe(c.hashtag, EM.EXPERTISE_CONSEJEROS, expertiseEditada(win.localStorage));
    const u = URL_ENTRENAR + '?tag=' + encodeURIComponent(c.hashtag) + '&periodo=' + encodeURIComponent(periodo) + '&expertise=' + encodeURIComponent(ex) + (q && st.datos && q !== st.datos.consulta ? '&q=' + encodeURIComponent(q) : '');
    return getJson(u).then((d) => {
      st.buscando = false;
      if (c !== st.consejero) return;
      if (!d || d.ok === false) { estado('No se pudo buscar: ' + ((d && d.error) || 'error')); return; }
      st.datos = d; st.candidatos = d.candidatos || [];
      st.sel = new Set(st.candidatos.filter((v) => v.recomendado).map((v) => v.id));
      const qi = $('[data-en="q"]'); if (qi && !qi.value) qi.value = d.consulta || '';
      pintar();
      estado(st.candidatos.length
        ? st.candidatos.length + ' Shorts para «' + d.consulta + '» (' + d.yaEnStock + ' ya estaban en el Stock y se omiten). Marcados los ' + st.sel.size + ' mejores; cambia la selección y pulsa Importar.' + (d.aviso ? ' ' + d.aviso : '')
        : 'Sin Shorts nuevos para «' + d.consulta + '» (' + d.yaEnStock + ' ya en el Stock). Prueba otro periodo u otra búsqueda.');
    });
  }

  function abrirEnImportador(id) {
    const c = st.consejero, v = st.candidatos.find((x) => x.id === id); if (!v) return false;
    const url = urlImportador(v, c.hashtag, c.persona);
    try { if (pop && !pop.closed) { pop.location.href = url; return true; } } catch (_) {}
    pop = win.open(url, VENTANA_IMPORTADOR);
    return !!pop;
  }
  function importar() {
    const c = st.consejero; if (!c || st.tanda) return;
    const ids = st.candidatos.filter((v) => st.sel.has(v.id)).map((v) => v.id).slice(0, MAX_IMPORTAR);
    if (!ids.length) return;
    st.tanda = { ids, hechos: new Set(), actual: ids[0], desde: Date.now(), sinConfirmar: [] };
    pop = null;
    if (!abrirEnImportador(ids[0])) {
      st.tanda = null; pintar();
      estado('El navegador bloqueó la ventana de admira.studio. Permite ventanas emergentes para admira.live o usa «Importar» en cada fila.');
      return;
    }
    pintar(); progreso(0, ids.length);
    estado('Abierto AdmiraStudioImporter en admira.studio (con tu sesión). Importando 1 de ' + ids.length + '… no cierres esa ventana.');
    clearInterval(timer); timer = setInterval(sondear, SONDEO_MS);
  }
  function sondear() {
    const t = st.tanda, c = st.consejero; if (!t || !c) { clearInterval(timer); return; }
    return getJson(URL_ENTRENAR + '?tag=' + encodeURIComponent(c.hashtag) + '&estado=' + t.ids.join(',')).then((d) => {
      if (t !== st.tanda) return;
      if (d && d.ok) (d.enStock || []).forEach((x) => t.hechos.add(x.id));
      const e = estadoTanda(t.ids, t.hechos);
      const caducado = t.actual && !t.hechos.has(t.actual) && Date.now() - t.desde > ESPERA_IMPORT_MS;
      if (caducado) { t.sinConfirmar.push(t.actual); t.hechos.add(t.actual); }
      const sig = estadoTanda(t.ids, t.hechos).siguiente;
      if (sig && sig !== t.actual) { t.actual = sig; t.desde = Date.now(); if (!abrirEnImportador(sig)) estado('Se cerró la ventana de admira.studio: pulsa «Importar» en la fila marcada para seguir.'); }
      progreso(e.hechos, e.total);
      if (!sig) { terminar(); return; }
      pintar(); estado(textoProgreso(e, c.persona, c.hashtag) + (d && d.ok === false ? ' (' + d.error + ')' : ''));
    });
  }
  function terminar() {
    const t = st.tanda, c = st.consejero; clearInterval(timer);
    const fallos = t ? t.sinConfirmar : [];
    const ok = t ? t.ids.length - fallos.length : 0;
    st.tanda = null; st.sel.clear();
    if (t) st.candidatos = st.candidatos.filter((v) => !(t.ids.includes(v.id) && !fallos.includes(v.id)));
    pintar(); progreso(ok, t ? t.ids.length : 0);
    estado('✓ ' + ok + ' vídeo(s) en el Stock con #' + c.hashtag + (fallos.length ? ' · ' + fallos.length + ' sin confirmar a tiempo (mira la ventana de admira.studio)' : '') + '. Releyendo la playlist para los ventiladores…');
    Promise.resolve(env.releer && env.releer()).then(() => estado('✓ Entreno listo: ' + ok + ' vídeo(s) nuevos de ' + c.persona + ' en el Stock (#' + c.hashtag + ') y playlist releída. Pulsa Activar en la Demo Ventiladores para mandarlos a los ventiladores.'));
  }
  function onClick(e) {
    const b = e.target.closest && e.target.closest('[data-en]'); if (!b) return;
    const a = b.getAttribute('data-en');
    if (a === 'buscar') buscar();
    else if (a === 'importar') importar();
    else if (a === 'releer') { estado('Releyendo #' + st.consejero.hashtag + '…'); Promise.resolve(env.releer && env.releer()).then(() => estado('Playlist #' + st.consejero.hashtag + ' releída.')); }
    else if (a === 'cerrar' || a === 'close') cerrar();
    else if (a === 'min') { try { env.minimize && env.minimize('entrenarw'); } catch (_) {} }
  }

  function abrir(consejero) {
    if (!consejero || !consejero.hashtag) return null;
    if (!w) crearVentana();
    const cambia = !st.consejero || st.consejero.hashtag !== consejero.hashtag;
    if (cambia && st.tanda) { estado('Hay una importación en curso para #' + st.consejero.hashtag + '; espera a que termine.'); }
    else if (cambia) { st.consejero = { persona: consejero.persona, hashtag: consejero.hashtag }; st.candidatos = []; st.sel = new Set(); st.datos = null; $('[data-en="q"]').value = ''; }
    w.style.display = 'flex'; w.setAttribute('data-display', 'flex');
    try { env.addTask && env.addTask('entrenarw', 'Entrenar consejero', 'demoVent', [w]); } catch (_) {}
    try { env.focusWin && env.focusWin(w); } catch (_) {}
    pintar();
    if (cambia && !st.tanda) buscar();
    return w;
  }
  function cerrar() { if (w) w.style.display = 'none'; try { env.removeTask && env.removeTask('entrenarw'); } catch (_) {} }
  return { abrir, cerrar, estado: st, buscar, importar, sondear };
}
